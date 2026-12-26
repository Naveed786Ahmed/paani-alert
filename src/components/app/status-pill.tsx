import { cn } from "@/lib/utils";
import type {
  ComplaintPriority,
  ComplaintStatus,
  WaterPointStatus,
} from "@/lib/domain/constants";
import {
  COMPLAINT_PRIORITY_LABELS,
  COMPLAINT_STATUS_LABELS,
  WATER_POINT_STATUS_LABELS,
} from "@/lib/domain/constants";

export type ComplaintVisualStatus = ComplaintStatus | "verified";

const STATUS_STYLES: Record<
  ComplaintVisualStatus,
  { label: string; dot: string; wrap: string }
> = {
  submitted: {
    label: COMPLAINT_STATUS_LABELS.submitted,
    dot: "bg-slate-400",
    wrap: "border-border bg-secondary text-muted-foreground",
  },
  under_review: {
    label: COMPLAINT_STATUS_LABELS.under_review,
    dot: "bg-[#c68a1c]",
    wrap: "border-[#e7d4a8] bg-[#faf3e3] text-[#8a5800]",
  },
  assigned: {
    label: COMPLAINT_STATUS_LABELS.assigned,
    dot: "bg-primary",
    wrap: "border-primary/20 bg-primary/5 text-primary",
  },
  in_progress: {
    label: COMPLAINT_STATUS_LABELS.in_progress,
    dot: "bg-[#0e7c7b]",
    wrap: "border-[#b8d9d8] bg-teal-soft text-[#0b5d5c]",
  },
  resolved: {
    label: COMPLAINT_STATUS_LABELS.resolved,
    dot: "bg-[#0e7c7b]",
    wrap: "border-[#9bcac9] bg-[#d9eceb] text-[#084948]",
  },
  verified_closed: {
    label: COMPLAINT_STATUS_LABELS.verified_closed,
    dot: "bg-white",
    wrap: "border-teal bg-teal text-white",
  },
  verified: {
    label: "Verified",
    dot: "bg-white",
    wrap: "border-teal bg-teal text-white",
  },
  rejected: {
    label: COMPLAINT_STATUS_LABELS.rejected,
    dot: "bg-destructive",
    wrap: "border-[#eac6c6] bg-[#fbecec] text-destructive",
  },
  reopened: {
    label: COMPLAINT_STATUS_LABELS.reopened,
    dot: "bg-[#b45309]",
    wrap: "border-[#eccba3] bg-[#fef4e8] text-[#92400e]",
  },
};

export function StatusPill({
  status,
  className,
}: {
  status: ComplaintVisualStatus;
  className?: string;
}) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.submitted;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        s.wrap,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {s.label}
    </span>
  );
}

const PRIORITY_STYLES: Record<ComplaintPriority, string> = {
  low: "border-border bg-secondary text-muted-foreground",
  medium: "border-primary/20 bg-primary/5 text-primary",
  high: "border-[#e7c99b] bg-[#fdf3e3] text-[#9a5300]",
  critical: "border-[#e6baba] bg-[#fbecec] text-destructive font-semibold",
};

export function PriorityBadge({
  priority,
  className,
}: {
  priority: ComplaintPriority;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] whitespace-nowrap",
        PRIORITY_STYLES[priority],
        className
      )}
    >
      {COMPLAINT_PRIORITY_LABELS[priority]}
    </span>
  );
}

const WP_STATUS_STYLES: Record<
  WaterPointStatus,
  { dot: string; wrap: string }
> = {
  operational: {
    dot: "bg-teal",
    wrap: "border-[#b8d9d8] bg-teal-soft text-[#0b5d5c]",
  },
  under_maintenance: {
    dot: "bg-[#c68a1c]",
    wrap: "border-[#e7d4a8] bg-[#faf3e3] text-[#8a5800]",
  },
  non_operational: {
    dot: "bg-destructive",
    wrap: "border-[#eac6c6] bg-[#fbecec] text-destructive",
  },
  unknown: {
    dot: "bg-slate-400",
    wrap: "border-border bg-secondary text-muted-foreground",
  },
};

export function WaterPointStatusBadge({
  status,
  className,
}: {
  status: WaterPointStatus;
  className?: string;
}) {
  const s = WP_STATUS_STYLES[status] ?? WP_STATUS_STYLES.unknown;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        s.wrap,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {WATER_POINT_STATUS_LABELS[status]}
    </span>
  );
}
