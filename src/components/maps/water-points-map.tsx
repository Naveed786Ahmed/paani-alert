"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { RotateCcw } from "lucide-react";
import {
  filterMapWaterPoints,
  type AnalyticsWaterPoint,
} from "@/lib/domain/analytics";
import {
  WATER_POINT_STATUSES,
  WATER_POINT_STATUS_LABELS,
} from "@/lib/domain/constants";
import { Select } from "@/components/ui/select";

const DynamicLeafletMap = dynamic(
  () =>
    import("./water-points-leaflet-map").then(
      (mod) => mod.WaterPointsLeafletMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[290px] items-center justify-center rounded-[8px] border border-border bg-secondary/50 text-xs text-muted-foreground sm:h-[340px]">
        Loading map...
      </div>
    ),
  }
);

interface WaterPointsMapProps {
  waterPoints: AnalyticsWaterPoint[];
  complaintCounts?: Record<string, number>;
  showFilters?: boolean;
  heightClassName?: string;
}

export function WaterPointsMap({
  waterPoints,
  complaintCounts,
  showFilters = false,
  heightClassName,
}: WaterPointsMapProps) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [areaFilter, setAreaFilter] = useState("all");

  const areas = useMemo(() => {
    const set = new Set<string>();
    for (const wp of waterPoints) {
      if (wp.area.trim()) set.add(wp.area);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [waterPoints]);

  const filteredPoints = useMemo(
    () =>
      filterMapWaterPoints(waterPoints, {
        status: statusFilter,
        area: areaFilter,
      }),
    [waterPoints, statusFilter, areaFilter]
  );

  const hasFilter = statusFilter !== "all" || areaFilter !== "all";

  return (
    <div className="space-y-3">
      {showFilters && waterPoints.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter map by operational status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 w-44 text-xs"
          >
            <option value="all">All Statuses</option>
            {WATER_POINT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {WATER_POINT_STATUS_LABELS[st]}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter map by area"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="h-8 w-44 text-xs"
          >
            <option value="all">All Areas</option>
            {areas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </Select>

          {hasFilter ? (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setAreaFilter("all");
              }}
              className="inline-flex h-8 items-center gap-1 rounded-[5px] border border-border-strong bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>
      ) : null}

      <DynamicLeafletMap
        waterPoints={filteredPoints}
        complaintCounts={complaintCounts}
        emptyFiltered={hasFilter && filteredPoints.length === 0}
        heightClassName={heightClassName}
      />
    </div>
  );
}
