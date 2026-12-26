import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { EVIDENCE_BUCKET } from "@/lib/domain/constants";
import type {
  ActivityLogRecord,
  ComplaintEvidenceRecord,
  ComplaintSummaryRecord,
  ComplaintUpdateRecord,
  TechnicianProfileRecord,
  WaterPointRecord,
} from "@/lib/domain/types";

export interface DataResult<T> {
  data: T;
  schemaMissing: boolean;
  error: string | null;
}

function isSchemaMissing(err: { code?: string } | null | undefined): boolean {
  return err?.code === "PGRST205" || err?.code === "PGRST202" || err?.code === "42P01";
}

export async function getPublicWaterPointByIdentifier(identifier: string) {
  try {
    const supabase = createSupabasePublicClient();
    const { data, error } = await supabase.rpc("get_public_water_point", {
      p_identifier: identifier,
    });
    if (error) {
      return {
        data: null,
        schemaMissing: isSchemaMissing(error),
        error: error.message,
      };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return {
      data: (row ?? null) as {
        id: string;
        code: string;
        name: string;
        area: string;
        address: string;
        description: string | null;
        status: string;
      } | null,
      schemaMissing: false,
      error: null,
    };
  } catch {
    return { data: null, schemaMissing: false, error: "Service unavailable." };
  }
}

export async function listWaterPoints(): Promise<DataResult<WaterPointRecord[]>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("water_points")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      return {
        data: [],
        schemaMissing: isSchemaMissing(error),
        error: error.message,
      };
    }
    return {
      data: (data ?? []) as WaterPointRecord[],
      schemaMissing: false,
      error: null,
    };
  } catch {
    return { data: [], schemaMissing: false, error: "Service unavailable." };
  }
}

export async function getWaterPointById(
  id: string
): Promise<DataResult<WaterPointRecord | null>> {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    return { data: null, schemaMissing: false, error: null };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("water_points")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      return {
        data: null,
        schemaMissing: isSchemaMissing(error),
        error: error.message,
      };
    }
    return {
      data: (data ?? null) as WaterPointRecord | null,
      schemaMissing: false,
      error: null,
    };
  } catch {
    return { data: null, schemaMissing: false, error: "Service unavailable." };
  }
}

export async function listComplaintsByWaterPoint(
  waterPointId: string
): Promise<DataResult<ComplaintSummaryRecord[]>> {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(waterPointId)) {
    return { data: [], schemaMissing: false, error: null };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("complaints")
      .select(
        "*, water_point:water_points(id, code, name, area, address, status)"
      )
      .eq("water_point_id", waterPointId)
      .order("created_at", { ascending: false });
    if (error) {
      return {
        data: [],
        schemaMissing: isSchemaMissing(error),
        error: error.message,
      };
    }
    return {
      data: (data ?? []) as unknown as ComplaintSummaryRecord[],
      schemaMissing: false,
      error: null,
    };
  } catch {
    return { data: [], schemaMissing: false, error: "Service unavailable." };
  }
}

export async function listComplaintsForManager(): Promise<
  DataResult<ComplaintSummaryRecord[]>
> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("complaints")
      .select(
        "*, water_point:water_points(id, code, name, area, address, status)"
      )
      .order("created_at", { ascending: false });
    if (error) {
      return {
        data: [],
        schemaMissing: isSchemaMissing(error),
        error: error.message,
      };
    }
    const rows = (data ?? []) as unknown as ComplaintSummaryRecord[];
    if (rows.length === 0) {
      return { data: [], schemaMissing: false, error: null };
    }

    // Batched evidence counts under manager RLS so Pending Verification flags missing photos honestly.
    const complaintIds = rows.map((c) => c.id);
    const { data: evRows } = await supabase
      .from("complaint_evidence")
      .select("complaint_id, evidence_type")
      .in("complaint_id", complaintIds);

    const faultCounts = new Map<string, number>();
    const repairCounts = new Map<string, number>();
    for (const ev of evRows ?? []) {
      const cid = String(ev.complaint_id);
      if (ev.evidence_type === "repair_evidence") {
        repairCounts.set(cid, (repairCounts.get(cid) ?? 0) + 1);
      } else {
        faultCounts.set(cid, (faultCounts.get(cid) ?? 0) + 1);
      }
    }

    return {
      data: rows.map((c) => ({
        ...c,
        fault_photo_count: faultCounts.get(c.id) ?? 0,
        repair_evidence_count: repairCounts.get(c.id) ?? 0,
      })),
      schemaMissing: false,
      error: null,
    };
  } catch {
    return { data: [], schemaMissing: false, error: "Service unavailable." };
  }
}

export async function listComplaintsForTechnician(): Promise<
  DataResult<ComplaintSummaryRecord[]>
