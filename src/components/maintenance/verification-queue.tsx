import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  MapPin,
} from "lucide-react";
import type { ComplaintSummaryRecord } from "@/lib/domain/types";
import { COMPLAINT_CATEGORY_LABELS } from "@/lib/domain/constants";
import { formatDateTime } from "@/lib/domain/format";
import { CategoryIcon } from "@/components/app/category-icon";
import { PriorityBadge } from "@/components/app/status-pill";
import { EmptyState } from "@/components/app/empty-state";

interface VerificationQueueProps {
  complaints: ComplaintSummaryRecord[];
  technicianNames: Record<string, string>;
}

export function VerificationQueue({
  complaints,
  technicianNames,
}: VerificationQueueProps) {
  const pending = complaints.filter((c) => c.status === "resolved");

  return (
    <section
      aria-labelledby="pending-verification-heading"
      className="overflow-hidden rounded-[8px] border border-border-strong bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-teal-soft/45 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-teal" aria-hidden="true" />
          <h2
            id="pending-verification-heading"
            className="text-[15px] font-semibold tracking-[-0.01em] text-foreground"
          >
            Pending Verification
          </h2>
          <span className="rounded-full bg-teal px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
            {pending.length}
          </span>
        </div>

        <Link
          href="/manager/complaints?status=resolved"
          className="text-xs font-medium text-[#0b5d5c] hover:underline"
        >
          View queue →
        </Link>
      </div>

      {pending.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No repairs awaiting verification"
          description="Repairs marked Resolved by technicians will appear here for Manager approval or rejection."
        />
      ) : (
        <ul className="divide-y divide-border">
          {pending.slice(0, 6).map((c) => {
            const techName = c.assigned_technician_id
              ? technicianNames[c.assigned_technician_id] ?? "Technician"
              : "Unassigned";
            const repairCount = c.repair_evidence_count ?? 0;

            return (
              <li
                key={c.id}
                className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-background/70 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/manager/complaints/${c.id}`}
                      className="font-mono text-xs font-semibold text-primary hover:underline"
                    >
                      {c.reference_code}
                    </Link>
                    <PriorityBadge priority={c.priority} />
                    {repairCount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#b8d9d8] bg-teal-soft px-2 py-0.5 font-mono text-[10px] font-medium text-[#0b5d5c]">
                        <Camera className="h-3 w-3" aria-hidden="true" />
                        {repairCount} repair photo{repairCount === 1 ? "" : "s"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#e7d4a8] bg-[#faf3e3] px-2 py-0.5 font-mono text-[10px] font-medium text-[#8a5800]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        No repair evidence
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 text-foreground">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-teal"
                        aria-hidden="true"
                      />
                      {c.water_point
                        ? `${c.water_point.name} · ${c.water_point.area}`
                        : "Water point unavailable"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CategoryIcon
                        category={c.category}
                        className="h-3.5 w-3.5 text-teal"
                      />
                      {COMPLAINT_CATEGORY_LABELS[c.category]}
                    </span>
                  </div>

                  <p className="text-[11px] text-muted-foreground">
                    Technician:{" "}
                    <strong className="font-medium text-foreground">
                      {techName}
                    </strong>
                    {c.resolved_at
                      ? ` · Resolved ${formatDateTime(c.resolved_at)}`
                      : ""}
                  </p>
                </div>

                <Link
                  href={`/manager/complaints/${c.id}`}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[6px] bg-teal px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#0b6665] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Review
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
