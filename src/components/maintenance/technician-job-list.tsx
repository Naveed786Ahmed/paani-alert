"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Inbox, MapPin, Wrench } from "lucide-react";
import type { ComplaintSummaryRecord } from "@/lib/domain/types";
import { COMPLAINT_CATEGORY_LABELS } from "@/lib/domain/constants";
import { formatComplaintAge } from "@/lib/domain/format";
import { PriorityBadge, StatusPill } from "@/components/app/status-pill";
import { CategoryIcon } from "@/components/app/category-icon";
import { EmptyState } from "@/components/app/empty-state";
import { cn } from "@/lib/utils";

const JOB_TABS = [
  { id: "all", label: "All" },
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "Active" },
  { id: "resolved", label: "Resolved" },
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
  const resolvedCount = jobs.filter(
    (j) => j.status === "resolved" || j.status === "verified_closed"
  ).length;

  const filtered = jobs.filter((j) => {
    if (tab === "all") return true;
    if (tab === "assigned") return j.status === "assigned" || j.status === "reopened";
    if (tab === "in_progress") return j.status === "in_progress";
    return j.status === "resolved" || j.status === "verified_closed";
  });

  return (
    <div className="space-y-5">
      {/* Compact visual summary chips */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {[
          {
            label: "Assigned",
            count: assignedCount,
            icon: Inbox,
            tone: "text-primary bg-primary/8",
          },
          {
            label: "Active",
            count: activeCount,
            icon: Clock,
            tone: "text-[#8a5800] bg-[#faf3e3]",
          },
          {
            label: "Resolved",
            count: resolvedCount,
            icon: CheckCircle2,
            tone: "text-[#0b5d5c] bg-teal-soft",
          },
        ].map(({ label, count, icon: Icon, tone }) => (
          <div
            key={label}
            className="flex flex-col items-center justify-center rounded-[10px] border border-border bg-card px-3 py-3.5 text-center sm:flex-row sm:justify-between sm:px-4 sm:text-left"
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
                "mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full sm:mt-0",
                tone
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        ))}
      </div>

      {/* One-handed segmented filter bar */}
      <div
        role="tablist"
        aria-label="Filter assigned jobs"
        className="grid grid-cols-4 gap-1 rounded-[8px] border border-border bg-secondary/80 p-1"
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
                "min-h-[42px] rounded-[6px] px-2 text-xs font-semibold transition-all duration-150",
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
        <div className="rounded-[12px] border border-border bg-card">
          <EmptyState
            icon={Wrench}
            title={
              jobs.length === 0
                ? "No assigned jobs yet"
                : "No jobs in this filter"
            }
            description="Only jobs assigned directly to your account appear here."
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((job) => (
            <li key={job.id}>
              <Link
                href={`/technician/jobs/${job.id}`}
                className="group block rounded-[12px] border border-border-strong bg-card p-4 shadow-sm transition-all duration-150 hover:border-teal hover:shadow-md sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {job.reference_code}
                      </span>
                      <PriorityBadge priority={job.priority} />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">
                      {job.water_point?.name ?? "Water Point"}
                    </h3>
                  </div>
                  <StatusPill status={job.status} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 text-foreground">
                    <CategoryIcon
                      category={job.category}
                      className="h-3.5 w-3.5 text-teal"
                    />
                    {COMPLAINT_CATEGORY_LABELS[job.category]}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {job.water_point?.area ?? "—"}
                  </span>
                  <span className="font-mono text-[11px]">
                    {formatComplaintAge(job.created_at)}
                  </span>
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-border pt-3 text-xs font-medium text-teal">
                  <span>
                    {job.status === "assigned" || job.status === "reopened"
                      ? "Open to start repair"
                      : job.status === "in_progress"
                        ? "Continue work & upload evidence"
                        : "View job details"}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
