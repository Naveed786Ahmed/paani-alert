import type { AppRole } from "@/lib/auth/types";
import type { ComplaintStatus } from "./constants";

export interface TransitionCheckResult {
  allowed: boolean;
  reason?: string;
}

const ALLOWED_TRANSITIONS: Record<ComplaintStatus, readonly ComplaintStatus[]> = {
  submitted: ["under_review", "assigned", "rejected"],
  under_review: ["assigned", "rejected"],
  assigned: ["in_progress"],
  in_progress: ["resolved"],
  resolved: ["verified_closed", "reopened"],
  verified_closed: ["reopened"],
  rejected: ["reopened"],
  reopened: ["under_review", "assigned", "in_progress", "resolved", "rejected"],
};

const MANAGER_ALLOWED_TARGETS = new Set<ComplaintStatus>([
  "under_review",
  "assigned",
  "verified_closed",
  "reopened",
  "rejected",
]);

const TECHNICIAN_ALLOWED_TARGETS = new Set<ComplaintStatus>([
  "in_progress",
  "resolved",
]);

/**
 * Shared state-machine validator used across server actions and tests.
 * Database RPCs independently enforce these same rules.
 */
export function validateStatusTransition(params: {
  from: ComplaintStatus;
  to: ComplaintStatus;
  actorRole: AppRole;
  actorId?: string;
  assignedTechnicianId?: string | null;
}): TransitionCheckResult {
  const { from, to, actorRole, actorId, assignedTechnicianId } = params;

  if (from === to) {
    return { allowed: false, reason: `Complaint is already ${from}.` };
  }

  const nextOptions = ALLOWED_TRANSITIONS[from];
  if (!nextOptions.includes(to)) {
    return {
      allowed: false,
      reason: `Cannot transition complaint from ${from} to ${to}.`,
    };
  }

  if (actorRole === "technician") {
    if (!TECHNICIAN_ALLOWED_TARGETS.has(to)) {
      return {
        allowed: false,
        reason: "Technicians cannot perform this status transition.",
      };
    }
    if (!actorId || assignedTechnicianId !== actorId) {
      return {
        allowed: false,
        reason: "Only the assigned technician can update this job.",
      };
    }
    return { allowed: true };
  }

  // Manager rules
  if (!MANAGER_ALLOWED_TARGETS.has(to)) {
    return {
      allowed: false,
      reason: "Only the assigned technician can progress or resolve this repair.",
    };
  }

  if (
    to === "verified_closed" &&
    actorId &&
    assignedTechnicianId &&
    actorId === assignedTechnicianId
  ) {
    return {
      allowed: false,
      reason: "Self-verification of an assigned repair is prohibited.",
    };
  }

  return { allowed: true };
}

export function getAllowedNextStatuses(
  from: ComplaintStatus,
  actorRole: AppRole
): ComplaintStatus[] {
  const pool =
    actorRole === "manager"
      ? MANAGER_ALLOWED_TARGETS
      : TECHNICIAN_ALLOWED_TARGETS;
  return ALLOWED_TRANSITIONS[from].filter((status) => pool.has(status));
}

export const OPEN_COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  "submitted",
  "under_review",
  "assigned",
  "in_progress",
  "resolved",
  "reopened",
];
