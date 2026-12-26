"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, MapPin } from "lucide-react";
import {
  isValidCoordinates,
  type AnalyticsWaterPoint,
} from "@/lib/domain/analytics";
import { WATER_POINT_STATUS_LABELS } from "@/lib/domain/constants";

interface WaterPointsLeafletMapProps {
  waterPoints: AnalyticsWaterPoint[];
  complaintCounts?: Record<string, number>;
  emptyFiltered?: boolean;
  heightClassName?: string;
}

const STATUS_COLORS: Record<string, string> = {
  operational: "#0e7c7b",
  under_maintenance: "#c68a1c",
  non_operational: "#9e2a2b",
  unknown: "#64748b",
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function WaterPointsLeafletMap({
  waterPoints,
  complaintCounts,
  emptyFiltered = false,
  heightClassName = "h-[290px] sm:h-[340px]",
}: WaterPointsLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tileError, setTileError] = useState(false);

  const mapped = waterPoints.filter(
    (wp): wp is AnalyticsWaterPoint & { latitude: number; longitude: number } =>
      isValidCoordinates(wp.latitude, wp.longitude)
  );
  const unmappedCount = waterPoints.length - mapped.length;

  const mappedKey = mapped
    .map(
      (w) =>
        `${w.id}:${w.latitude}:${w.longitude}:${w.status}:${complaintCounts?.[w.id] ?? 0}`
    )
    .join("|");

  useEffect(() => {
    if (!containerRef.current || mapped.length === 0) return;

    let cancelled = false;
    let mapInstance: import("leaflet").Map | null = null;

    (async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;

      const first = mapped[0]!;
      mapInstance = L.map(containerRef.current, {
        center: [first.latitude, first.longitude],
        zoom: 12,
        scrollWheelZoom: false,
      });

      const tiles = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }
      );

      tiles.on("tileerror", () => {
        if (!cancelled) setTileError(true);
      });
      tiles.addTo(mapInstance);

      const bounds: Array<[number, number]> = [];
      for (const wp of mapped) {
        const color = STATUS_COLORS[wp.status] ?? "#64748b";
        const totalComplaints = complaintCounts?.[wp.id] ?? 0;
        const marker = L.circleMarker([wp.latitude, wp.longitude], {
          radius: 9,
          fillColor: color,
          color: "#ffffff",
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.92,
        });

        marker.bindPopup(
          `<div style="font-family:sans-serif;min-width:190px;line-height:1.4;">
            <div style="font-family:monospace;font-size:10px;color:#526270;">${escapeHtml(wp.code)}</div>
            <div style="font-weight:600;color:#0e2233;margin-top:2px;">${escapeHtml(wp.name)}</div>
            <div style="font-size:11px;color:#334155;margin-top:2px;">${escapeHtml(wp.address)}</div>
            <div style="font-size:11px;color:#526270;">${escapeHtml(wp.area)}</div>
            <div style="font-size:11px;margin-top:5px;color:${color};font-weight:600;">${escapeHtml(WATER_POINT_STATUS_LABELS[wp.status])}</div>
            <div style="font-size:11px;margin-top:2px;color:#0e2233;">Total complaints (all-time): <strong>${totalComplaints}</strong></div>
            <a href="/manager/water-points/${encodeURIComponent(wp.id)}" style="display:inline-block;margin-top:6px;font-size:11px;color:#0e7c7b;text-decoration:underline;">Open Site →</a>
          </div>`
        );
        marker.addTo(mapInstance);
        bounds.push([wp.latitude, wp.longitude]);
      }

      if (bounds.length > 1) {
        mapInstance.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
    })();

    return () => {
      cancelled = true;
      if (mapInstance) {
        mapInstance.remove();
      }
    };
    // Re-init when visible markers, statuses, or complaint counts change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mappedKey]);

  if (mapped.length === 0) {
    return (
      <div
        className={`flex ${heightClassName} flex-col items-center justify-center rounded-[8px] border border-dashed border-border-strong bg-secondary/40 px-5 text-center`}
      >
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal-soft text-[#0b5d5c]">
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold text-foreground">
          {emptyFiltered
            ? "No matching water points on the map"
            : waterPoints.length === 0
              ? "No water points registered"
              : "No valid GPS coordinates added yet"}
        </p>
        <p className="mt-1 max-w-xs text-xs text-muted-foreground">
          {emptyFiltered
            ? "Try adjusting or clearing the map status/area filters."
            : waterPoints.length === 0
              ? "Add water points with verified coordinates to display them on the map."
              : `${waterPoints.length} registered site(s) do not have valid coordinates yet. Map positions are never invented.`}
        </p>
        {!emptyFiltered ? (
          <Link
            href="/manager/water-points"
            className="mt-3 text-xs font-medium text-teal hover:underline"
          >
            Manage water points →
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="relative overflow-hidden rounded-[8px] border border-border">
        <div
          ref={containerRef}
          className={`${heightClassName} w-full bg-[#eceee9]`}
          aria-label="Interactive water points map"
        />
        {tileError ? (
          <div className="flex items-center gap-2 border-t border-[#e7d4a8] bg-[#faf3e3] px-3 py-2 text-[11px] text-[#6f4700]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Map tiles could not load. Site pins and water-point links remain
            available.
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          {Object.entries(STATUS_COLORS).map(([status, color]) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              {
                WATER_POINT_STATUS_LABELS[
                  status as keyof typeof WATER_POINT_STATUS_LABELS
                ]
              }
            </span>
          ))}
        </div>
        {unmappedCount > 0 ? (
          <span className="font-mono text-[10px]">
            {unmappedCount} site(s) without valid coordinates
          </span>
        ) : null}
      </div>
    </div>
  );
}
