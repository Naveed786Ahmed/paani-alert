"use client";

import dynamic from "next/dynamic";
import type { WaterPointRecord } from "@/lib/domain/types";

const DynamicLeafletMap = dynamic(
  () =>
    import("./water-points-leaflet-map").then(
      (mod) => mod.WaterPointsLeafletMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[290px] items-center justify-center rounded-[8px] border border-border bg-secondary/50 text-xs text-muted-foreground">
        Loading map...
      </div>
    ),
  }
);

export function WaterPointsMap({
  waterPoints,
}: {
  waterPoints: WaterPointRecord[];
}) {
  return <DynamicLeafletMap waterPoints={waterPoints} />;
}
