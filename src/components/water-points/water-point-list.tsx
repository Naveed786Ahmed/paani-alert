"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Plus, QrCode, Search } from "lucide-react";
import {
  WATER_POINT_STATUSES,
  WATER_POINT_STATUS_LABELS,
} from "@/lib/domain/constants";
import type { WaterPointRecord } from "@/lib/domain/types";
import { WaterPointStatusBadge } from "@/components/app/status-pill";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface WaterPointListProps {
  waterPoints: WaterPointRecord[];
}

export function WaterPointList({ waterPoints }: WaterPointListProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [areaFilter, setAreaFilter] = useState<string>("all");

  const areas = useMemo(() => {
    const unique = new Set<string>();
    for (const wp of waterPoints) unique.add(wp.area);
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [waterPoints]);

  const filtered = waterPoints.filter((wp) => {
    if (statusFilter !== "all" && wp.status !== statusFilter) return false;
    if (areaFilter !== "all" && wp.area !== areaFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      wp.code.toLowerCase().includes(q) ||
      wp.name.toLowerCase().includes(q) ||
      wp.area.toLowerCase().includes(q) ||
      wp.address.toLowerCase().includes(q)
    );
  });

  const hasFilters =
    query.trim().length > 0 || statusFilter !== "all" || areaFilter !== "all";

  return (
    <div className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.04)]">
      {/* Toolbar */}
      <div className="space-y-3 border-b border-border bg-secondary/35 px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, name, area, or address…"
              aria-label="Search water points"
              className="h-9 w-full rounded-[4px] border border-input bg-card pl-8 pr-3 text-sm text-foreground placeholder:text-muted-foreground/80 focus-visible:border-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
            />
          </div>

          {areas.length > 1 ? (
            <Select
              aria-label="Filter by area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="h-9 w-full text-xs sm:w-48"
            >
              <option value="all">All areas</option>
              {areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </Select>
          ) : null}
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={cn(
              "shrink-0 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors",
              statusFilter === "all"
                ? "bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground ring-1 ring-border hover:text-foreground"
            )}
          >
            All ({waterPoints.length})
          </button>
          {WATER_POINT_STATUSES.map((st) => {
            const count = waterPoints.filter((w) => w.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "shrink-0 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors",
                  statusFilter === st
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground ring-1 ring-border hover:text-foreground"
                )}
              >
                {WATER_POINT_STATUS_LABELS[st]} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={
            waterPoints.length === 0
              ? "No water points registered"
              : "No matching water points"
          }
          description={
            waterPoints.length === 0
              ? "Register your first public water point to assign a unique ID and generate its reporting QR code."
              : "Clear or adjust your search and filters to see registered sites."
          }
          action={
            waterPoints.length === 0 ? (
              <Button asChild variant="teal" size="sm">
                <Link href="/manager/water-points/new">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Register Water Point
                </Link>
              </Button>
            ) : hasFilters ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("all");
                  setAreaFilter("all");
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Mobile card layout */}
          <ul className="divide-y divide-border md:hidden">
            {filtered.map((wp) => (
              <li key={wp.id}>
                <Link
                  href={`/manager/water-points/${wp.id}`}
                  className="block space-y-2.5 px-4 py-4 transition-colors hover:bg-background/70"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {wp.code}
                    </span>
                    <WaterPointStatusBadge status={wp.status} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {wp.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {wp.address} · {wp.area}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs font-medium text-teal">
                    <span className="inline-flex items-center gap-1.5">
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      Details, status &amp; QR
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop management table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-border bg-background/70 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Site ID</th>
                  <th className="px-4 py-3">Name &amp; Address</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Coordinates</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((wp) => (
                  <tr
                    key={wp.id}
                    className="transition-colors hover:bg-background/60"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-primary">
                      <Link
                        href={`/manager/water-points/${wp.id}`}
                        className="hover:underline"
                      >
                        {wp.code}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/manager/water-points/${wp.id}`}
                        className="font-medium text-foreground hover:text-teal"
                      >
                        {wp.name}
                      </Link>
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {wp.address}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-foreground/90">
                      {wp.area}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-muted-foreground">
                      {wp.latitude !== null && wp.longitude !== null
                        ? `${wp.latitude.toFixed(4)}, ${wp.longitude.toFixed(4)}`
                        : "Not set"}
                    </td>
                    <td className="px-4 py-3.5">
                      <WaterPointStatusBadge status={wp.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/manager/water-points/${wp.id}`}>
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          Manage &amp; QR
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
