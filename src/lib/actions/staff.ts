"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActionRole } from "@/lib/auth/guards";
import { getRoleHome } from "@/lib/auth/redirects";
import { isAppRole } from "@/lib/auth/types";
import {
  createSupabaseAdminClient,
  SupabaseAdminConfigError,
} from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppBaseUrl } from "@/lib/qr";
import {
  inviteTechnicianSchema,
  setPasswordSchema,
} from "@/lib/domain/validation";

export interface StaffActionState {
  error: string | null;
  success?: string | null;
  fieldErrors?: Record<string, string>;
}

function extractFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}

function isDuplicateAuthError(error: { message?: string; status?: number }): boolean {
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("already been registered") ||
    msg.includes("already exists") ||
    msg.includes("duplicate") ||
    error.status === 422
  );
}

/**
 * Manager-only Technician invitation workflow.
 * - Verifies authenticated Manager role server-side.
 * - Never trusts any client-provided role; hardcodes `role: "technician"`.
 * - Rolls back Auth account via deleteUser() if profile creation fails.
 */
export async function inviteTechnicianAction(
  _prevState: StaffActionState,
  formData: FormData
): Promise<StaffActionState> {
  const guard = await requireActionRole("manager");
  if (!guard.ok) {
    return { error: guard.message };
  }

  const parsed = inviteTechnicianSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (err) {
    const msg =
      err instanceof SupabaseAdminConfigError
        ? "Staff invitation credentials are not configured yet. See .env.example and add the server-only key to .env.local to send invitations."
        : "Staff invitation service is not configured.";
    return { error: msg };
  }

  const { fullName, email } = parsed.data;

  // Duplicate check before sending invitation email.
  try {
    const { data: listData, error: listError } =
      await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (!listError && listData?.users) {
      const existing = listData.users.find(
        (u) => (u.email ?? "").toLowerCase() === email
      );
      if (existing) {
        return {
          error: "An account with this email address already exists.",
          fieldErrors: {
            email: "This email is already registered or invited.",
          },
        };
      }
    }
  } catch {
    // Fall through to inviteUserByEmail which also rejects duplicates atomically.
  }

  const baseUrl = await getAppBaseUrl();
  const redirectTo = `${baseUrl}/auth/confirm?next=${encodeURIComponent(
    "/auth/set-password"
  )}`;

  let invitedUserId: string;
  try {
    const { data: inviteData, error: inviteError } =
      await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo,
        data: {
          full_name: fullName,
          // Never store authorization role in client-writable user_metadata.
        },
      });

    if (inviteError || !inviteData?.user?.id) {
      if (inviteError && isDuplicateAuthError(inviteError)) {
        return {
          error: "An account with this email address already exists.",
          fieldErrors: {
            email: "This email is already registered or invited.",
          },
        };
      }
      return {
        error:
          inviteError?.message ||
          "Could not send invitation email. Check Supabase Auth email/SMTP settings.",
      };
    }

    invitedUserId = inviteData.user.id;
  } catch {
    return {
      error: "Unable to send invitation right now. Please try again.",
    };
  }

  // Create authoritative profile row strictly with role = "technician".
  try {
    const { error: profileError } = await admin.from("profiles").insert({
      id: invitedUserId,
      full_name: fullName,
      role: "technician",
    });

    if (profileError) {
      // Safe rollback: avoid leaving an orphaned Auth account without a profile.
      await admin.auth.admin.deleteUser(invitedUserId).catch(() => undefined);
      return {
        error:
          "Profile creation failed; the invitation account was rolled back to keep records consistent. Please try again.",
      };
    }
  } catch {
    await admin.auth.admin.deleteUser(invitedUserId).catch(() => undefined);
    return {
      error:
        "Profile creation failed; the invitation account was rolled back. Please try again.",
    };
  }

  revalidatePath("/manager");
  revalidatePath("/manager/technicians");
  revalidatePath("/manager/complaints");

  return {
    error: null,
    success: `Invitation sent to ${email}. Once activated, they can set a password and sign in as a Technician.`,
  };
}

/**
 * Completes account activation after clicking the Supabase invite link.
 * Requires an active verified session and a valid profile row.
 */
export async function setInvitedPasswordAction(
  _prevState: StaffActionState,
  formData: FormData
): Promise<StaffActionState> {
  const parsed = setPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  let destination: string;
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return {
        error:
          "Your activation link has expired or is invalid. Ask a manager to resend your invite.",
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (profileError || !profile || !isAppRole(profile.role)) {
      return {
        error:
          "Your account profile is not configured for access. Contact a manager.",
      };
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });

    if (updateError) {
      return {
        error: updateError.message || "Could not save your password.",
      };
    }

    destination = getRoleHome(profile.role);
  } catch {
    return {
      error: "Unable to complete activation right now. Please try again.",
    };
  }

  redirect(destination);
}
