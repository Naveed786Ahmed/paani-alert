"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Inbox, Search } from "lucide-react";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_CATEGORY_LABELS,
  COMPLAINT_PRIORITIES,
  COMPLAINT_PRIORITY_LABELS,
  COMPLAINT_STATUSES,
  COMPLAINT_STATUS_LABELS,
} from "@/lib/domain/constants";
import type { ComplaintSummaryRecord } from "@/lib/domain/types";
import { formatComplaintAge } from "@/lib/domain/format";
import { PriorityBadge, StatusPill } from "@/components/app/status-pill";
import { CategoryIcon } from "@/components/app/category-icon";
import { EmptyState } from "@/components/app/empty-state";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface ComplaintsTableProps {
  complaints: ComplaintSummaryRecord[];
  technicianNames: Record<string, string>;
  compact?: boolean;
  initialStatus?: string;
}

const QUICK_TABS = [
  { id: "all", label: "All" },
  { id: "submitted", label: "Submitted" },
  { id: "under_review", label: "Review" },
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "In Progress" },
  { id: "resolved", label: "Awaiting Verify" },
  { id: "reopened", label: "Reopened" },
  { id: "verified_closed", label: "Verified / Closed" },
  { id: "rejected", label: "Rejected" },
] as const;

export function ComplaintsTable({
  complaints,
  technicianNames,
  compact = false,
  initialStatus = "all",
}: ComplaintsTableProps) {
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const filtered = complaints.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (priorityFilter !== "all" && c.priority !== priorityFilter) return false;
    if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.reference_code.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      (c.water_point?.name.toLowerCase().includes(q) ?? false) ||
      (c.water_point?.code.toLowerCase().includes(q) ?? false) ||
      (c.water_point?.area.toLowerCase().includes(q) ?? false)
    );
  });

  const displayRows = compact ? filtered.slice(0, 8) : filtered;
  const hasFilter =
    statusFilter !== "all" ||
    priorityFilter !== "all" ||
    categoryFilter !== "all" ||
    query.trim().length > 0;

  return (
    <div className="overflow-hidden rounded-[8px] border border-border bg-card">
      {/* Header + Search */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
            {compact ? "Recent Complaints" : "Complaints Queue"}
          </h2>
          <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
            {filtered.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ref or site..."
              aria-label="Search complaints"
              className="h-8 w-full rounded-[5px] border border-input bg-background pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
            />
          </div>

          {!compact ? (
            <>
              <Select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-8 w-32 text-xs"
              >
                <option value="all">All Priorities</option>
                {COMPLAINT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {COMPLAINT_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 w-44 text-xs"
              >
                <option value="all">All Categories</option>
                {COMPLAINT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {COMPLAINT_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 w-36 text-xs"
              >
                <option value="all">All Statuses</option>
                {COMPLAINT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {COMPLAINT_STATUS_LABELS[st]}
                  </option>
                ))}
              </Select>
            </>
          ) : null}
        </div>
      </div>

      {/* Quick status tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border bg-secondary/45 px-4 py-2 sm:px-5">
        {QUICK_TABS.map((tab) => {
          const active = statusFilter === tab.id;
          const count =
            tab.id === "all"
              ? complaints.length
              : complaints.filter((c) => c.status === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                "shrink-0 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-all duration-150",
                active
                  ? "bg-card text-foreground shadow-sm ring-1 ring-border-strong/70"
                  : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
              )}
            >
              {tab.label}
              <span className="ml-1.5 font-mono text-[10px] opacity-70">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {displayRows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={hasFilter ? "No matching complaints" : "No complaints submitted yet"}
          description={
            hasFilter
              ? "Try clearing or widening your filters."
              : "Complaints submitted through water-point QR codes will appear here."
          }
          action={
            hasFilter ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setPriorityFilter("all");
                  setCategoryFilter("all");
                  setQuery("");
                }}
                className="rounded-[4px] border border-border-strong bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
              >
                Clear filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-border bg-background/60 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
              <tr>
                <th className="px-5 py-2.5 font-medium">Reference</th>
                <th className="px-4 py-2.5 font-medium">Water Point</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 font-medium">Priority</th>
                <th className="px-4 py-2.5 font-medium">Assignee</th>
                <th className="px-4 py-2.5 font-medium">Age</th>
                <th className="px-5 py-2.5 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {displayRows.map((c) => {
                const techName = c.assigned_technician_id
                  ? technicianNames[c.assigned_technician_id] ?? "Assigned"
                  : null;
                return (
                  <tr
                    key={c.id}
                    className="transition-colors hover:bg-background/80"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/manager/complaints/${c.id}`}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-primary hover:underline"
                      >
                        {c.reference_code}
                        {c.is_potential_duplicate ? (
                          <span
                            title="Possible duplicate — review required"
                            className="inline-flex items-center text-[#b45309]"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                          </span>
                        ) : null}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-medium text-foreground">
                        {c.water_point?.name ?? "Unknown site"}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {c.water_point?.area ?? "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
                        <CategoryIcon
                          category={c.category}
                          className="h-3.5 w-3.5 text-teal"
                        />
                        {COMPLAINT_CATEGORY_LABELS[c.category]}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <PriorityBadge priority={c.priority} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                      {techName ?? "Unassigned"}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-muted-foreground">
                      {formatComplaintAge(c.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link href={`/manager/complaints/${c.id}`}>
                        <StatusPill status={c.status} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {compact && filtered.length > 8 ? (
        <div className="border-t border-border bg-secondary/35 px-5 py-2.5 text-right">
          <Link
            href="/manager/complaints"
            className="text-xs font-medium text-teal hover:underline"
          >
            View all {filtered.length} complaints →
          </Link>
        </div>
      ) : null}
    </div>
  );
}
