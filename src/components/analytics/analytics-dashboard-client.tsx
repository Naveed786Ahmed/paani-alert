"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_CATEGORY_LABELS,
  COMPLAINT_PRIORITIES,
  COMPLAINT_PRIORITY_LABELS,
  COMPLAINT_STATUSES,
  COMPLAINT_STATUS_LABELS,
} from "@/lib/domain/constants";
import type {
  ComplaintSummaryRecord,
  TechnicianProfileRecord,
  WaterPointRecord,
} from "@/lib/domain/types";
import { EmptyState } from "@/components/app/empty-state";
import { Select } from "@/components/ui/select";
import { StatTile } from "@/components/app/stat-tile";
import { CheckCircle2, ClipboardList, Clock, MapPin } from "lucide-react";

interface AnalyticsClientProps {
  waterPoints: WaterPointRecord[];
  complaints: ComplaintSummaryRecord[];
  technicians: TechnicianProfileRecord[];
  renderedAtMs: number;
}

const CHART_COLORS = [
  "#0e2233",
  "#0e7c7b",
  "#2f8e8c",
  "#c68a1c",
  "#64748b",
  "#9e2a2b",
  "#475569",
];

export function AnalyticsDashboardClient({
  waterPoints,
  complaints,
  technicians,
  renderedAtMs,
}: AnalyticsClientProps) {
  const [areaFilter, setAreaFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [techFilter, setTechFilter] = useState("all");
  const [rangeDays, setRangeDays] = useState("all");

  const areas = useMemo(() => {
    const set = new Set<string>();
    for (const wp of waterPoints) set.add(wp.area);
    for (const c of complaints) {
      if (c.water_point?.area) set.add(c.water_point.area);
    }
    return Array.from(set).sort();
  }, [waterPoints, complaints]);

  const filtered = useMemo(() => {
    const cutoff =
      rangeDays === "all"
        ? null
        : renderedAtMs - Number(rangeDays) * 24 * 60 * 60 * 1000;

    return complaints.filter((c) => {
      if (areaFilter !== "all" && c.water_point?.area !== areaFilter)
        return false;
      if (categoryFilter !== "all" && c.category !== categoryFilter)
        return false;
      if (priorityFilter !== "all" && c.priority !== priorityFilter)
        return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (techFilter !== "all" && c.assigned_technician_id !== techFilter)
        return false;
      if (cutoff !== null && new Date(c.created_at).getTime() < cutoff)
        return false;
      return true;
    });
  }, [
    complaints,
    areaFilter,
    categoryFilter,
    priorityFilter,
    statusFilter,
    techFilter,
    rangeDays,
    renderedAtMs,
  ]);

  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of filtered) {
      counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([cat, count]) => ({
      name:
        COMPLAINT_CATEGORY_LABELS[
          cat as keyof typeof COMPLAINT_CATEGORY_LABELS
        ] ?? cat,
      count,
    }));
  }, [filtered]);

  const statusData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of filtered) {
      counts.set(c.status, (counts.get(c.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([status, count]) => ({
      name:
        COMPLAINT_STATUS_LABELS[
          status as keyof typeof COMPLAINT_STATUS_LABELS
        ] ?? status,
      count,
    }));
  }, [filtered]);

  const areaData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of filtered) {
      const area = c.water_point?.area;
      if (!area) continue;
      counts.set(area, (counts.get(area) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([area, count]) => ({ name: area, count }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  const workloadData = useMemo(() => {
    return technicians.map((t) => ({
      name: t.full_name,
      active: filtered.filter(
        (c) =>
          c.assigned_technician_id === t.id &&
          ["assigned", "in_progress", "reopened"].includes(c.status)
      ).length,
      closed: filtered.filter(
        (c) =>
          c.assigned_technician_id === t.id && c.status === "verified_closed"
      ).length,
    }));
  }, [technicians, filtered]);

  const completionTrend = useMemo(() => {
    const buckets = new Map<string, number>();
    for (const c of filtered) {
      if (!c.verified_at) continue;
      const day = c.verified_at.slice(0, 10);
      buckets.set(day, (buckets.get(day) ?? 0) + 1);
    }
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));
  }, [filtered]);

  const avgRepairHours = useMemo(() => {
    const durations: number[] = [];
    for (const c of filtered) {
      if (!c.verified_at) continue;
      const ms =
        new Date(c.verified_at).getTime() - new Date(c.created_at).getTime();
      if (ms > 0) durations.push(ms / (1000 * 60 * 60));
    }
    if (durations.length === 0) return null;
    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    return `${avg.toFixed(1)}h`;
  }, [filtered]);

  const verifiedCount = filtered.filter(
    (c) => c.status === "verified_closed"
  ).length;

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="grid grid-cols-2 gap-2.5 rounded-[8px] border border-border bg-card p-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <Select
          aria-label="Date range"
          value={rangeDays}
          onChange={(e) => setRangeDays(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">All Time</option>
          <option value="7">Last 7 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
        </Select>

        <Select
          aria-label="Filter by area"
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">All Areas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">All Categories</option>
          {COMPLAINT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {COMPLAINT_CATEGORY_LABELS[cat]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">All Priorities</option>
          {COMPLAINT_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {COMPLAINT_PRIORITY_LABELS[p]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">All Statuses</option>
          {COMPLAINT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {COMPLAINT_STATUS_LABELS[st]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by technician"
          value={techFilter}
          onChange={(e) => setTechFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">All Technicians</option>
          {technicians.map((t) => (
            <option key={t.id} value={t.id}>
              {t.full_name}
            </option>
          ))}
        </Select>
      </div>

      {/* Live summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Filtered Complaints"
          value={filtered.length}
          icon={ClipboardList}
          tone="navy"
        />
        <StatTile
          label="Verified / Closed"
          value={verifiedCount}
          icon={CheckCircle2}
          tone="teal"
        />
        <StatTile
          label="Avg. Resolution"
          value={avgRepairHours}
          icon={Clock}
          tone="amber"
          meta={avgRepairHours ? "Verified" : "No closures"}
        />
        <StatTile
          label="Registered Sites"
          value={waterPoints.length}
          icon={MapPin}
          tone="slate"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[8px] border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            By Fault Category
          </h2>
          {categoryData.length === 0 ? (
            <EmptyState
              compact
              icon={BarChart3}
              title="No category data yet"
              description="Submitted complaints will populate this distribution."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e0d8" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {categoryData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-[8px] border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            By Complaint Status
          </h2>
          {statusData.length === 0 ? (
            <EmptyState
              compact
              icon={BarChart3}
              title="No status data yet"
              description="Status counts reflect live database records."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{ bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e0d8" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0e7c7b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-[8px] border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            Technician Workload
          </h2>
          {workloadData.length === 0 ? (
            <EmptyState
              compact
              icon={BarChart3}
              title="No technicians provisioned"
              description="Workload compares active vs. verified jobs per technician."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workloadData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e0d8" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="active" name="Active" fill="#c68a1c" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="closed" name="Verified" fill="#0e7c7b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-[8px] border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            By Area
          </h2>
          {areaData.length === 0 ? (
            <EmptyState
              compact
              icon={BarChart3}
              title="No area distribution yet"
              description="Counts appear when complaints are submitted against registered sites."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={areaData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e0d8" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0e2233" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Repair Completion Trend */}
      <section className="rounded-[8px] border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold text-foreground">
          Verified Repair Completions Over Time
        </h2>
        {completionTrend.length === 0 ? (
          <EmptyState
            compact
            icon={CheckCircle2}
            title="No verified closures yet"
            description="Daily completion counts appear once repairs are verified and closed."
          />
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={completionTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e0d8" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Verified Closures" fill="#0e7c7b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
