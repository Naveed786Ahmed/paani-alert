"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Clock, Inbox, Play, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "./empty-state";

const JOB_TABS = [
  { id: "all", label: "All" },
  { id: "assigned", label: "Assigned" },
  { id: "active", label: "In Progress" },
  { id: "resolved", label: "Resolved" },
] as const;

type JobTabId = (typeof JOB_TABS)[number]["id"];

export function TechnicianJobsPanel() {
  const [tab, setTab] = useState<JobTabId>("all");

  return (
    <div className="space-y-5">
      {/* Compact visual summary chips */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {[
          { label: "Assigned", icon: Inbox, tone: "text-primary bg-primary/8" },
          { label: "Active", icon: Clock, tone: "text-[#8a5800] bg-[#faf3e3]" },
          {
            label: "Resolved",
            icon: CheckCircle2,
            tone: "text-[#0b5d5c] bg-teal-soft",
          },
        ].map(({ label, icon: Icon, tone }) => (
          <div
            key={label}
            className="flex flex-col items-center justify-center rounded-[10px] border border-border bg-card px-3 py-3.5 text-center sm:flex-row sm:justify-between sm:px-4 sm:text-left"
          >
            <div>
              <p className="font-mono text-2xl font-semibold leading-none tabular-nums text-border-strong">
                —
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

      {/* Large assigned-jobs empty state card */}
      <section className="overflow-hidden rounded-[12px] border border-border bg-card">
        <EmptyState
          icon={Wrench}
          title={
            tab === "all"
              ? "No assigned jobs"
              : `No ${JOB_TABS.find((t) => t.id === tab)?.label.toLowerCase()} jobs`
          }
          description="Jobs assigned to you will appear here as interactive field cards."
          className="py-12"
        />

        {/* Quiet quick-action pattern bar indicating native job actions */}
        <div className="grid grid-cols-3 gap-2 border-t border-border bg-background/70 p-3">
          {[
            { label: "Start Work", icon: Play },
            { label: "Add Photo", icon: Camera },
            { label: "Mark Resolved", icon: CheckCircle2 },
          ].map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              disabled
              className="flex min-h-[44px] cursor-not-allowed items-center justify-center gap-1.5 rounded-[7px] border border-border bg-card px-2 text-xs font-medium text-muted-foreground/70"
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
