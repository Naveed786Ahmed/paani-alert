import Link from "next/link";
import { Plus } from "lucide-react";
import { requireManager } from "@/lib/auth/guards";
import { listWaterPoints } from "@/lib/queries/data";
import { SchemaSetupNotice } from "@/components/app/schema-setup-notice";
import { WaterPointList } from "@/components/water-points/water-point-list";
import { Button } from "@/components/ui/button";

export default async function WaterPointsPage() {
  await requireManager();
  const { data: waterPoints, schemaMissing, error } = await listWaterPoints();

  const operationalCount = waterPoints.filter(
    (wp) => wp.status === "operational"
  ).length;
  const maintenanceCount = waterPoints.filter(
    (wp) => wp.status === "under_maintenance"
  ).length;
  const nonOperationalCount = waterPoints.filter(
    (wp) => wp.status === "non_operational"
  ).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-teal">
            Infrastructure Registry
          </p>
          <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.015em] text-foreground">
            Water Points
          </h1>
          <p className="text-sm text-muted-foreground">
            Register sites, manage operational status, and issue unique QR
            labels.
          </p>
        </div>

        <Button asChild variant="teal" className="self-start sm:self-auto">
          <Link href="/manager/water-points/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Register Water Point
          </Link>
        </Button>
      </header>

      {schemaMissing ? <SchemaSetupNotice /> : null}

      {!schemaMissing && error ? (
        <div
          role="alert"
          className="rounded-[6px] border border-[#e4bcbc] bg-[#faf2f2] px-4 py-3 text-sm text-destructive"
        >
          Unable to load water points right now. Please refresh and try again.
        </div>
      ) : null}

      {!schemaMissing && waterPoints.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-[6px] border border-border bg-card px-5 py-3 text-sm">
          <div>
            <span className="font-mono font-semibold text-foreground">
              {waterPoints.length}
            </span>{" "}
            <span className="text-muted-foreground">registered</span>
          </div>
          <div>
            <span className="font-mono font-semibold text-[#0b5d5c]">
              {operationalCount}
            </span>{" "}
            <span className="text-muted-foreground">operational</span>
          </div>
          <div>
            <span className="font-mono font-semibold text-[#8a5800]">
              {maintenanceCount}
            </span>{" "}
            <span className="text-muted-foreground">under maintenance</span>
          </div>
          <div>
            <span className="font-mono font-semibold text-destructive">
              {nonOperationalCount}
            </span>{" "}
            <span className="text-muted-foreground">non-operational</span>
          </div>
        </div>
      ) : null}

      <WaterPointList waterPoints={waterPoints} />
    </div>
  );
}
