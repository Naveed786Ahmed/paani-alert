import { describe, expect, it } from "vitest";
import {
  computeAnalyticsSummary,
  filterAnalyticsComplaints,
  filterMapWaterPoints,
  hasActiveAnalyticsFilters,
  isValidCoordinates,
  parseAnalyticsFilters,
  parseCoordinatePair,
  type AnalyticsComplaintRow,
  type AnalyticsTechnician,
  type AnalyticsWaterPoint,
} from "@/lib/domain/analytics";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
} from "@/lib/domain/constants";

const NOW_MS = Date.parse("2026-12-26T12:00:00.000Z");

const SAMPLE_WATER_POINTS: AnalyticsWaterPoint[] = [
  {
    id: "wp-1",
    code: "WP-NORTH-01",
    name: "North Site",
    area: "North Nazimabad",
    address: "Block H Main Road",
    latitude: 24.94,
    longitude: 67.04,
    status: "operational",
  },
  {
    id: "wp-2",
    code: "WP-EAST-01",
    name: "East Site",
    area: "Gulshan",
    address: "Block 7 Street 4",
    latitude: 24.92,
    longitude: 67.09,
    status: "non_operational",
  },
  {
    id: "wp-3",
    code: "WP-MAINT-01",
    name: "Maint Site",
    area: "Gulshan",
    address: "Block 10 Near Park",
    latitude: null,
    longitude: null,
    status: "under_maintenance",
  },
  {
    id: "wp-4",
    code: "WP-BAD-01",
    name: "Invalid Coords Site",
    area: "Clifton",
    address: "Block 2",
    latitude: 95,
    longitude: 67.02,
    status: "unknown",
  },
];

const SAMPLE_TECHS: AnalyticsTechnician[] = [
  { id: "tech-1", full_name: "Ali Raza" },
  { id: "tech-2", full_name: "Bilal Ahmed" },
];

const SAMPLE_COMPLAINTS: AnalyticsComplaintRow[] = [
  {
    id: "c-old-active",
    water_point_id: "wp-1",
    category: "leakage_tap",
    status: "in_progress",
    priority: "high",
    assigned_technician_id: "tech-1",
    created_at: "2026-11-11T12:00:00.000Z",
    resolved_at: null,
    verified_at: null,
  },
  {
    id: "c-old-verified-recently",
    water_point_id: "wp-1",
    category: "water_supply",
    status: "verified_closed",
    priority: "medium",
    assigned_technician_id: "tech-1",
    created_at: "2026-12-06T00:00:00.000Z",
    resolved_at: "2026-12-06T10:00:00.000Z",
    verified_at: "2026-12-24T23:30:00.000Z",
  },
  {
    id: "c-recent-resolved",
    water_point_id: "wp-2",
    category: "pump_electrical",
    status: "resolved",
    priority: "critical",
    assigned_technician_id: "tech-2",
    created_at: "2026-12-24T00:00:00.000Z",
    resolved_at: "2026-12-24T06:00:00.000Z",
    verified_at: null,
  },
  {
    id: "c-recent-submitted",
    water_point_id: "wp-2",
    category: "filtration",
    status: "submitted",
    priority: "low",
    assigned_technician_id: null,
    created_at: "2026-12-25T08:00:00.000Z",
    resolved_at: null,
    verified_at: null,
  },
  {
    id: "c-invalid-duration",
    water_point_id: "wp-3",
    category: "sanitation",
    status: "verified_closed",
    priority: "medium",
    assigned_technician_id: "tech-2",
    created_at: "2026-12-25T10:00:00.000Z",
    resolved_at: "2026-12-25T09:00:00.000Z",
    verified_at: "2026-12-25T12:00:00.000Z",
  },
  {
    id: "c-null-resolved",
    water_point_id: "wp-3",
    category: "other",
    status: "verified_closed",
    priority: "medium",
    assigned_technician_id: "tech-2",
    created_at: "2026-12-23T00:00:00.000Z",
    resolved_at: null,
    verified_at: "2026-12-25T00:00:00.000Z",
  },
];

