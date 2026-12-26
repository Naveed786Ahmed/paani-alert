import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

export type TechnicianActivationStatus =
  | "active"
  | "pending"
  | "unknown";

export interface StaffTechnicianRow {
  id: string;
  fullName: string;
  createdAt: string;
  email: string | null;
  activationStatus: TechnicianActivationStatus;
}

export interface StaffDirectoryResult {
  technicians: StaffTechnicianRow[];
  adminConfigured: boolean;
  error: string | null;
}

/**
 * Lists provisioned Technicians from public.profiles under caller RLS,
 * optionally enriched with non-sensitive email & activation status via Auth Admin.
 * Never exposes tokens, hashes, or raw auth metadata.
 */
export async function listStaffDirectory(): Promise<StaffDirectoryResult> {
  const adminConfigured = isSupabaseAdminConfigured();

  let profiles: Array<{ id: string; full_name: string; created_at: string }> = [];
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, created_at")
      .eq("role", "technician")
      .order("created_at", { ascending: false });

    if (error) {
      return {
        technicians: [],
        adminConfigured,
        error: "Could not load registered technicians.",
      };
    }
    profiles = (data ?? []) as Array<{
      id: string;
      full_name: string;
      created_at: string;
    }>;
  } catch {
    return {
      technicians: [],
      adminConfigured,
      error: "Database service unavailable.",
    };
  }

  if (!adminConfigured || profiles.length === 0) {
    return {
      technicians: profiles.map((p) => ({
        id: p.id,
        fullName: p.full_name,
        createdAt: p.created_at,
        email: null,
        activationStatus: "unknown",
      })),
      adminConfigured,
      error: null,
    };
  }

  const authMap = new Map<
    string,
    { email: string | null; activationStatus: TechnicianActivationStatus }
  >();

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (!error && data?.users) {
      for (const user of data.users) {
        const isConfirmed = Boolean(
          user.last_sign_in_at || user.email_confirmed_at
        );
        const status: TechnicianActivationStatus = isConfirmed
          ? "active"
          : user.invited_at
            ? "pending"
            : "unknown";
        authMap.set(user.id, {
          email: user.email ?? null,
          activationStatus: status,
        });
      }
    }
  } catch {
    // Gracefully degrade to profile-only rows if Auth Admin is temporarily unreachable.
  }

  return {
    technicians: profiles.map((p) => {
      const authInfo = authMap.get(p.id);
      return {
        id: p.id,
        fullName: p.full_name,
        createdAt: p.created_at,
        email: authInfo?.email ?? null,
        activationStatus: authInfo?.activationStatus ?? "unknown",
      };
    }),
    adminConfigured,
    error: null,
  };
}
