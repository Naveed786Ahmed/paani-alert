"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  assignTechnicianAction,
  managerReviewAction,
  type WorkflowActionState,
} from "@/lib/actions/maintenance";
import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_PRIORITY_LABELS,
} from "@/lib/domain/constants";
import type {
  ComplaintSummaryRecord,
  TechnicianProfileRecord,
} from "@/lib/domain/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const INITIAL: WorkflowActionState = { error: null };

export function ManagerComplaintControls({
  complaint,
  technicians,
  currentUserId,
  repairEvidenceCount = 0,
}: {
  complaint: ComplaintSummaryRecord;
  technicians: TechnicianProfileRecord[];
  currentUserId: string;
  repairEvidenceCount?: number;
}) {
  const [assignState, assignFormAction, assignPending] = useActionState(
    assignTechnicianAction,
    INITIAL
  );
  const [reviewState, reviewFormAction, reviewPending] = useActionState(
    managerReviewAction,
    INITIAL
  );
  const [showRejectIntake, setShowRejectIntake] = useState(false);
  const [showRejectVerify, setShowRejectVerify] = useState(false);
  const [rejectVerifyReason, setRejectVerifyReason] = useState("");
  const [showReopen, setShowReopen] = useState(false);

  const feedbackError = reviewState.error ?? assignState.error;
  const feedbackSuccess = reviewState.success ?? assignState.success;

  const canAssign = !["verified_closed", "rejected"].includes(complaint.status);
  const canReview = ["submitted", "reopened"].includes(complaint.status);
  const canRejectIntake = ["submitted", "under_review", "reopened"].includes(
    complaint.status
  );
  const canVerify = complaint.status === "resolved";
  const isSelfAssigned =
    complaint.assigned_technician_id !== null &&
    complaint.assigned_technician_id === currentUserId;
  const canReopen = ["resolved", "verified_closed", "rejected"].includes(
    complaint.status
  );

  return (
    <div className="space-y-4">
      {feedbackError ? (
        <Alert
          variant="destructive"
          className="flex items-start gap-2 rounded-[6px] border-[#e6baba] bg-[#fbf1f1] text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <AlertDescription className="text-xs">{feedbackError}</AlertDescription>
        </Alert>
      ) : null}

      {feedbackSuccess ? (
        <Alert className="flex items-start gap-2 rounded-[6px] border-[#b8d9d8] bg-teal-soft text-[#0b5d5c]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <AlertDescription className="text-xs">
            {feedbackSuccess}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Verification panel when technician marks job Resolved */}
      {canVerify ? (
        <div className="space-y-3 rounded-[8px] border-2 border-teal bg-teal-soft/40 p-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#0b5d5c]">
            Verification Required
          </p>
          <p className="text-xs leading-relaxed text-foreground">
            Review the technician&apos;s resolution notes and evidence before
            approving closure.
          </p>

          {repairEvidenceCount === 0 ? (
            <div className="flex items-start gap-2 rounded-[6px] border border-[#e7d4a8] bg-[#faf3e3] px-3 py-2 text-[11px] text-[#6f4700]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b45309]" />
              <span>
                No repair evidence photo attached by the technician.
              </span>
            </div>
          ) : null}

          {isSelfAssigned ? (
            <div className="rounded-[6px] border border-[#e6baba] bg-[#fbf1f1] px-3 py-2 text-[11px] text-destructive">
              Self-verification is prohibited. Another manager must verify this
              repair.
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <form action={reviewFormAction}>
              <input type="hidden" name="complaintId" value={complaint.id} />
              <input type="hidden" name="action" value="approve_verification" />
              <Button
                type="submit"
                variant="teal"
                size="sm"
                disabled={reviewPending || isSelfAssigned}
              >
                {reviewPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Approve &amp; Close
              </Button>
            </form>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={reviewPending}
              onClick={() => setShowRejectVerify((v) => !v)}
            >
              <XCircle className="h-4 w-4 text-destructive" />
              Reject Verification
            </Button>
          </div>

          {showRejectVerify ? (
            <form action={reviewFormAction} className="space-y-2 pt-2">
              <input type="hidden" name="complaintId" value={complaint.id} />
              <input type="hidden" name="action" value="reject_verification" />
              <Label htmlFor="reject-verify-reason" className="text-xs">
                Rejection reason (required)
              </Label>
              <Textarea
                id="reject-verify-reason"
                name="reason"
                value={rejectVerifyReason}
                onChange={(e) => setRejectVerifyReason(e.target.value)}
                required
                minLength={5}
                maxLength={1000}
                disabled={reviewPending}
                placeholder="Explain why verification failed..."
                className="min-h-[76px] text-xs"
              />
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={reviewPending}
              >
                {reviewPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                Confirm Rejection &amp; Reopen
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}

      {/* Duplicate review flag */}
      {complaint.is_potential_duplicate ? (
        <div className="space-y-2.5 rounded-[8px] border border-[#e7d4a8] bg-[#faf3e3] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8a5800]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Possible Duplicate Report
          </div>
          <p className="text-xs text-[#6f4700]">
            Similar issue reported recently at this water point. Complaints are
            never auto-merged.
          </p>
          <form action={reviewFormAction}>
            <input type="hidden" name="complaintId" value={complaint.id} />
            <input type="hidden" name="action" value="clear_duplicate" />
            <Button type="submit" variant="outline" size="sm" disabled={reviewPending}>
              Mark Reviewed (Not Duplicate)
            </Button>
          </form>
        </div>
      ) : null}

      {/* Priority & Intake Review */}
      <div className="space-y-3 rounded-[8px] border border-border bg-card p-4">
        <p className="text-xs font-semibold text-foreground">
          Priority &amp; Triage
        </p>

        <form action={reviewFormAction} className="flex items-center gap-2">
          <input type="hidden" name="complaintId" value={complaint.id} />
          <input type="hidden" name="action" value="set_priority" />
          <Select
            name="priority"
            defaultValue={complaint.priority}
            aria-label="Complaint priority"
            className="h-9 flex-1 text-xs"
          >
            {COMPLAINT_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {COMPLAINT_PRIORITY_LABELS[p]}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="outline" size="sm" disabled={reviewPending}>
            Save
          </Button>
        </form>

        <div className="flex flex-wrap gap-2">
          {canReview ? (
            <form action={reviewFormAction}>
              <input type="hidden" name="complaintId" value={complaint.id} />
              <input type="hidden" name="action" value="mark_under_review" />
              <Button type="submit" variant="secondary" size="sm" disabled={reviewPending}>
                Mark Under Review
              </Button>
            </form>
          ) : null}

          {!complaint.is_potential_duplicate ? (
            <form action={reviewFormAction}>
              <input type="hidden" name="complaintId" value={complaint.id} />
              <input type="hidden" name="action" value="flag_duplicate" />
              <Button type="submit" variant="outline" size="sm" disabled={reviewPending}>
                Flag Duplicate
              </Button>
            </form>
          ) : null}

          {canRejectIntake ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowRejectIntake((v) => !v)}
            >
              Reject Complaint
            </Button>
          ) : null}

          {canReopen ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowReopen((v) => !v)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reopen
            </Button>
          ) : null}
        </div>

        {showRejectIntake ? (
          <form action={reviewFormAction} className="space-y-2 border-t border-border pt-3">
            <input type="hidden" name="complaintId" value={complaint.id} />
            <input type="hidden" name="action" value="reject_intake" />
            <Label htmlFor="reject-intake-reason" className="text-xs">
              Rejection reason (required)
            </Label>
            <Textarea
              id="reject-intake-reason"
              name="reason"
              required
              minLength={5}
              placeholder="Reason for rejecting this complaint..."
              className="min-h-[72px] text-xs"
            />
            <Button type="submit" variant="destructive" size="sm" disabled={reviewPending}>
              Confirm Intake Rejection
            </Button>
          </form>
        ) : null}

        {showReopen ? (
          <form action={reviewFormAction} className="space-y-2 border-t border-border pt-3">
            <input type="hidden" name="complaintId" value={complaint.id} />
            <input type="hidden" name="action" value="reopen" />
            <Label htmlFor="reopen-reason" className="text-xs">
              Reason to reopen (required)
            </Label>
            <Textarea
              id="reopen-reason"
              name="reason"
              required
              minLength={5}
              placeholder="Describe recurring fault or follow-up needed..."
              className="min-h-[72px] text-xs"
            />
            <Button type="submit" size="sm" disabled={reviewPending}>
              Confirm Reopen
            </Button>
          </form>
        ) : null}
      </div>

      {/* Technician Assignment */}
      {canAssign ? (
        <form
          action={assignFormAction}
          className="space-y-3 rounded-[8px] border border-border bg-card p-4"
        >
          <input type="hidden" name="complaintId" value={complaint.id} />
          <input
            type="hidden"
            name="isReassignment"
            value={complaint.assigned_technician_id ? "true" : "false"}
          />
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <UserCheck className="h-4 w-4 text-teal" />
            {complaint.assigned_technician_id
              ? "Reassign Technician"
              : "Assign Technician"}
          </div>

          {technicians.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No technician profiles found yet. Provision technicians in Supabase
              Dashboard.
            </p>
          ) : (
            <>
              <Select
                name="technicianId"
                defaultValue={complaint.assigned_technician_id ?? technicians[0]?.id}
                aria-label="Select technician"
                className="h-9 text-xs"
              >
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.full_name}
                  </option>
                ))}
              </Select>
              <Textarea
                name="note"
                placeholder="Optional dispatch note..."
                className="min-h-[64px] text-xs"
              />
              <Button type="submit" size="sm" className="w-full" disabled={assignPending}>
                {assignPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Assigning...
                  </>
                ) : complaint.assigned_technician_id ? (
                  "Update Assignment"
                ) : (
                  "Assign Job"
                )}
              </Button>
            </>
          )}
        </form>
      ) : null}
    </div>
  );
}
