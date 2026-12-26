"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { EVIDENCE_BUCKET } from "@/lib/domain/constants";
import {
  buildRepairStoragePath,
  validatePhotoUpload,
} from "@/lib/domain/storage";
import {
  assignTechnicianSchema,
  prioritySchema,
  reasonNoteSchema,
  resolutionSchema,
  technicianNoteSchema,
} from "@/lib/domain/validation";

const uuidSchema = z.uuid();

export interface WorkflowActionState {
  error: string | null;
  success?: string | null;
}

function revalidateWorkflowPaths(complaintId: string) {
  revalidatePath("/manager");
  revalidatePath("/manager/complaints");
  revalidatePath(`/manager/complaints/${complaintId}`);
  revalidatePath("/manager/technicians");
  revalidatePath("/manager/analytics");
  revalidatePath("/technician");
  revalidatePath("/technician/jobs");
  revalidatePath(`/technician/jobs/${complaintId}`);
}

export async function assignTechnicianAction(
  _prevState: WorkflowActionState,
  formData: FormData
): Promise<WorkflowActionState> {
  const guard = await requireActionRole("manager");
  if (!guard.ok) return { error: guard.message };

  const parsed = assignTechnicianSchema.safeParse({
    complaintId: formData.get("complaintId"),
    technicianId: formData.get("technicianId"),
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid assignment." };
  }

  const isReassignment = formData.get("isReassignment") === "true";

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("assign_complaint_technician", {
      p_complaint_id: parsed.data.complaintId,
      p_technician_id: parsed.data.technicianId,
      p_note: parsed.data.note,
    });
    if (error) return { error: error.message || "Could not assign technician." };
  } catch {
    return { error: "Database service unavailable." };
  }

  revalidateWorkflowPaths(parsed.data.complaintId);
  return {
    error: null,
    success: isReassignment ? "Assignment updated." : "Technician assigned.",
  };
}

export async function managerReviewAction(
  _prevState: WorkflowActionState,
  formData: FormData
): Promise<WorkflowActionState> {
  const guard = await requireActionRole("manager");
  if (!guard.ok) return { error: guard.message };

  const rawComplaintId = String(formData.get("complaintId") ?? "").trim();
  const parsedId = uuidSchema.safeParse(rawComplaintId);
  if (!parsedId.success) return { error: "Invalid complaint ID." };
  const complaintId = parsedId.data;

  const action = String(formData.get("action") ?? "").trim();
  const supabase = await createSupabaseServerClient();

  try {
    if (action === "set_priority") {
      const parsed = prioritySchema.safeParse({
        complaintId,
        priority: formData.get("priority"),
      });
      if (!parsed.success) return { error: "Invalid priority value." };
      const { error } = await supabase.rpc("manager_update_complaint", {
        p_complaint_id: complaintId,
        p_action: "set_priority",
        p_priority: parsed.data.priority,
        p_reason: null,
      });
      if (error) return { error: error.message };
      revalidateWorkflowPaths(complaintId);
      return { error: null, success: "Priority updated." };
    }

    if (
      action === "mark_under_review" ||
      action === "clear_duplicate" ||
      action === "flag_duplicate" ||
      action === "approve_verification"
    ) {
      const { error } = await supabase.rpc("manager_update_complaint", {
        p_complaint_id: complaintId,
        p_action: action,
        p_priority: null,
        p_reason: null,
      });
      if (error) {
        if (
          action === "approve_verification" &&
          error.message.toLowerCase().includes("only resolved complaints")
        ) {
          return {
            error:
              "This complaint is no longer awaiting verification (it may have already been approved or rejected). Refresh to view the latest status.",
          };
        }
        return { error: error.message };
      }
      revalidateWorkflowPaths(complaintId);
      const msgs: Record<string, string> = {
        mark_under_review: "Moved to Under Review.",
        clear_duplicate: "Duplicate flag cleared.",
        flag_duplicate: "Marked as possible duplicate.",
        approve_verification: "Repair verified and complaint closed.",
      };
      return { error: null, success: msgs[action] ?? "Updated." };
    }

    if (
      action === "reject_intake" ||
      action === "reject_verification" ||
      action === "reopen" ||
      action === "add_note"
    ) {
      const parsed = reasonNoteSchema.safeParse({
        complaintId,
        reason: formData.get("reason"),
      });
      if (!parsed.success) {
        return {
          error: parsed.error.issues[0]?.message ?? "Please provide a reason.",
        };
      }
      const { error } = await supabase.rpc("manager_update_complaint", {
        p_complaint_id: complaintId,
        p_action: action,
        p_priority: null,
        p_reason: parsed.data.reason,
      });
      if (error) {
        if (
          action === "reject_verification" &&
          error.message.toLowerCase().includes("only resolved complaints")
        ) {
          return {
            error:
              "This complaint is no longer awaiting verification (it may have already been approved or rejected). Refresh to view the latest status.",
          };
        }
        return { error: error.message };
      }
      revalidateWorkflowPaths(complaintId);
      const msgs: Record<string, string> = {
        reject_intake: "Complaint rejected with recorded reason.",
        reject_verification: "Resolution rejected and reopened for follow-up.",
        reopen: "Complaint reopened. Previous history preserved.",
        add_note: "Manager note recorded.",
      };
      return { error: null, success: msgs[action] ?? "Updated." };
    }

    return { error: "Unsupported manager action." };
  } catch {
    return { error: "Database service unavailable." };
  }
}

