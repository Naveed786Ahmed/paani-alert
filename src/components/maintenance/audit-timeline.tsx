import { ArrowRight } from "lucide-react";
import {
  COMPLAINT_STATUS_LABELS,
  type ComplaintStatus,
} from "@/lib/domain/constants";
import { formatDateTime } from "@/lib/domain/format";
import type { ActivityLogRecord } from "@/lib/domain/types";

interface AuditTimelineProps {
  logs: ActivityLogRecord[];
  profileNames?: Record<string, string>;
}

const ROLE_STYLES: Record<string, string> = {
  citizen: "bg-secondary text-muted-foreground",
  manager: "bg-primary/10 text-primary",
  technician: "bg-teal-soft text-[#0b5d5c]",
};

function formatStatusLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return (
    COMPLAINT_STATUS_LABELS[value as ComplaintStatus] ??
    value.replace(/_/g, " ")
  );
}

export function AuditTimeline({ logs, profileNames = {} }: AuditTimelineProps) {
  if (logs.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No activity events recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {logs.map((log) => {
        const actorName = log.actor_id
          ? profileNames[log.actor_id] ??
            (log.actor_role === "manager" ? "Manager" : "Technician")
          : "Citizen";
        const fromStatus = formatStatusLabel(log.metadata?.from_status);
        const toStatus = formatStatusLabel(log.metadata?.to_status);

        return (
          <li key={log.id} className="relative">
            <span
              className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-teal"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                {log.summary}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span
                  className={`rounded-[3px] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.06em] ${
                    ROLE_STYLES[log.actor_role] ?? ROLE_STYLES.citizen
                  }`}
                >
                  {actorName} · {log.actor_role}
                </span>
                {fromStatus && toStatus ? (
                  <span className="inline-flex items-center gap-1 rounded-[3px] border border-border bg-background px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.04em] text-foreground">
                    <span>{fromStatus}</span>
                    <ArrowRight className="h-2.5 w-2.5 text-teal" aria-hidden="true" />
                    <span>{toStatus}</span>
                  </span>
                ) : null}
                <span className="font-mono text-[10px]">
                  {formatDateTime(log.created_at)}
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
