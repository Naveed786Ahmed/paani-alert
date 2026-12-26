import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AnalyticsComplaintRow,
  AnalyticsTechnician,
  AnalyticsWaterPoint,
} from "@/lib/domain/analytics";

export interface ManagerAnalyticsDataResult {
  waterPoints: AnalyticsWaterPoint[];
  complaints: AnalyticsComplaintRow[];
  technicians: AnalyticsTechnician[];
  complaintCountsByWaterPoint: Record<string, number>;
  schemaMissing: boolean;
  error: string | null;
}

function isSchemaMissing(err: { code?: string } | null | undefined): boolean {
  return (
    err?.code === "PGRST205" ||
    err?.code === "PGRST202" ||
    err?.code === "42P01"
  );
}

/**
 * Privacy-safe minimal-column server projection for Manager dashboard & analytics.
 * Runs exclusively through caller SSR Supabase client under Manager RLS (private.is_manager()).
 * Deliberately omits description, resolution_notes, rejection_reason, reference_code,
 * tracking tokens, and evidence paths.
 */
export async function getManagerAnalyticsData(): Promise<ManagerAnalyticsDataResult> {
  try {
    const supabase = await createSupabaseServerClient();

    const [wpRes, cRes, techRes] = await Promise.all([
      supabase
        .from("water_points")
        .select("id, code, name, area, address, latitude, longitude, status")
        .order("name", { ascending: true }),
      supabase
        .from("complaints")
        .select(
          "id, water_point_id, category, status, priority, assigned_technician_id, created_at, resolved_at, verified_at"
        ),
      supabase
        .from("profiles")
        .select("id, full_name")
        .eq("role", "technician")
        .order("full_name", { ascending: true }),
    ]);

    if (wpRes.error || cRes.error || techRes.error) {
      const schemaMissing =
        isSchemaMissing(wpRes.error) ||
        isSchemaMissing(cRes.error) ||
        isSchemaMissing(techRes.error);
      return {
        waterPoints: [],
        complaints: [],
        technicians: [],
        complaintCountsByWaterPoint: {},
        schemaMissing,
        error:
          wpRes.error?.message ||
          cRes.error?.message ||
          techRes.error?.message ||
          "Could not load analytics data.",
      };
    }

    const complaints = (cRes.data ?? []) as unknown as AnalyticsComplaintRow[];
    const complaintCountsByWaterPoint: Record<string, number> = {};
    for (const c of complaints) {
      complaintCountsByWaterPoint[c.water_point_id] =
        (complaintCountsByWaterPoint[c.water_point_id] ?? 0) + 1;
    }

    return {
      waterPoints: (wpRes.data ?? []) as unknown as AnalyticsWaterPoint[],
      complaints,
      technicians: (techRes.data ?? []) as unknown as AnalyticsTechnician[],
      complaintCountsByWaterPoint,
      schemaMissing: false,
      error: null,
    };
  } catch {
    return {
      waterPoints: [],
      complaints: [],
      technicians: [],
      complaintCountsByWaterPoint: {},
      schemaMissing: false,
      error: "Database service unavailable.",
    };
  }
}

/**
 * Lightweight all-time complaint counts per water point for /manager overview map.
 * Never selects descriptions or private complaint text.
 */
export async function getAllTimeComplaintCountsByWaterPoint(): Promise<
  Record<string, number>
> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("complaints")
      .select("water_point_id");
    if (error || !data) return {};

    const counts: Record<string, number> = {};
    for (const row of data) {
      const wpId = String(row.water_point_id);
      counts[wpId] = (counts[wpId] ?? 0) + 1;
    }
    return counts;
  } catch {
    return {};
  }
}