export async function technicianJobAction(
  _prevState: WorkflowActionState,
  formData: FormData
): Promise<WorkflowActionState> {
  const guard = await requireActionRole("technician");
  if (!guard.ok) return { error: guard.message };

  const rawComplaintId = String(formData.get("complaintId") ?? "").trim();
  const parsedId = uuidSchema.safeParse(rawComplaintId);
  if (!parsedId.success) return { error: "Invalid job ID." };
  const complaintId = parsedId.data;

  const action = String(formData.get("action") ?? "").trim();
  const supabase = await createSupabaseServerClient();

  try {
    if (action === "start_work") {
      const { error } = await supabase.rpc("technician_update_job", {
        p_complaint_id: complaintId,
        p_action: "start_work",
        p_note: null,
        p_storage_path: null,
        p_mime_type: null,
        p_file_size: null,
      });
      if (error) return { error: error.message };
      revalidateWorkflowPaths(complaintId);
      return { error: null, success: "Work started." };
    }

    if (action === "add_inspection_note" || action === "add_progress_note") {
      const parsed = technicianNoteSchema.safeParse({
        complaintId,
        note: formData.get("note"),
      });
      if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? "Invalid note." };
      }
      const { error } = await supabase.rpc("technician_update_job", {
        p_complaint_id: complaintId,
        p_action: action,
        p_note: parsed.data.note,
        p_storage_path: null,
        p_mime_type: null,
        p_file_size: null,
      });
      if (error) return { error: error.message };
      revalidateWorkflowPaths(complaintId);
      return {
        error: null,
        success:
          action === "add_inspection_note"
            ? "Inspection note saved."
            : "Progress update saved.",
      };
    }

    if (action === "upload_evidence") {
      const rawFile = formData.get("photo");
      if (!(rawFile instanceof File) || rawFile.size <= 0) {
        return { error: "Please choose an image file (JPEG, PNG, or WebP)." };
      }
      const validation = await validatePhotoUpload(rawFile);
      if (!validation.ok) return { error: validation.error };

      const storagePath = buildRepairStoragePath(
        complaintId,
        validation.file.extension
      );
      const { error: uploadError } = await supabase.storage
        .from(EVIDENCE_BUCKET)
        .upload(storagePath, validation.file.bytes, {
          contentType: validation.file.mimeType,
          upsert: false,
        });

      if (uploadError) {
        return {
          error:
            "Evidence upload failed. Confirm this job is assigned to you and try again.",
        };
      }

      const { error: rpcError } = await supabase.rpc("technician_update_job", {
        p_complaint_id: complaintId,
        p_action: "attach_evidence",
        p_note: null,
        p_storage_path: storagePath,
        p_mime_type: validation.file.mimeType,
        p_file_size: validation.file.sizeBytes,
      });

      if (rpcError) return { error: rpcError.message };
      revalidateWorkflowPaths(complaintId);
      return { error: null, success: "Repair photo uploaded." };
    }

    if (action === "mark_resolved") {
      const parsed = resolutionSchema.safeParse({
        complaintId,
        note: formData.get("note"),
      });
      if (!parsed.success) {
        return {
          error: parsed.error.issues[0]?.message ?? "Resolution note required.",
        };
      }

      // Optional photo attached at resolution time — fail loudly on upload/attach error.
      const rawFile = formData.get("photo");
      if (rawFile instanceof File && rawFile.size > 0) {
        const validation = await validatePhotoUpload(rawFile);
        if (!validation.ok) return { error: validation.error };
        const storagePath = buildRepairStoragePath(
          complaintId,
          validation.file.extension
        );
        const { error: uploadError } = await supabase.storage
          .from(EVIDENCE_BUCKET)
          .upload(storagePath, validation.file.bytes, {
            contentType: validation.file.mimeType,
            upsert: false,
          });
        if (uploadError) {
          return {
            error:
              "Repair photo upload failed. Job was not marked resolved — please retry.",
          };
        }
        const { error: attachError } = await supabase.rpc(
          "technician_update_job",
          {
            p_complaint_id: complaintId,
            p_action: "attach_evidence",
            p_note: null,
            p_storage_path: storagePath,
            p_mime_type: validation.file.mimeType,
            p_file_size: validation.file.sizeBytes,
          }
        );
        if (attachError) {
          return {
            error:
              attachError.message ||
              "Could not attach repair evidence. Job was not marked resolved.",
          };
        }
      }

      const { error } = await supabase.rpc("technician_update_job", {
        p_complaint_id: complaintId,
        p_action: "mark_resolved",
        p_note: parsed.data.note,
        p_storage_path: null,
        p_mime_type: null,
        p_file_size: null,
      });
      if (error) return { error: error.message };
      revalidateWorkflowPaths(complaintId);
      return {
        error: null,
        success: "Submitted as Resolved for manager verification.",
      };
    }

    return { error: "Unsupported job action." };
  } catch {
    return { error: "Database service unavailable." };
  }
}
