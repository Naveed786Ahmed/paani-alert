"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardEdit,
  Loader2,
  Play,
  X,
} from "lucide-react";
import {
  technicianJobAction,
  type WorkflowActionState,
} from "@/lib/actions/maintenance";
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_PHOTO_BYTES,
  type AllowedPhotoMime,
} from "@/lib/domain/constants";
import type { ComplaintSummaryRecord } from "@/lib/domain/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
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
  const [noteType, setNoteType] = useState<
    "add_inspection_note" | "add_progress_note"
  >("add_inspection_note");
  const [noteText, setNoteText] = useState("");
  const [resolutionText, setResolutionText] = useState("");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const canStart = job.status === "assigned" || job.status === "reopened";
  const canWork = ["assigned", "in_progress", "reopened"].includes(job.status);
  const canResolve = job.status === "in_progress" || job.status === "reopened";

  function clearPhoto() {
    setSelectedFileName(null);
    setPhotoPreview(null);
    setPhotoError(null);
    const input = document.getElementById(
      "repair-photo"
    ) as HTMLInputElement | null;
    if (input) input.value = "";
  }

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) {
      clearPhoto();
      return;
    }
    if (
      file.type &&
      !ALLOWED_PHOTO_MIME_TYPES.includes(file.type as AllowedPhotoMime)
    ) {
      clearPhoto();
      setPhotoError("Only JPEG, PNG, or WebP photos are allowed.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      clearPhoto();
      setPhotoError("Photo must be 5 MB or smaller.");
      return;
    }
    setSelectedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-4">
      {state.error ? (
        <Alert
          variant="destructive"
          className="flex items-start gap-2 rounded-[4px] border-[#e4bcbc] bg-[#faf2f2] text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <AlertDescription className="text-xs">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      {state.success ? (
        <Alert className="flex items-start gap-2 rounded-[4px] border-[#b8d9d8] bg-teal-soft text-[#0b5d5c]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <AlertDescription className="text-xs">
            {state.success}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Prominent Start Work CTA */}
      {canStart ? (
        <form action={formAction}>
          <input type="hidden" name="complaintId" value={job.id} />
          <input type="hidden" name="action" value="start_work" />
          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            Start Repair Work (In Progress)
          </Button>
        </form>
      ) : null}

      {/* Notes & Evidence Upload */}
      {canWork ? (
        <div className="grid gap-4 md:grid-cols-2">
          <form
            action={formAction}
            className="space-y-3 rounded-[8px] border border-border-strong/90 bg-card p-4"
          >
            <input type="hidden" name="complaintId" value={job.id} />
            <input type="hidden" name="action" value={noteType} />

            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="maintenance-note"
                className="flex items-center gap-2 text-xs font-semibold text-foreground"
              >
                <ClipboardEdit
                  className="h-4 w-4 text-teal"
                  aria-hidden="true"
                />
                Add Maintenance Note
              </Label>
            </div>

            <Select
              aria-label="Note type"
              value={noteType}
              onChange={(e) =>
                setNoteType(
                  e.target.value as "add_inspection_note" | "add_progress_note"
                )
              }
              disabled={isPending}
              className="h-9 text-xs"
            >
              <option value="add_inspection_note">Inspection Note</option>
              <option value="add_progress_note">Progress Update</option>
            </Select>

            <Textarea
              id="maintenance-note"
              name="note"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              required
              minLength={3}
              maxLength={1500}
              disabled={isPending}
              placeholder="Record findings, parts checked, or repair progress…"
              className="min-h-[88px] text-sm"
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="w-full"
              disabled={isPending}
            >
              {noteType === "add_inspection_note"
                ? "Save Inspection Note"
                : "Save Progress Update"}
            </Button>
          </form>

          <form
            action={formAction}
            className="space-y-3 rounded-[8px] border border-border-strong/90 bg-card p-4"
          >
            <input type="hidden" name="complaintId" value={job.id} />
            <input type="hidden" name="action" value="upload_evidence" />
            <Label
              htmlFor="repair-photo"
              className="flex items-center gap-2 text-xs font-semibold text-foreground"
            >
              <Camera className="h-4 w-4 text-teal" aria-hidden="true" />
              Upload Repair Evidence
            </Label>

            <label
              htmlFor="repair-photo"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-dashed border-border-strong bg-background px-3 py-5 text-center text-xs text-muted-foreground transition-colors hover:border-teal hover:bg-teal-soft/20"
            >
              <Camera className="h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
              <span className="truncate">
                {selectedFileName ?? "Choose JPEG, PNG, or WebP (max 5 MB)"}
              </span>
              <input
                id="repair-photo"
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                disabled={isPending}
                className="sr-only"
              />
            </label>

            {photoPreview ? (
              <div className="relative inline-block overflow-hidden rounded-[6px] border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreview}
                  alt="Selected repair evidence preview"
                  className="h-24 w-24 object-cover"
                />
                <button
                  type="button"
                  onClick={clearPhoto}
                  aria-label="Remove selected photo"
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary/90 text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {photoError ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {photoError}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="w-full"
              disabled={isPending}
            >
              Upload Photo Evidence
            </Button>
          </form>
        </div>
      ) : null}

      {/* Mark Resolved (never auto-closes) */}
      {canResolve ? (
        <form
          action={formAction}
          className="space-y-3 rounded-[8px] border-2 border-teal bg-teal-soft/35 p-5"
        >
          <input type="hidden" name="complaintId" value={job.id} />
          <input type="hidden" name="action" value="mark_resolved" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#0b5d5c]">
              Mark Repair as Resolved
            </p>
            <p className="text-xs text-muted-foreground">
              Summarize the repair performed. A manager must verify before
              final closure.
            </p>
          </div>
          <Textarea
            name="note"
            value={resolutionText}
            onChange={(e) => setResolutionText(e.target.value)}
            required
            minLength={5}
            maxLength={1500}
            disabled={isPending}
            placeholder="Describe what was repaired and any parts replaced…"
            className="min-h-[88px] bg-card"
          />
          <Button
            type="submit"
            variant="teal"
            size="lg"
            className="w-full"
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            )}
            Mark as Resolved
          </Button>
        </form>
      ) : null}

      {job.status === "resolved" ? (
        <div className="rounded-[6px] border border-[#b8d9d8] bg-teal-soft/60 p-4 text-center text-sm font-medium text-[#0b5d5c]">
          Repair marked Resolved — awaiting manager verification.
        </div>
      ) : null}

      {job.status === "verified_closed" ? (
        <div className="rounded-[6px] border border-teal bg-teal p-4 text-center text-sm font-medium text-white">
          Verified and closed by manager.
        </div>
      ) : null}
    </div>
  );
}
