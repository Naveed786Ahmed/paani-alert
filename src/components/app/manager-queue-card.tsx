"use client";

import { useState } from "react";
import { Inbox, Search, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "./empty-state";

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "submitted", label: "Open" },
  { id: "in_progress", label: "In Progress" },
  { id: "resolved", label: "Resolved" },
  { id: "verified", label: "Verified" },
] as const;

type FilterTabId = (typeof FILTER_TABS)[number]["id"];

export function ManagerQueueCard() {
  const [activeTab, setActiveTab] = useState<FilterTabId>("all");
  const [query, setQuery] = useState("");

  const hasFilter = activeTab !== "all" || query.trim().length > 0;

  return (
    <section
      aria-labelledby="complaints-queue-heading"
      className="flex flex-col overflow-hidden rounded-[8px] border border-border bg-card"
    >
      {/* Header + Quick Search */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2.5">
          <h2
            id="complaints-queue-heading"
            className="text-[15px] font-semibold tracking-[-0.01em] text-foreground"
          >
            Complaints Queue
          </h2>
          <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
            0
          </span>
        </div>

        <div className="relative w-full sm:w-60">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference or site..."
            aria-label="Search complaints"
            className="h-8 w-full rounded-[5px] border border-input bg-background pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
          />
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/45 px-4 py-2 sm:px-5">
        <div
          role="tablist"
          aria-label="Filter complaints by status"
          className="flex gap-1 overflow-x-auto"
        >
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "shrink-0 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-all duration-150",
                  active
                    ? "bg-card text-foreground shadow-sm ring-1 ring-border-strong/70"
                    : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="hidden shrink-0 items-center gap-1 rounded-[4px] border border-border bg-card px-2 py-1 text-[11px] text-muted-foreground sm:inline-flex">
          <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
          Priority
        </span>
      </div>

      {/* Table column header */}
      <div className="hidden grid-cols-[100px_1.2fr_1fr_92px_108px] gap-3 border-b border-border bg-background/60 px-5 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground sm:grid">
        <span>Ref</span>
        <span>Water Point</span>
        <span>Fault</span>
        <span>Priority</span>
        <span className="text-right">Status</span>
      </div>

      {/* Intentional empty state */}
      <EmptyState
        icon={Inbox}
        title={hasFilter ? "No matching complaints" : "No complaints in queue"}
        description={
          hasFilter
            ? "Adjust or clear your current filter."
            : "Reported faults will appear here for review and dispatch."
        }
        action={
          hasFilter ? (
            <button
              type="button"
              onClick={() => {
                setActiveTab("all");
                setQuery("");
              }}
              className="rounded-[4px] border border-border-strong bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            >
              Clear filters
            </button>
          ) : undefined
        }
      />
    </section>
  );
}
