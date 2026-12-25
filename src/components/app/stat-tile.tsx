import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatTileProps {
  label: string;
  value?: string | number | null;
  icon: LucideIcon;
  tone?: "navy" | "teal" | "amber" | "slate";
  meta?: string;
}

const TONE_MAP = {
  navy: {
    iconWrap: "bg-primary/8 text-primary border-primary/10",
    bar: "bg-primary/20",
  },
  teal: {
    iconWrap: "bg-teal-soft text-[#0b5d5c] border-[#b8d9d8]",
    bar: "bg-teal/30",
  },
  amber: {
    iconWrap: "bg-[#faf3e3] text-[#8a5800] border-[#e7d4a8]",
    bar: "bg-[#c68a1c]/30",
  },
  slate: {
    iconWrap: "bg-secondary text-muted-foreground border-border",
    bar: "bg-border-strong/50",
  },
} as const;

export function StatTile({
  label,
  value = null,
  icon: Icon,
  tone = "slate",
  meta,
}: StatTileProps) {
  const styles = TONE_MAP[tone];
  const hasValue = value !== null && value !== undefined && value !== "";

  return (
    <div className="group flex flex-col justify-between rounded-[8px] border border-border bg-card p-4 transition-all duration-150 hover:border-border-strong sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border transition-transform duration-150 group-hover:scale-105",
            styles.iconWrap
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-2">
        <span
          className={cn(
            "font-mono text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums",
            hasValue ? "text-foreground" : "text-border-strong"
          )}
        >
          {hasValue ? value : "—"}
        </span>
        {meta ? (
          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
            {meta}
          </span>
        ) : null}
      </div>

      <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-secondary">
        <div className={cn("h-full w-0 rounded-full transition-all", styles.bar)} />
      </div>
    </div>
  );
}
