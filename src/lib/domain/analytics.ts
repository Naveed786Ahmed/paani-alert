import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_CATEGORY_LABELS,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  COMPLAINT_STATUS_LABELS,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintStatus,
  type WaterPointStatus,
} from "./constants";

export const ANALYTICS_DATE_RANGES = ["all", "7", "30", "90"] as const;
export type AnalyticsDateRange = (typeof ANALYTICS_DATE_RANGES)[number];

export interface AnalyticsFilters {
  range: AnalyticsDateRange;
  area: string;
  category: string;
  status: string;
  priority: string;
  tech: string;
}

export interface AnalyticsWaterPoint {
  id: string;
  code: string;
  name: string;
  area: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  status: WaterPointStatus;
}

export interface AnalyticsComplaintRow {
  id: string;
  water_point_id: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  assigned_technician_id: string | null;
  created_at: string;
  resolved_at: string | null;
  verified_at: string | null;
}

export interface AnalyticsTechnician {
  id: string;
  full_name: string;
}

export interface AnalyticsSummary {
  waterPoints: {
    total: number;
    operational: number;
    underMaintenance: number;
    nonOperational: number;
    unknown: number;
    mapped: number;
    unmapped: number;
  };
  complaints: {
    total: number;
    pending: number;
    inProgress: number;
    resolved: number;
    verifiedClosed: number;
    reopened: number;
    rejected: number;
  };
  avgRepairHours: number | null;
  validRepairDurationCount: number;
  currentActiveWorkloadTotal: number;
  currentActiveByTechnician: Array<{
    id: string;
    name: string;
    active: number;
  }>;
  technicianBreakdown: Array<{
    id: string;
    name: string;
    active: number;
    resolved: number;
    verifiedClosed: number;
    total: number;
  }>;
  statusDistribution: Array<{
    status: ComplaintStatus;
    name: string;
    count: number;
  }>;
  categoryDistribution: Array<{
    category: ComplaintCategory;
    name: string;
    count: number;
  }>;
  areaDistribution: Array<{
    name: string;
    count: number;
  }>;
  completionTrend: Array<{
    date: string;
    count: number;
  }>;
  complaintCountsByWaterPoint: Record<string, number>;
  areas: string[];
}

const ACTIVE_ASSIGNED_STATUSES = new Set<ComplaintStatus>([
  "assigned",
  "in_progress",
  "reopened",
]);

