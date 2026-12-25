"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Search,
} from "lucide-react";
import {
  trackPublicComplaintAction,
  type TrackComplaintState,
} from "@/lib/actions/complaints-public";
import { COMPLAINT_CATEGORY_LABELS } from "@/lib/domain/constants";
import { formatDateTime } from "@/lib/domain/format";
import { LifecycleStepper } from "@/components/app/lifecycle-stepper";
import { StatusPill } from "@/components/app/status-pill";
import { CategoryIcon } from "@/components/app/category-icon";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: TrackComplaintState = { error: null };

const STATUS_STEP_INDEX: Record<string, number> = {
  submitted: 0,
  under_review: 1,
  assigned: 2,
  in_progress: 3,
  resolved: 4,
  verified_closed: 5,
};

export function TrackComplaintClient({
  defaultRef = "",
}: {
  defaultRef?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    trackPublicComplaintAction,
    INITIAL_STATE
  );
  const [referenceCode, setReferenceCode] = useState(defaultRef);
  const [showToken, setShowToken] = useState(false);

  const fe = state.fieldErrors ?? {};
  const complaint = state.complaint;

  const activeStep =
    complaint && complaint.status in STATUS_STEP_INDEX
      ? (STATUS_STEP_INDEX[complaint.status] ?? -1)
      : -1;

  return (
    <div className="space-y-6">
      <form
        action={formAction}
        noValidate
        className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.04)]"
      >
        <div className="h-[3px] w-full bg-teal" aria-hidden="true" />
        <div className="space-y-4 p-5 sm:p-6">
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

          <div className="space-y-1.5">
            <Label htmlFor="referenceCode" className="text-[13px] font-medium">
              Complaint reference number
            </Label>
            <Input
              id="referenceCode"
              name="referenceCode"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value.toUpperCase())}
              placeholder="PA-20261225-ABC123"
              className="font-mono uppercase"
              required
              disabled={isPending}
              aria-invalid={Boolean(fe.referenceCode)}
              aria-describedby={fe.referenceCode ? "ref-error" : undefined}
            />
            {fe.referenceCode ? (
              <p id="ref-error" role="alert" className="text-xs font-medium text-destructive">
                {fe.referenceCode}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="trackingToken" className="text-[13px] font-medium">
              Private tracking code
            </Label>
            <div className="relative">
              <Input
                id="trackingToken"
                name="trackingToken"
                type={showToken ? "text" : "password"}
                placeholder="Paste the private code given on submission"
                className="pr-11 font-mono"
                required
                disabled={isPending}
                aria-invalid={Boolean(fe.trackingToken)}
                aria-describedby={fe.trackingToken ? "token-error" : undefined}
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                disabled={isPending}
                aria-label={showToken ? "Hide tracking code" : "Show tracking code"}
                aria-pressed={showToken}
                aria-controls="trackingToken"
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[4px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showToken ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fe.trackingToken ? (
              <p id="token-error" role="alert" className="text-xs font-medium text-destructive">
                {fe.trackingToken}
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
                Checking status…
              </>
            ) : (
              <>
                <Search className="h-4 w-4" aria-hidden="true" />
                Check Status
              </>
            )}
          </Button>
        </div>
      </form>

      {complaint ? (
        <section
          aria-live="polite"
          className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.05)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/45 px-5 py-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                Reference Number
              </p>
              <h2 className="font-mono text-base font-semibold text-primary">
                {complaint.reference_code}
              </h2>
            </div>
            <StatusPill status={complaint.status} />
          </div>

          <div className="space-y-5 p-5">
            {activeStep >= 0 ? (
              <LifecycleStepper compact activeIndex={activeStep} />
            ) : (
              <div className="rounded-[4px] border border-[#e7d4a8] bg-[#faf3e3] px-3.5 py-2.5 text-xs text-[#6f4700]">
                {complaint.status === "rejected"
                  ? "This complaint was reviewed and closed as rejected."
                  : "This complaint has been reopened for further review."}
              </div>
            )}

            <div className="flex items-start gap-3 rounded-[6px] border border-border bg-background p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-teal-soft text-[#0b5d5c]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  {complaint.water_point.code}
                </p>
                <p className="text-sm font-semibold text-foreground">
                  {complaint.water_point.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {complaint.water_point.address} · {complaint.water_point.area}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-teal">
                <CategoryIcon category={complaint.category} className="h-4 w-4" />
                <span>{COMPLAINT_CATEGORY_LABELS[complaint.category]}</span>
              </div>
              <p className="text-sm leading-relaxed text-foreground">
                {complaint.description}
              </p>
              <p className="text-xs text-muted-foreground">
                Submitted {formatDateTime(complaint.created_at)}
              </p>
            </div>

            {complaint.timeline.length > 0 ? (
              <div className="border-t border-border pt-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Status Updates
                </h3>
                <ol className="space-y-3">
                  {complaint.timeline.map((event, idx) => (
                    <li key={`${event.event_type}-${idx}`} className="flex gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-soft text-[#0b5d5c]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {event.summary}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(event.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
