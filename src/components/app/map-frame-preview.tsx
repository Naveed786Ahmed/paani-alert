import { Compass, Layers, MapPin, Minus, Plus } from "lucide-react";

/**
 * Spatial operations map canvas shell (zero fake pins or fabricated coordinates).
 * Ready to mount Leaflet + OpenStreetMap once real water_points data lands.
 */
export function MapFramePreview() {
  return (
    <div className="relative flex h-[280px] flex-col overflow-hidden rounded-[8px] border border-border bg-[#eceee9] sm:h-[310px]">
      {/* Stylized abstract coastal/grid schematic — purely decorative, zero fake pins */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 600 320"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="civic-map-grid"
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(14,34,51,0.06)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="600" height="320" fill="url(#civic-map-grid)" />
        {/* Abstract arterial lines evoking street layout */}
        <path
          d="M-20 220 C 120 190, 210 140, 360 155 C 460 165, 530 110, 620 90"
          fill="none"
          stroke="rgba(14,34,51,0.08)"
          strokeWidth="6"
        />
        <path
          d="M120 -10 C 155 100, 175 180, 220 330"
          fill="none"
          stroke="rgba(14,34,51,0.07)"
          strokeWidth="4"
        />
        <path
          d="M390 -10 C 370 110, 410 210, 375 330"
          fill="none"
          stroke="rgba(14,34,51,0.06)"
          strokeWidth="3"
        />
        {/* Faint water-coast wash along bottom-left */}
        <path
          d="M-10 265 Q 110 245, 195 280 T 360 325 L -10 325 Z"
          fill="rgba(14,124,123,0.10)"
        />
      </svg>

      {/* Top map toolbar */}
      <div className="relative z-10 flex items-center justify-between p-3">
        <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-border-strong/70 bg-card/90 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-foreground backdrop-blur">
          <Compass className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
          Karachi
        </span>

        <div className="flex items-center gap-1">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-[4px] border border-border-strong/70 bg-card/90 text-muted-foreground/60 backdrop-blur"
          >
            <Layers className="h-3.5 w-3.5" />
          </span>
          <div
            aria-hidden="true"
            className="flex overflow-hidden rounded-[4px] border border-border-strong/70 bg-card/90 backdrop-blur"
          >
            <span className="flex h-7 w-7 items-center justify-center border-r border-border text-muted-foreground/60">
              <Plus className="h-3.5 w-3.5" />
            </span>
            <span className="flex h-7 w-7 items-center justify-center text-muted-foreground/60">
              <Minus className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Centered honest empty-map badge */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 text-center">
        <div className="flex flex-col items-center gap-2 rounded-[8px] border border-border-strong/70 bg-card/95 px-5 py-4 shadow-sm backdrop-blur">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-soft text-[#0b5d5c]">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-foreground">
            No mapped water points
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
            Live pins appear once sites are registered
          </p>
        </div>
      </div>

      {/* Bottom legend strip */}
      <div className="relative z-10 flex items-center justify-between border-t border-border/70 bg-card/85 px-3 py-2 text-[10px] text-muted-foreground backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-teal" aria-hidden="true" />
            Operational
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full bg-[#c68a1c]"
              aria-hidden="true"
            />
            Attention
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full bg-destructive"
              aria-hidden="true"
            />
            Outage
          </span>
        </div>
        <span className="hidden font-mono uppercase tracking-[0.06em] sm:inline">
          OSM Layer
        </span>
      </div>
    </div>
  );
}
