import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, MapPin, QrCode } from "lucide-react";
import { requireManager } from "@/lib/auth/guards";
import {
  getComplaintDetail,
  listProfileNamesMap,
  listTechnicians,
} from "@/lib/queries/data";
import {
  COMPLAINT_CATEGORY_LABELS,
  COMPLAINT_STATUSES,
  UPDATE_TYPE_LABELS,
} from "@/lib/domain/constants";
import { formatComplaintAge, formatDateTime } from "@/lib/domain/format";
import { PriorityBadge, StatusPill } from "@/components/app/status-pill";
import { CategoryIcon } from "@/components/app/category-icon";
import { LifecycleStepper } from "@/components/app/lifecycle-stepper";
import { EvidenceGallery } from "@/components/maintenance/evidence-gallery";
import { AuditTimeline } from "@/components/maintenance/audit-timeline";
import { ManagerComplaintControls } from "@/components/maintenance/manager-complaint-controls";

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

export default async function ManagerComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { userId } = await requireManager();
  const { id } = await params;

  const [detail, technicians, profileNames] = await Promise.all([
    getComplaintDetail(id),
    listTechnicians(),
    listProfileNamesMap(),
  ]);

  if (!detail.complaint) {
    notFound();
  }

  const c = detail.complaint;
  const activeStep =
    STEP_INDEX[c.status] ??
    COMPLAINT_STATUSES.indexOf(c.status);
  const assignedTechName = c.assigned_technician_id
    ? profileNames[c.assigned_technician_id] ?? "Assigned Technician"
    : "Unassigned";
  const verifierName = c.verified_by
    ? profileNames[c.verified_by] ?? "Manager"
    : null;
  const repairEvidenceCount = detail.evidence.filter(
    (item) => item.evidence_type === "repair_evidence"
  ).length;

  return (
    <div className="animate-subtle-rise space-y-6">
      <div className="space-y-2">
        <Link
          href="/manager/complaints"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Complaints
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-2xl font-semibold text-primary">
                {c.reference_code}
              </h1>
              <PriorityBadge priority={c.priority} />
              <StatusPill status={c.status} />
            </div>
            <p className="text-xs text-muted-foreground">
              Submitted {formatDateTime(c.created_at)} ({formatComplaintAge(c.created_at)}) · Assignee:{" "}
              <strong className="font-medium text-foreground">
                {assignedTechName}
              </strong>
              {detail.activeAssignment
                ? ` (assigned ${formatDateTime(detail.activeAssignment.assigned_at)})`
                : ""}
              {c.resolved_at
                ? ` · Resolved ${formatDateTime(c.resolved_at)}`
                : ""}
            </p>
          </div>
        </div>
      </div>

      {/* Visual lifecycle progress */}
      <LifecycleStepper compact activeIndex={activeStep} />

      {c.status === "verified_closed" && c.verified_at ? (
        <div className="flex items-start gap-2.5 rounded-[8px] border border-teal/35 bg-teal-soft/55 px-4 py-3 text-sm text-[#084948]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
          <p>
            <strong>Verified / Closed</strong>
            {verifierName ? ` by ${verifierName}` : ""} on{" "}
            {formatDateTime(c.verified_at)}.
          </p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_360px] lg:items-start">
        <div className="space-y-5">
          {/* Reported issue & water point */}
          <section className="space-y-4 rounded-[8px] border border-border-strong bg-card p-5">
            {c.water_point ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-border bg-background p-3.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-teal-soft text-[#0b5d5c]">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {c.water_point.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.water_point.address} · {c.water_point.area}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/manager/water-points/${c.water_point.id}`}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-card px-2.5 py-1 font-mono text-[10px] font-medium text-primary hover:bg-secondary"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  {c.water_point.code}
                </Link>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-teal">
                <CategoryIcon category={c.category} className="h-4 w-4" />
                <span>{COMPLAINT_CATEGORY_LABELS[c.category]}</span>
              </div>
              <p className="text-sm leading-relaxed text-foreground">
                {c.description}
              </p>
            </div>

            {c.resolution_notes ? (
              <div className="rounded-[6px] border border-[#b8d9d8] bg-teal-soft/45 p-3.5">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0b5d5c]">
                  Technician Resolution Notes
                </p>
                <p className="mt-1 text-sm text-foreground">
                  {c.resolution_notes}
                </p>
              </div>
            ) : null}

            {c.rejection_reason ? (
              <div className="rounded-[6px] border border-[#e6baba] bg-[#fbf1f1] p-3.5">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-destructive">
                  Latest Rejection Reason
                </p>
                <p className="mt-1 text-sm text-foreground">
                  {c.rejection_reason}
                </p>
              </div>
            ) : null}
          </section>

          {/* Photos & repair evidence */}
          <section className="space-y-3 rounded-[8px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Photos &amp; Repair Evidence
            </h2>
            <EvidenceGallery
              evidence={detail.evidence}
              highlightMissingRepair={c.status === "resolved"}
            />
          </section>

          {/* Notes */}
          <section className="space-y-3 rounded-[8px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Inspection &amp; Work Notes
            </h2>
            {detail.updates.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No notes recorded yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {detail.updates.map((u) => (
                  <li
                    key={u.id}
                    className="rounded-[6px] border border-border bg-background p-3"
                  >
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                      <span className="font-mono font-semibold uppercase tracking-[0.06em] text-teal">
                        {UPDATE_TYPE_LABELS[u.update_type] ?? u.update_type}
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {profileNames[u.author_id] ?? u.author_role} ·{" "}
                        {formatDateTime(u.created_at)}
                      </span>
                    </div>
                    <p className="text-sm text-foreground">{u.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Append-only Audit Trail */}
          <section className="space-y-4 rounded-[8px] border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                Activity &amp; Audit History
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                Append-Only
              </span>
            </div>
            <AuditTimeline
              logs={detail.activityLogs}
              profileNames={profileNames}
            />
          </section>
        </div>

        {/* Right sticky action panel */}
        <aside className="lg:sticky lg:top-6">
          <ManagerComplaintControls
            complaint={c}
            technicians={technicians}
            currentUserId={userId}
            repairEvidenceCount={repairEvidenceCount}
          />
        </aside>
      </div>
    </div>
  );
}
