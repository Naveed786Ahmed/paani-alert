"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  submitPublicComplaintAction,
  type SubmitComplaintState,
} from "@/lib/actions/complaints-public";
import {
  ALLOWED_PHOTO_MIME_TYPES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_CATEGORY_LABELS,
  MAX_PHOTO_BYTES,
  type AllowedPhotoMime,
  type ComplaintCategory,
} from "@/lib/domain/constants";
import { CategoryIcon } from "@/components/app/category-icon";
import { StatusPill } from "@/components/app/status-pill";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface PublicReportFormProps {
  waterPointIdentifier: string;
  waterPointName: string;
}

const INITIAL_STATE: SubmitComplaintState = { error: null };

export function PublicReportForm({
  waterPointIdentifier,
  waterPointName,
}: PublicReportFormProps) {
  const [state, formAction, isPending] = useActionState(
    submitPublicComplaintAction,
    INITIAL_STATE
  );
  const [category, setCategory] = useState<ComplaintCategory>("leakage_tap");
  const [description, setDescription] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [clientPhotoError, setClientPhotoError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  function clearPhotoSelection() {
    setPhotoPreview(null);
    setPhotoName(null);
    setClientPhotoError(null);
    const input = document.getElementById("photo") as HTMLInputElement | null;
    if (input) input.value = "";
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setClientPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoPreview(null);
      setPhotoName(null);
      return;
    }

    if (
      file.type &&
      !ALLOWED_PHOTO_MIME_TYPES.includes(file.type as AllowedPhotoMime)
    ) {
      clearPhotoSelection();
      setClientPhotoError("Only JPEG, PNG, or WebP photos are allowed.");
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      clearPhotoSelection();
      setClientPhotoError("Photo must be 5 MB or smaller.");
      return;
    }

    setPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function handleCopy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard may be unavailable on non-HTTPS origins.
    }
  }

  if (state.confirmation) {
    const {
      referenceCode,
      trackingToken,
      isPotentialDuplicate,
      waterPointCode,
      waterPointName: confirmedName,
    } = state.confirmation;

    return (
      <section
        aria-live="polite"
        className="space-y-5 overflow-hidden rounded-[6px] border border-[#b8d9d8] bg-card shadow-[0_1px_3px_rgba(14,34,51,0.05)]"
      >
        <div className="h-[3px] w-full bg-teal" aria-hidden="true" />
        <div className="space-y-5 p-6">
          <div className="flex flex-col items-center text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal text-white">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-serif text-[1.75rem] font-medium leading-tight text-foreground">
              Complaint submitted
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Logged for <strong className="text-foreground">{confirmedName}</strong>{" "}
              <span className="font-mono text-xs">({waterPointCode})</span>
            </p>
            <div className="mt-2.5">
              <StatusPill status="submitted" />
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-[6px] border border-border bg-background p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                Reference Number
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="font-mono text-base font-semibold text-primary">
                  {referenceCode}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy("ref", referenceCode)}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  {copiedField === "ref" ? (
                    <Check className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedField === "ref" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <div className="rounded-[6px] border border-[#b8d9d8] bg-teal-soft/50 p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#0b5d5c]">
                Private Tracking Code (save now — shown once)
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="break-all font-mono text-sm font-semibold text-foreground">
                  {trackingToken}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy("token", trackingToken)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-[#9bcac9] bg-card px-2.5 py-1 text-xs font-medium text-[#0b5d5c] transition-colors hover:bg-white"
                >
                  {copiedField === "token" ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedField === "token" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          </div>

          {isPotentialDuplicate ? (
            <p className="rounded-[4px] border border-[#e7d4a8] bg-[#faf3e3] px-3.5 py-2.5 text-xs leading-relaxed text-[#6f4700]">
              A similar issue was recently reported for this water point. Your
              report has been recorded and flagged for review.
            </p>
          ) : null}

          <div className="space-y-3 border-t border-border pt-4">
            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              To check progress later, open <strong>Track a Complaint</strong>{" "}
              and enter both codes above.
            </p>
            <Button asChild variant="teal" size="lg" className="w-full">
              <Link href={`/track?ref=${encodeURIComponent(referenceCode)}`}>
                Track This Complaint
              </Link>
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              Your private tracking code is not stored in plain text.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const photoError = clientPhotoError ?? state.fieldErrors?.photo;
  const descriptionError = state.fieldErrors?.description;

  return (
    <form
      action={formAction}
      noValidate
      className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.04)]"
    >
      <div className="h-[3px] w-full bg-teal" aria-hidden="true" />
      <div className="space-y-6 p-5 sm:p-6">
        <input
          type="hidden"
          name="waterPointIdentifier"
          value={waterPointIdentifier}
        />
        <input type="hidden" name="category" value={category} />

        {state.error ? (
          <Alert
            variant="destructive"
            className="flex items-start gap-2.5 rounded-[4px] border-[#e4bcbc] bg-[#faf2f2] px-3.5 py-3 text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <AlertDescription className="text-[13px] leading-snug">
              {state.error}
            </AlertDescription>
          </Alert>
        ) : null}

        {/* Category Selection */}
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-semibold text-foreground">
            1. What is the problem? <span className="text-destructive">*</span>
          </legend>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {COMPLAINT_CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={isPending}
                  onClick={() => setCategory(cat)}
                  aria-pressed={selected}
                  className={cn(
                    "flex min-h-[82px] flex-col items-center justify-center gap-2 rounded-[6px] border px-2.5 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-teal bg-teal-soft text-[#0b5d5c] ring-1 ring-teal/30"
                      : "border-border bg-background text-muted-foreground hover:border-border-strong hover:text-foreground"
                  )}
                >
                  <CategoryIcon category={cat} className="h-5 w-5" />
                  <span className="text-xs font-medium leading-tight">
                    {COMPLAINT_CATEGORY_LABELS[cat]}
                  </span>
                </button>
              );
            })}
          </div>
          {state.fieldErrors?.category ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {state.fieldErrors.category}
            </p>
          ) : null}
        </fieldset>

        {/* Description */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <Label
              htmlFor="description"
              className="text-sm font-semibold text-foreground"
            >
              2. Describe the problem{" "}
              <span className="text-destructive">*</span>
            </Label>
            <span className="font-mono text-[10px] text-muted-foreground">
              {description.length}/1000
            </span>
          </div>
          <Textarea
            id="description"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            minLength={10}
            maxLength={1000}
            disabled={isPending}
            aria-invalid={Boolean(descriptionError)}
            aria-describedby="description-help"
            placeholder={`Briefly explain the issue at ${waterPointName}…`}
            className={cn(
              "min-h-[112px]",
              descriptionError ? "border-destructive" : undefined
            )}
          />
          {descriptionError ? (
            <p
              id="description-help"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {descriptionError}
            </p>
          ) : (
            <p id="description-help" className="text-xs text-muted-foreground">
              Minimum 10 characters. Do not include personal phone numbers.
            </p>
          )}
        </div>

        {/* Optional Photo */}
        <div className="space-y-2">
          <Label
            htmlFor="photo"
            className="text-sm font-semibold text-foreground"
          >
            3. Add a photo{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>

          <label
            htmlFor="photo"
            className="flex cursor-pointer items-center justify-center gap-2.5 rounded-[6px] border border-dashed border-border-strong bg-background px-4 py-5 text-sm font-medium text-muted-foreground transition-colors hover:border-teal hover:bg-teal-soft/20 hover:text-foreground"
          >
            <Camera className="h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
            <span className="truncate">
              {photoName ?? "Choose JPEG, PNG, or WebP photo (max 5 MB)"}
            </span>
            <input
              id="photo"
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={isPending}
              className="sr-only"
            />
          </label>

          {photoPreview ? (
            <div className="relative inline-block overflow-hidden rounded-[6px] border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreview}
                alt="Selected fault photo preview"
                className="h-28 w-28 object-cover"
              />
              <button
                type="button"
                onClick={clearPhotoSelection}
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
        </div>

        <Button
          type="submit"
          variant="teal"
          size="lg"
          className="w-full"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Submitting report…
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Submit Report
            </>
          )}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          No account or sign-in required.
        </p>
      </div>
    </form>
  );
}
