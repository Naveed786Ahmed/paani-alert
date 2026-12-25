"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardEdit,
  Loader2,
  Play,
} from "lucide-react";
import {
  technicianJobAction,
  type WorkflowActionState,
} from "@/lib/actions/maintenance";
import type { ComplaintSummaryRecord } from "@/lib/domain/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const INITIAL: WorkflowActionState = { error: null };

export function TechnicianJobControls({
  job,
}: {
  job: ComplaintSummaryRecord;
}) {
  const [state, formAction, isPending] = useActionState(
    technicianJobAction,
    INITIAL
  );
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  const canStart = job.status === "assigned" || job.status === "reopened";
  const canWork = ["assigned", "in_progress", "reopened"].includes(job.status);
  const canResolve = job.status === "in_progress" || job.status === "reopened";

  return (
    <div className="space-y-4">
      {state.error ? (
        <Alert
          variant="destructive"
          className="flex items-start gap-2 rounded-[6px] border-[#e6baba] bg-[#fbf1f1] text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <AlertDescription className="text-xs">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      {state.success ? (
        <Alert className="flex items-start gap-2 rounded-[6px] border-[#b8d9d8] bg-teal-soft text-[#0b5d5c]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <AlertDescription className="text-xs">{state.success}</AlertDescription>
        </Alert>
      ) : null}

      {/* Prominent Start Work CTA */}
      {canStart ? (
        <form action={formAction}>
          <input type="hidden" name="complaintId" value={job.id} />
          <input type="hidden" name="action" value="start_work" />
          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Start Repair Work
          </Button>
        </form>
      ) : null}

      {/* Notes & Evidence Upload */}
      {canWork ? (
        <>
          <form
            action={formAction}
            className="space-y-3 rounded-[10px] border border-border bg-card p-4"
          >
            <input type="hidden" name="complaintId" value={job.id} />
            <input type="hidden" name="action" value="add_inspection_note" />
            <Label
              htmlFor="inspection-note"
              className="flex items-center gap-2 text-xs font-semibold"
            >
              <ClipboardEdit className="h-4 w-4 text-teal" />
              Add Inspection / Progress Note
            </Label>
            <Textarea
              id="inspection-note"
              name="note"
              required
              minLength={3}
              placeholder="Record fault findings, parts checked, or progress..."
              className="min-h-[84px]"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="outline" size="sm" disabled={isPending}>
                Save Inspection Note
              </Button>
            </div>
          </form>

          <form
            action={formAction}
            className="space-y-3 rounded-[10px] border border-border bg-card p-4"
          >
            <input type="hidden" name="complaintId" value={job.id} />
            <input type="hidden" name="action" value="upload_evidence" />
            <Label
              htmlFor="repair-photo"
              className="flex items-center gap-2 text-xs font-semibold"
            >
              <Camera className="h-4 w-4 text-teal" />
              Upload Repair Photo Evidence
            </Label>
            <label
              htmlFor="repair-photo"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-dashed border-border-strong bg-background px-3 py-4 text-xs text-muted-foreground hover:border-teal"
            >
              <Camera className="h-4 w-4 text-teal" />
              <span className="truncate">
                {selectedFileName ?? "Choose JPEG, PNG, or WebP (max 5 MB)"}
              </span>
              <input
                id="repair-photo"
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) =>
                  setSelectedFileName(e.target.files?.[0]?.name ?? null)
                }
                className="sr-only"
              />
            </label>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="w-full"
              disabled={isPending}
            >
              Upload Evidence
            </Button>
          </form>
        </>
      ) : null}

      {/* Mark Resolved (never auto-closes) */}
      {canResolve ? (
        <form
          action={formAction}
          className="space-y-3 rounded-[10px] border-2 border-teal bg-teal-soft/35 p-4"
        >
          <input type="hidden" name="complaintId" value={job.id} />
          <input type="hidden" name="action" value="mark_resolved" />
          <p className="text-xs font-semibold text-[#0b5d5c]">
            Mark Work as Resolved
          </p>
          <Textarea
            name="note"
            required
            minLength={5}
            placeholder="Summarize the repair performed and parts replaced..."
            className="min-h-[88px] bg-card"
          />
          <Button type="submit" variant="teal" size="lg" className="w-full" disabled={isPending}>
            <CheckCircle2 className="h-4 w-4" />
            Submit for Manager Verification
          </Button>
          <p className="text-center text-[11px] text-muted-foreground">
            Submitting marks the job Resolved. A manager must verify before
            closure.
          </p>
        </form>
      ) : null}

      {job.status === "resolved" ? (
        <div className="rounded-[8px] border border-[#b8d9d8] bg-teal-soft/60 p-4 text-center text-sm text-[#0b5d5c]">
          Submitted for manager verification. You cannot close your own repair.
        </div>
      ) : null}

      {job.status === "verified_closed" ? (
        <div className="rounded-[8px] border border-teal bg-teal p-4 text-center text-sm font-medium text-white">
          Verified and closed by manager.
        </div>
      ) : null}
    </div>
  );
}
