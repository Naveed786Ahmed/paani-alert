"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Inbox,
  MapPin,
  Wrench,
} from "lucide-react";
import type { ComplaintSummaryRecord } from "@/lib/domain/types";
import { COMPLAINT_CATEGORY_LABELS } from "@/lib/domain/constants";
import { formatComplaintAge, formatDateTime } from "@/lib/domain/format";
import { PriorityBadge, StatusPill } from "@/components/app/status-pill";
import { CategoryIcon } from "@/components/app/category-icon";
import { EmptyState } from "@/components/app/empty-state";
import { cn } from "@/lib/utils";

const JOB_TABS = [
  { id: "all", label: "All" },
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "In Progress" },
  { id: "resolved", label: "Awaiting Verify" },
] as const;

type JobTabId = (typeof JOB_TABS)[number]["id"];

export function TechnicianJobList({
  jobs,
}: {
  jobs: ComplaintSummaryRecord[];
}) {
  const [tab, setTab] = useState<JobTabId>("all");

  const assignedCount = jobs.filter(
    (j) => j.status === "assigned" || j.status === "reopened"
  ).length;
  const activeCount = jobs.filter((j) => j.status === "in_progress").length;
  const awaitingVerifyCount = jobs.filter(
    (j) => j.status === "resolved"
  ).length;

  const filtered = jobs.filter((j) => {
    if (tab === "all") return true;
    if (tab === "assigned")
      return j.status === "assigned" || j.status === "reopened";
    if (tab === "in_progress") return j.status === "in_progress";
    return j.status === "resolved";
  });

  return (
    <div className="space-y-5">
      {/* Clear status breakdown: Assigned / In Progress / Awaiting Verification */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {[
          {
            label: "Assigned",
            count: assignedCount,
            icon: Inbox,
            tone: "text-primary bg-primary/8 border-primary/15",
          },
          {
            label: "In Progress",
            count: activeCount,
            icon: Clock,
            tone: "text-[#8a5800] bg-[#faf3e3] border-[#e7d4a8]",
          },
          {
            label: "Awaiting Verify",
            count: awaitingVerifyCount,
            icon: CheckCircle2,
            tone: "text-[#0b5d5c] bg-teal-soft border-[#b8d9d8]",
          },
        ].map(({ label, count, icon: Icon, tone }) => (
          <div
            key={label}
            className="flex flex-col items-center justify-center rounded-[8px] border border-border-strong/80 bg-card px-2.5 py-3.5 text-center sm:flex-row sm:justify-between sm:px-4 sm:text-left"
          >
            <div>
              <p className="font-mono text-2xl font-semibold leading-none tabular-nums text-foreground">
                {count}
              </p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                {label}
              </p>
            </div>
            <span
              className={cn(
                "mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border sm:mt-0",
                tone
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div
        role="tablist"
        aria-label="Filter assigned jobs"
        className="grid grid-cols-4 gap-1 rounded-[6px] border border-border bg-secondary/80 p-1"
      >
        {JOB_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "min-h-[42px] rounded-[4px] px-1.5 text-[11px] font-semibold transition-colors sm:px-2 sm:text-xs",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[8px] border border-border bg-card">
          <EmptyState
            icon={Wrench}
            title={
              jobs.length === 0
                ? "No jobs assigned yet"
                : "No jobs match this filter"
            }
            description={
              jobs.length === 0
                ? "Complaints assigned to you by a manager will appear here with location, description, and repair actions."
                : "Select another status tab to view your assigned work."
            }
          />
        </div>
      ) : (
        <ul className="space-y-3.5">
          {filtered.map((job) => (
            <li key={job.id}>
              <Link
                href={`/technician/jobs/${job.id}`}
                className="group block overflow-hidden rounded-[8px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.04)] transition-colors hover:border-teal"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border bg-secondary/35 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {job.reference_code}
                    </span>
                    <PriorityBadge priority={job.priority} />
                  </div>
                  <StatusPill status={job.status} />
                </div>

                <div className="space-y-3 p-4 sm:p-5">
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold leading-snug text-foreground">
                      {job.water_point?.name ?? "Water Point"}
                    </h3>
                    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <MapPin
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal"
                        aria-hidden="true"
                      />
                      <span>
                        {job.water_point
                          ? `${job.water_point.address} · ${job.water_point.area}`
                          : "Location unavailable"}
                      </span>
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0b5d5c]">
                      <CategoryIcon
                        category={job.category}
                        className="h-3.5 w-3.5"
                      />
                      {COMPLAINT_CATEGORY_LABELS[job.category]}
                    </p>
                    <p className="line-clamp-2 text-sm leading-relaxed text-foreground/90">
                      {job.description}
                    </p>
                  </div>

                  {job.status === "reopened" && job.rejection_reason ? (
                    <div className="flex items-start gap-2 rounded-[6px] border border-[#e6baba] bg-[#fbf1f1] px-3 py-2 text-xs text-destructive">
                      <AlertTriangle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="line-clamp-2">
                        <strong className="font-semibold">
                          Verification rejected:
                        </strong>{" "}
                        {job.rejection_reason}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <CalendarClock
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      {job.active_assignment?.assigned_at
                        ? `Assigned ${formatDateTime(job.active_assignment.assigned_at)}`
                        : `Reported ${formatComplaintAge(job.created_at)}`}
                    </span>

                    <span className="inline-flex items-center gap-1 font-medium text-teal">
                      {job.status === "assigned" || job.status === "reopened"
                        ? "Open to start"
                        : job.status === "in_progress"
                          ? "Update & resolve"
                          : "View details"}
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