describe("F06 analytics engine", () => {
  it("computes all 8 overview KPIs accurately while keeping resolved and verified_closed separate", () => {
    const summary = computeAnalyticsSummary({
      waterPoints: SAMPLE_WATER_POINTS,
      complaints: SAMPLE_COMPLAINTS,
      technicians: SAMPLE_TECHS,
      filters: parseAnalyticsFilters({}),
      nowMs: NOW_MS,
    });

    expect(summary.waterPoints.total).toBe(4);
    expect(summary.waterPoints.operational).toBe(1);
    expect(summary.waterPoints.nonOperational).toBe(1);
    expect(summary.waterPoints.underMaintenance).toBe(1);
    expect(summary.waterPoints.unknown).toBe(1);
    expect(summary.waterPoints.mapped).toBe(2);
    expect(summary.waterPoints.unmapped).toBe(2);

    expect(summary.complaints.total).toBe(6);
    expect(summary.complaints.pending).toBe(1);
    expect(summary.complaints.inProgress).toBe(1);
    expect(summary.complaints.resolved).toBe(1);
    expect(summary.complaints.verifiedClosed).toBe(3);
  });

  it("calculates avgRepairHours strictly from resolved_at - created_at (never verified_at)", () => {
    const summary = computeAnalyticsSummary({
      waterPoints: SAMPLE_WATER_POINTS,
      complaints: SAMPLE_COMPLAINTS,
      technicians: SAMPLE_TECHS,
      filters: parseAnalyticsFilters({}),
      nowMs: NOW_MS,
    });

    expect(summary.validRepairDurationCount).toBe(2);
    expect(summary.avgRepairHours).toBe(8);
  });

  it("applies UTC date filter using created_at for complaint KPIs and verified_at for Verified Completion Trend", () => {
    const summary = computeAnalyticsSummary({
      waterPoints: SAMPLE_WATER_POINTS,
      complaints: SAMPLE_COMPLAINTS,
      technicians: SAMPLE_TECHS,
      filters: parseAnalyticsFilters({ range: "7" }),
      nowMs: NOW_MS,
    });

    expect(summary.complaints.total).toBe(4);
    expect(summary.complaints.resolved).toBe(1);
    expect(summary.complaints.verifiedClosed).toBe(2);
    expect(summary.waterPoints.total).toBe(4);

    expect(summary.completionTrend).toEqual([
      { date: "2026-12-24", count: 1 },
      { date: "2026-12-25", count: 2 },
    ]);
  });

  it("keeps Current Active Workload independent of historical date filter and separates filtered technician breakdown", () => {
    const summary = computeAnalyticsSummary({
      waterPoints: SAMPLE_WATER_POINTS,
      complaints: SAMPLE_COMPLAINTS,
      technicians: SAMPLE_TECHS,
      filters: parseAnalyticsFilters({ range: "7" }),
      nowMs: NOW_MS,
    });

    expect(summary.currentActiveWorkloadTotal).toBe(1);
    expect(summary.currentActiveByTechnician).toEqual([
      { id: "tech-1", name: "Ali Raza", active: 1 },
      { id: "tech-2", name: "Bilal Ahmed", active: 0 },
    ]);

    expect(summary.technicianBreakdown).toEqual([
      { id: "tech-1", name: "Ali Raza", active: 0, resolved: 0, verifiedClosed: 0, total: 0 },
      { id: "tech-2", name: "Bilal Ahmed", active: 0, resolved: 1, verifiedClosed: 2, total: 3 },
    ]);
  });

  it("keeps map complaintCountsByWaterPoint as all-time totals independent of dashboard date/category filters", () => {
    const summary = computeAnalyticsSummary({
      waterPoints: SAMPLE_WATER_POINTS,
      complaints: SAMPLE_COMPLAINTS,
      technicians: SAMPLE_TECHS,
      filters: parseAnalyticsFilters({ range: "7", category: "filtration" }),
      nowMs: NOW_MS,
    });

    expect(summary.complaints.total).toBe(1);
    expect(summary.complaintCountsByWaterPoint).toEqual({
      "wp-1": 2,
      "wp-2": 2,
      "wp-3": 2,
    });
  });

  it("always returns all 8 lifecycle statuses and all 7 fault categories including zero counts", () => {
    const summary = computeAnalyticsSummary({
      waterPoints: SAMPLE_WATER_POINTS,
      complaints: [],
      technicians: [],
      filters: parseAnalyticsFilters({}),
      nowMs: NOW_MS,
    });

    expect(summary.statusDistribution).toHaveLength(COMPLAINT_STATUSES.length);
    expect(summary.statusDistribution.every((s) => s.count === 0)).toBe(true);
    expect(summary.categoryDistribution).toHaveLength(COMPLAINT_CATEGORIES.length);
    expect(summary.categoryDistribution.every((c) => c.count === 0)).toBe(true);
    expect(summary.areaDistribution).toEqual([]);
    expect(summary.completionTrend).toEqual([]);
    expect(summary.avgRepairHours).toBeNull();
    expect(summary.validRepairDurationCount).toBe(0);
  });

  it("groups area distribution strictly by actual water_points.area and excludes missing areas", () => {
    const orphanComplaint: AnalyticsComplaintRow = {
      id: "c-orphan",
      water_point_id: "wp-missing",
      category: "other",
      status: "submitted",
      priority: "low",
      assigned_technician_id: null,
      created_at: "2026-12-26T00:00:00.000Z",
      resolved_at: null,
      verified_at: null,
    };

    const summary = computeAnalyticsSummary({
      waterPoints: SAMPLE_WATER_POINTS,
      complaints: [...SAMPLE_COMPLAINTS, orphanComplaint],
      technicians: SAMPLE_TECHS,
      filters: parseAnalyticsFilters({}),
      nowMs: NOW_MS,
    });

    expect(summary.areaDistribution).toEqual([
      { name: "Gulshan", count: 4 },
      { name: "North Nazimabad", count: 2 },
    ]);
  });

  it("validates query filters safely and falls back to defaults on invalid values", () => {
    const parsed = parseAnalyticsFilters({
      range: "999",
      category: "bogus",
      status: "nonexistent",
      priority: "urgent",
      area: "Gulshan",
      tech: "tech-1",
    });

    expect(parsed).toEqual({
      range: "all",
      area: "Gulshan",
      category: "all",
      status: "all",
      priority: "all",
      tech: "tech-1",
    });
    expect(hasActiveAnalyticsFilters(parsed)).toBe(true);
    expect(hasActiveAnalyticsFilters(parseAnalyticsFilters({}))).toBe(false);
  });

  it("filters complaints by area, category, status, priority, and technician", () => {
    const wpAreaMap = new Map(SAMPLE_WATER_POINTS.map((wp) => [wp.id, wp.area]));
    const filtered = filterAnalyticsComplaints(
      SAMPLE_COMPLAINTS,
      wpAreaMap,
      parseAnalyticsFilters({
        area: "Gulshan",
        category: "pump_electrical",
        status: "resolved",
        priority: "critical",
        tech: "tech-2",
      }),
      NOW_MS,
      "created_at"
    );
    expect(filtered.map((c) => c.id)).toEqual(["c-recent-resolved"]);
  });

  it("validates map coordinates strictly, parses manual pairs, and filters map markers", () => {
    expect(isValidCoordinates(24.94, 67.04)).toBe(true);
    expect(isValidCoordinates(-90, -180)).toBe(true);
    expect(isValidCoordinates(90, 180)).toBe(true);
    expect(isValidCoordinates(91, 67)).toBe(false);
    expect(isValidCoordinates(24, 181)).toBe(false);
    expect(isValidCoordinates(null, 67)).toBe(false);
    expect(isValidCoordinates(Number.NaN, 67)).toBe(false);

    expect(parseCoordinatePair("24.86", "67.00")).toEqual({
      lat: 24.86,
      lng: 67,
    });
    expect(parseCoordinatePair("", "67.00")).toBeNull();
    expect(parseCoordinatePair("95", "67.00")).toBeNull();
    expect(parseCoordinatePair("abc", "67")).toBeNull();

    const filtered = filterMapWaterPoints(SAMPLE_WATER_POINTS, {
      status: "operational",
      area: "North Nazimabad",
    });
    expect(filtered.map((wp) => wp.id)).toEqual(["wp-1"]);
  });
});
