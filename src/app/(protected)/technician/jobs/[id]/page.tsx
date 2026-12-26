import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { requireTechnician } from "@/lib/auth/guards";
import { getComplaintDetail } from "@/lib/queries/data";
import {
  COMPLAINT_CATEGORY_LABELS,
  UPDATE_TYPE_LABELS,
} from "@/lib/domain/constants";
import { formatComplaintAge, formatDateTime } from "@/lib/domain/format";
import { PriorityBadge, StatusPill } from "@/components/app/status-pill";
import { CategoryIcon } from "@/components/app/category-icon";
import { LifecycleStepper } from "@/components/app/lifecycle-stepper";
import { EvidenceGallery } from "@/components/maintenance/evidence-gallery";
import { AuditTimeline } from "@/components/maintenance/audit-timeline";
import { TechnicianJobControls } from "@/components/maintenance/technician-job-controls";

const STEP_INDEX: Record<string, number> = {
  submitted: 0,
  under_review: 1,
  assigned: 2,
  in_progress: 3,
  resolved: 4,
  verified_closed: 5,
  rejected: 1,
  reopened: 1,
};

export default async function TechnicianJobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { userId } = await requireTechnician();
  const { id } = await params;

  const detail = await getComplaintDetail(id);
  // Defense in depth: RLS already blocks other technicians' jobs; verify here too.
  if (!detail.complaint || detail.complaint.assigned_technician_id !== userId) {
    notFound();
  }

  const job = detail.complaint;

  return (
    <div className="animate-subtle-rise space-y-5">
      <div className="space-y-2">
        <Link
          href="/technician/jobs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Jobs
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-xl font-semibold text-primary">
              {job.reference_code}
            </h1>
            <PriorityBadge priority={job.priority} />
          </div>
          <StatusPill status={job.status} />
        </div>
        <p className="text-xs text-muted-foreground">
          Reported {formatDateTime(job.created_at)} (
          {formatComplaintAge(job.created_at)})
          {detail.activeAssignment
            ? ` · Assigned ${formatDateTime(detail.activeAssignment.assigned_at)}`
            : ""}
          {job.resolved_at
            ? ` · Resolved ${formatDateTime(job.resolved_at)}`
            : ""}
          {job.status === "verified_closed" && job.verified_at
            ? ` · Verified / Closed ${formatDateTime(job.verified_at)}`
            : ""}
        </p>
      </div>

      <LifecycleStepper compact activeIndex={STEP_INDEX[job.status] ?? 2} />

      {detail.activeAssignment?.note ? (
        <div className="rounded-[6px] border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-primary">
            Manager Dispatch Note
          </p>
          <p className="mt-1 text-sm">{detail.activeAssignment.note}</p>
        </div>
      ) : null}

      {/* Water Point & Reported Fault */}
      <section className="space-y-3 rounded-[10px] border border-border-strong bg-card p-5">
        {job.water_point ? (
          <div className="flex items-start gap-3 rounded-[8px] border border-border bg-background p-3.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-teal-soft text-[#0b5d5c]">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                {job.water_point.code}
              </p>
              <p className="text-sm font-semibold text-foreground">
                {job.water_point.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {job.water_point.address} · {job.water_point.area}
              </p>
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-teal">
            <CategoryIcon category={job.category} className="h-4 w-4" />
            <span>{COMPLAINT_CATEGORY_LABELS[job.category]}</span>
          </div>
          <p className="text-sm leading-relaxed text-foreground">
            {job.description}
          </p>
        </div>

        {job.rejection_reason &&
        (job.status === "reopened" || job.status === "in_progress") ? (
          <div className="rounded-[6px] border border-[#e6baba] bg-[#fbf1f1] p-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-destructive">
              Manager Verification Feedback{" "}
              {job.status === "reopened" ? "(Reopened)" : "(Follow-Up Work)"}
            </p>
            <p className="mt-1 text-sm text-foreground">
              {job.rejection_reason}
            </p>
          </div>
        ) : null}
      </section>

      {/* Primary Field Actions */}
      <TechnicianJobControls job={job} />

      {/* Photos */}
      <section className="space-y-3 rounded-[10px] border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">
          Photos &amp; Evidence
        </h2>
        <EvidenceGallery evidence={detail.evidence} />
      </section>

      {/* Work Notes */}
      {detail.updates.length > 0 ? (
        <section className="space-y-3 rounded-[10px] border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground">
            Notes History
          </h2>
          <ul className="space-y-2">
            {detail.updates.map((u) => (
              <li
                key={u.id}
                className="rounded-[6px] border border-border bg-background p-3"
              >
                <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="font-mono font-semibold uppercase text-teal">
                    {UPDATE_TYPE_LABELS[u.update_type] ?? u.update_type}
                  </span>
                  <span className="font-mono">
                    {formatDateTime(u.created_at)}
                  </span>
                </div>
                <p className="text-sm text-foreground">{u.note}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Activity Timeline */}
      <section className="space-y-3 rounded-[10px] border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">
          Job History
        </h2>
        <AuditTimeline logs={detail.activityLogs} />
      </section>
    </div>
  );
}
