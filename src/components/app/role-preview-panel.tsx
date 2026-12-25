"use client";

import { useState } from "react";
import {
  Camera,
  CheckCircle2,
  Droplet,
  Filter,
  FlaskConical,
  MapPin,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusPill } from "@/components/app/status-pill";

type PreviewTab = "citizen" | "technician" | "manager";

const FAULT_CATEGORIES = [
  { id: "supply", label: "No Water", icon: Droplet },
  { id: "leak", label: "Leak / Tap", icon: Wrench },
  { id: "pump", label: "Pump / Power", icon: Zap },
  { id: "filter", label: "Filtration", icon: Filter },
  { id: "quality", label: "Water Quality", icon: FlaskConical },
  { id: "clean", label: "Sanitation", icon: Sparkles },
] as const;

export function RolePreviewPanel() {
  const [tab, setTab] = useState<PreviewTab>("citizen");
  const [selectedFault, setSelectedFault] = useState<string>("leak");

  return (
    <div className="overflow-hidden rounded-[12px] border border-border-strong bg-card shadow-sm">
      {/* Interactive mode switcher */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/70 px-3 py-2.5">
        <div
          role="tablist"
          aria-label="Interface preview"
          className="inline-flex rounded-[6px] border border-border bg-card p-0.5"
        >
          {(
            [
              { id: "citizen", label: "Citizen" },
              { id: "technician", label: "Technician" },
              { id: "manager", label: "Manager" },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={cn(
                  "rounded-[4px] px-3 py-1.5 text-xs font-medium transition-all duration-150",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <span className="hidden rounded-full bg-teal-soft px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.08em] text-[#0b5d5c] sm:inline-flex">
          UI Preview
        </span>
      </div>

      {/* Preview canvas */}
      <div className="min-h-[330px] p-5">
        {tab === "citizen" ? (
          <div className="animate-subtle-rise space-y-4">
            <div className="flex items-center justify-between rounded-[8px] border border-border bg-background px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-primary text-white">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-foreground">
                    Water Point
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    QR-identified · No login
                  </p>
                </div>
              </div>
              <StatusPill status="submitted" />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {FAULT_CATEGORIES.map(({ id, label, icon: Icon }) => {
                const selected = selectedFault === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedFault(id)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-2 rounded-[8px] border px-2 py-3.5 text-center transition-all duration-150",
                      selected
                        ? "border-teal bg-teal-soft text-[#0b5d5c] ring-1 ring-teal/30"
                        : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground"
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    <span className="text-[11px] font-medium leading-tight">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-[6px] border border-dashed border-border-strong bg-background px-3 py-2.5 text-xs text-muted-foreground">
                <Camera className="h-4 w-4 text-teal" aria-hidden="true" />
                <span>Add photo</span>
              </div>
              <span className="inline-flex h-[38px] items-center rounded-[6px] bg-primary px-4 text-xs font-medium text-white">
                Submit
              </span>
            </div>
          </div>
        ) : null}

        {tab === "technician" ? (
          <div className="animate-subtle-rise space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                Assigned Job Card
              </span>
              <StatusPill status="in_progress" />
            </div>

            <div className="rounded-[10px] border border-border-strong bg-background p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 rounded bg-border-strong/70" />
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                    <span>Site location · GPS</span>
                  </div>
                </div>
                <span className="rounded-[4px] border border-[#e7d4a8] bg-[#faf3e3] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#8a5800]">
                  Priority
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-border pt-3">
                <div className="flex flex-col items-center gap-1.5 rounded-[6px] border border-border bg-card py-2.5 text-[11px] font-medium text-primary">
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                  <span>Start</span>
                </div>
                <div className="flex flex-col items-center gap-1.5 rounded-[6px] border border-border bg-card py-2.5 text-[11px] font-medium text-primary">
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Evidence</span>
                </div>
                <div className="flex flex-col items-center gap-1.5 rounded-[6px] border border-teal/30 bg-teal-soft py-2.5 text-[11px] font-medium text-[#0b5d5c]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Resolve</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
              <span>One-handed workflow · Manager verifies closure</span>
            </div>
          </div>
        ) : null}

        {tab === "manager" ? (
          <div className="animate-subtle-rise space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {["Sites", "Open", "Verify"].map((metric) => (
                <div
                  key={metric}
                  className="rounded-[6px] border border-border bg-background p-3"
                >
                  <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
                    {metric}
                  </p>
                  <p className="mt-1 font-mono text-xl font-semibold text-border-strong">
                    —
                  </p>
                </div>
              ))}
            </div>

            <div className="overflow-hidden rounded-[8px] border border-border bg-background">
              <div className="flex items-center justify-between border-b border-border bg-secondary/70 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
                <span>Queue Layout</span>
                <span>Live on Connect</span>
              </div>
              <div className="divide-y divide-border">
                {(
                  [
                    "under_review",
                    "assigned",
                    "resolved",
                  ] as const
                ).map((status) => (
                  <div
                    key={status}
                    className="flex items-center justify-between gap-3 px-3 py-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-border-strong/70" />
                      <div className="h-2.5 w-28 rounded bg-border-strong/60" />
                    </div>
                    <StatusPill status={status} />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Live counts load from database</span>
              <StatusPill status="verified" />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