> {
  try {
    const supabase = await createSupabaseServerClient();
    // RLS restricts rows strictly to assigned_technician_id = auth.uid().
    const { data, error } = await supabase
      .from("complaints")
      .select(
        "*, water_point:water_points(id, code, name, area, address, status)"
      )
      .order("updated_at", { ascending: false });
    if (error) {
      return {
        data: [],
        schemaMissing: isSchemaMissing(error),
        error: error.message,
      };
    }

    const jobs = (data ?? []) as unknown as ComplaintSummaryRecord[];
    if (jobs.length === 0) {
      return { data: [], schemaMissing: false, error: null };
    }

    // Load active dispatch metadata under caller's RLS policy (technician sees own only).
    const jobIds = jobs.map((j) => j.id);
    const { data: assignments } = await supabase
      .from("complaint_assignments")
      .select("complaint_id, assigned_at, note")
      .in("complaint_id", jobIds)
      .eq("is_active", true);

    const assignmentMap = new Map<
      string,
      { assigned_at: string; note: string | null }
    >();
    for (const a of assignments ?? []) {
      assignmentMap.set(a.complaint_id, {
        assigned_at: a.assigned_at,
        note: a.note ?? null,
      });
    }

    return {
      data: jobs.map((j) => ({
        ...j,
        active_assignment: assignmentMap.get(j.id) ?? null,
      })),
      schemaMissing: false,
      error: null,
    };
  } catch {
    return { data: [], schemaMissing: false, error: "Service unavailable." };
  }
}

export async function listTechnicians(): Promise<TechnicianProfileRecord[]> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, role, created_at")
      .eq("role", "technician")
      .order("full_name", { ascending: true });
    if (error || !data) return [];
    return data as TechnicianProfileRecord[];
  } catch {
    return [];
  }
}

export async function getComplaintDetail(complaintId: string) {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(complaintId)) {
    return {
      complaint: null,
      updates: [] as ComplaintUpdateRecord[],
      evidence: [] as ComplaintEvidenceRecord[],
      activityLogs: [] as ActivityLogRecord[],
      activeAssignment: null as { assigned_at: string; note: string | null } | null,
      schemaMissing: false,
      error: null,
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: complaint, error } = await supabase
      .from("complaints")
      .select(
        "*, water_point:water_points(id, code, name, area, address, status)"
      )
      .eq("id", complaintId)
      .maybeSingle();

    if (error) {
      return {
        complaint: null,
        updates: [] as ComplaintUpdateRecord[],
        evidence: [] as ComplaintEvidenceRecord[],
        activityLogs: [] as ActivityLogRecord[],
        activeAssignment: null as { assigned_at: string; note: string | null } | null,
        schemaMissing: isSchemaMissing(error),
        error: error.message,
      };
    }
    if (!complaint) {
      return {
        complaint: null,
        updates: [] as ComplaintUpdateRecord[],
        evidence: [] as ComplaintEvidenceRecord[],
        activityLogs: [] as ActivityLogRecord[],
        activeAssignment: null as { assigned_at: string; note: string | null } | null,
        schemaMissing: false,
        error: null,
      };
    }

    const [updatesRes, evidenceRes, logsRes, assignmentRes] = await Promise.all([
      supabase
        .from("complaint_updates")
        .select("*")
        .eq("complaint_id", complaintId)
        .order("created_at", { ascending: false }),
      supabase
        .from("complaint_evidence")
        .select("*")
        .eq("complaint_id", complaintId)
        .order("created_at", { ascending: true }),
      supabase
        .from("activity_logs")
        .select("*")
        .eq("complaint_id", complaintId)
        .order("created_at", { ascending: true }),
      supabase
        .from("complaint_assignments")
        .select("assigned_at, note")
        .eq("complaint_id", complaintId)
        .eq("is_active", true)
        .maybeSingle(),
    ]);

    const rawEvidence = (evidenceRes.data ?? []) as ComplaintEvidenceRecord[];
    // Generate short-lived (5-minute) signed URLs via caller's authenticated SSR client
    const signedEvidence = await Promise.all(
      rawEvidence.map(async (item) => {
        const { data: signed } = await supabase.storage
          .from(EVIDENCE_BUCKET)
          .createSignedUrl(item.storage_path, 300);
        return {
          ...item,
          signed_url: signed?.signedUrl ?? null,
        };
      })
    );

    const activeAssignment = assignmentRes.data
      ? {
          assigned_at: String(assignmentRes.data.assigned_at),
          note: (assignmentRes.data.note as string | null) ?? null,
        }
      : null;

    return {
      complaint: {
        ...(complaint as unknown as ComplaintSummaryRecord),
        active_assignment: activeAssignment,
      },
      updates: (updatesRes.data ?? []) as ComplaintUpdateRecord[],
      evidence: signedEvidence,
      activityLogs: (logsRes.data ?? []) as ActivityLogRecord[],
      activeAssignment,
      schemaMissing: false,
      error: null,
    };
  } catch {
    return {
      complaint: null,
      updates: [] as ComplaintUpdateRecord[],
      evidence: [] as ComplaintEvidenceRecord[],
      activityLogs: [] as ActivityLogRecord[],
      activeAssignment: null as { assigned_at: string; note: string | null } | null,
      schemaMissing: false,
      error: "Service unavailable.",
    };
  }
}

export async function listProfileNamesMap(): Promise<Record<string, string>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.from("profiles").select("id, full_name");
    const map: Record<string, string> = {};
    for (const row of data ?? []) {
      map[row.id] = row.full_name;
    }
    return map;
  } catch {
    return {};
  }
}