export function isValidCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined
): boolean {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Parses a manual latitude/longitude text pair strictly.
 * Returns null if either value is empty, non-numeric, or out of valid bounds.
 */
export function parseCoordinatePair(
  rawLat: string,
  rawLng: string
): { lat: number; lng: number } | null {
  const latTrim = rawLat.trim();
  const lngTrim = rawLng.trim();
  if (!latTrim || !lngTrim) return null;

  const lat = Number(latTrim);
  const lng = Number(lngTrim);
  if (!isValidCoordinates(lat, lng)) return null;

  return { lat, lng };
}

function getSingleParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parseAnalyticsFilters(
  raw: Record<string, string | string[] | undefined>
): AnalyticsFilters {
  const rawRange = getSingleParam(raw.range)?.trim() ?? "all";
  const range: AnalyticsDateRange = (
    ANALYTICS_DATE_RANGES as readonly string[]
  ).includes(rawRange)
    ? (rawRange as AnalyticsDateRange)
    : "all";

  const rawCategory = getSingleParam(raw.category)?.trim() ?? "all";
  const category = (COMPLAINT_CATEGORIES as readonly string[]).includes(
    rawCategory
  )
    ? rawCategory
    : "all";

  const rawStatus = getSingleParam(raw.status)?.trim() ?? "all";
  const status = (COMPLAINT_STATUSES as readonly string[]).includes(rawStatus)
    ? rawStatus
    : "all";

  const rawPriority = getSingleParam(raw.priority)?.trim() ?? "all";
  const priority = (COMPLAINT_PRIORITIES as readonly string[]).includes(
    rawPriority
  )
    ? rawPriority
    : "all";

  const area = getSingleParam(raw.area)?.trim() || "all";
  const tech = getSingleParam(raw.tech)?.trim() || "all";

  return { range, area, category, status, priority, tech };
}

export function hasActiveAnalyticsFilters(filters: AnalyticsFilters): boolean {
  return (
    filters.range !== "all" ||
    filters.area !== "all" ||
    filters.category !== "all" ||
    filters.status !== "all" ||
    filters.priority !== "all" ||
    filters.tech !== "all"
  );
}

/**
 * Filters complaints using the requested UTC date timestamp field:
 * - "created_at" for complaint KPIs and status/category/area distributions
 * - "verified_at" for Verified Completion Trend
 */
export function filterAnalyticsComplaints(
  complaints: readonly AnalyticsComplaintRow[],
  waterPointAreaMap: ReadonlyMap<string, string>,
  filters: AnalyticsFilters,
  nowMs: number,
  dateField: "created_at" | "verified_at"
): AnalyticsComplaintRow[] {
  const cutoffMs =
    filters.range === "all"
      ? null
      : nowMs - Number(filters.range) * 24 * 60 * 60 * 1000;

  return complaints.filter((c) => {
    if (filters.area !== "all") {
      const area = waterPointAreaMap.get(c.water_point_id);
      if (area !== filters.area) return false;
    }
    if (filters.category !== "all" && c.category !== filters.category) {
      return false;
    }
    if (filters.status !== "all" && c.status !== filters.status) {
      return false;
    }
    if (filters.priority !== "all" && c.priority !== filters.priority) {
      return false;
    }
    if (filters.tech !== "all" && c.assigned_technician_id !== filters.tech) {
      return false;
    }

    if (cutoffMs !== null) {
      const rawTimestamp = c[dateField];
      if (!rawTimestamp) return false;
      const tsMs = Date.parse(rawTimestamp);
      if (Number.isNaN(tsMs) || tsMs < cutoffMs || tsMs > nowMs) {
        return false;
      }
    }

    return true;
  });
}

export function filterMapWaterPoints<
  T extends { status: WaterPointStatus; area: string },
>(
  waterPoints: readonly T[],
  filters: { status: string; area: string }
): T[] {
  return waterPoints.filter((wp) => {
    if (filters.status !== "all" && wp.status !== filters.status) return false;
    if (filters.area !== "all" && wp.area !== filters.area) return false;
    return true;
  });
}

export function computeAnalyticsSummary(params: {
  waterPoints: readonly AnalyticsWaterPoint[];
  complaints: readonly AnalyticsComplaintRow[];
  technicians: readonly AnalyticsTechnician[];
  filters: AnalyticsFilters;
  nowMs: number;
}): AnalyticsSummary {
  const { waterPoints, complaints, technicians, filters, nowMs } = params;

  const wpAreaMap = new Map<string, string>();
  const areaSet = new Set<string>();
  let operational = 0;
  let underMaintenance = 0;
  let nonOperational = 0;
  let unknown = 0;
  let mapped = 0;

  for (const wp of waterPoints) {
    if (wp.area.trim()) {
      wpAreaMap.set(wp.id, wp.area);
      areaSet.add(wp.area);
    }
    if (wp.status === "operational") operational += 1;
    else if (wp.status === "under_maintenance") underMaintenance += 1;
    else if (wp.status === "non_operational") nonOperational += 1;
    else unknown += 1;

    if (isValidCoordinates(wp.latitude, wp.longitude)) {
      mapped += 1;
    }
  }

  // All-time complaint counts per water point (independent of dashboard date/category filters)
  const complaintCountsByWaterPoint: Record<string, number> = {};
  for (const c of complaints) {
    complaintCountsByWaterPoint[c.water_point_id] =
      (complaintCountsByWaterPoint[c.water_point_id] ?? 0) + 1;
  }

  // LIVE Current Active Workload across all complaints (independent of historical date filter)
  let currentActiveWorkloadTotal = 0;
  const liveActiveMap = new Map<string, number>();
  for (const c of complaints) {
    if (
      c.assigned_technician_id &&
      ACTIVE_ASSIGNED_STATUSES.has(c.status)
    ) {
      currentActiveWorkloadTotal += 1;
      liveActiveMap.set(
        c.assigned_technician_id,
        (liveActiveMap.get(c.assigned_technician_id) ?? 0) + 1
      );
    }
  }

  const currentActiveByTechnician = technicians.map((t) => ({
    id: t.id,
    name: t.full_name,
    active: liveActiveMap.get(t.id) ?? 0,
  }));

  // Filtered complaints by created_at (UTC) for KPIs & status/category/area distributions
  const filteredByCreated = filterAnalyticsComplaints(
    complaints,
    wpAreaMap,
    filters,
    nowMs,
    "created_at"
  );

  let pending = 0;
  let inProgress = 0;
  let resolved = 0;
  let verifiedClosed = 0;
  let reopened = 0;
  let rejected = 0;

  const statusCounts = new Map<ComplaintStatus, number>();
  const categoryCounts = new Map<ComplaintCategory, number>();
  const areaCounts = new Map<string, number>();

  let durationSumHours = 0;
  let validRepairDurationCount = 0;

  for (const c of filteredByCreated) {
    statusCounts.set(c.status, (statusCounts.get(c.status) ?? 0) + 1);
    categoryCounts.set(c.category, (categoryCounts.get(c.category) ?? 0) + 1);

    const area = wpAreaMap.get(c.water_point_id);
    if (area) {
      areaCounts.set(area, (areaCounts.get(area) ?? 0) + 1);
    }

    if (c.status === "submitted" || c.status === "under_review") pending += 1;
    if (c.status === "reopened") {
      pending += 1;
      reopened += 1;
    }
    if (c.status === "assigned" || c.status === "in_progress") inProgress += 1;
    if (c.status === "resolved") resolved += 1;
    if (c.status === "verified_closed") verifiedClosed += 1;
    if (c.status === "rejected") rejected += 1;

    // Average repair duration uses ONLY created_at -> resolved_at (never verified_at)
    if (c.resolved_at) {
      const createdMs = Date.parse(c.created_at);
      const resolvedMs = Date.parse(c.resolved_at);
      if (
        !Number.isNaN(createdMs) &&
        !Number.isNaN(resolvedMs) &&
        resolvedMs > createdMs
      ) {
        durationSumHours += (resolvedMs - createdMs) / (1000 * 60 * 60);
        validRepairDurationCount += 1;
      }
    }
  }

  const avgRepairHours =
    validRepairDurationCount > 0
      ? Number((durationSumHours / validRepairDurationCount).toFixed(1))
      : null;

  const technicianBreakdown = technicians.map((t) => {
    const techRows = filteredByCreated.filter(
      (c) => c.assigned_technician_id === t.id
    );
    return {
      id: t.id,
      name: t.full_name,
      active: techRows.filter((c) => ACTIVE_ASSIGNED_STATUSES.has(c.status))
        .length,
      resolved: techRows.filter((c) => c.status === "resolved").length,
      verifiedClosed: techRows.filter((c) => c.status === "verified_closed")
        .length,
      total: techRows.length,
    };
  });

  // Always include all 8 lifecycle statuses and all 7 categories (including zeros)
  const statusDistribution = COMPLAINT_STATUSES.map((status) => ({
    status,
    name: COMPLAINT_STATUS_LABELS[status],
    count: statusCounts.get(status) ?? 0,
  }));

  const categoryDistribution = COMPLAINT_CATEGORIES.map((category) => ({
    category,
    name: COMPLAINT_CATEGORY_LABELS[category],
    count: categoryCounts.get(category) ?? 0,
  }));

  const areaDistribution = Array.from(areaCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // Verified Completion Trend filters by verified_at (UTC) and buckets by UTC YYYY-MM-DD
  const filteredByVerified = filterAnalyticsComplaints(
    complaints.filter((c) => c.status === "verified_closed" && c.verified_at),
    wpAreaMap,
    filters,
    nowMs,
    "verified_at"
  );

  const trendBuckets = new Map<string, number>();
  for (const c of filteredByVerified) {
    if (!c.verified_at) continue;
    const ms = Date.parse(c.verified_at);
    if (Number.isNaN(ms)) continue;
    const utcDay = new Date(ms).toISOString().slice(0, 10);
    trendBuckets.set(utcDay, (trendBuckets.get(utcDay) ?? 0) + 1);
  }

  const completionTrend = Array.from(trendBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  return {
    waterPoints: {
      total: waterPoints.length,
      operational,
      underMaintenance,
      nonOperational,
      unknown,
      mapped,
      unmapped: waterPoints.length - mapped,
    },
    complaints: {
      total: filteredByCreated.length,
      pending,
      inProgress,
      resolved,
      verifiedClosed,
      reopened,
      rejected,
    },
    avgRepairHours,
    validRepairDurationCount,
    currentActiveWorkloadTotal,
    currentActiveByTechnician,
    technicianBreakdown,
    statusDistribution,
    categoryDistribution,
    areaDistribution,
    completionTrend,
    complaintCountsByWaterPoint,
    areas: Array.from(areaSet).sort((a, b) => a.localeCompare(b)),
  };
}
