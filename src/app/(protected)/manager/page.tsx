import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Plus,
  Wrench,
} from "lucide-react";
import { requireManager } from "@/lib/auth/guards";
import {
  listComplaintsForManager,
  listProfileNamesMap,
  listWaterPoints,
} from "@/lib/queries/data";
import { getAllTimeComplaintCountsByWaterPoint } from "@/lib/queries/analytics";
import { StatTile } from "@/components/app/stat-tile";
import { SchemaSetupNotice } from "@/components/app/schema-setup-notice";
import { WaterPointsMap } from "@/components/maps/water-points-map";
import { ComplaintsTable } from "@/components/maintenance/complaints-table";
import { VerificationQueue } from "@/components/maintenance/verification-queue";
import { Button } from "@/components/ui/button";

export default async function ManagerDashboardPage() {
  const { profile } = await requireManager();
  const [wpRes, cRes, profileNames, complaintCounts] = await Promise.all([
    listWaterPoints(),
    listComplaintsForManager(),
    listProfileNamesMap(),
    getAllTimeComplaintCountsByWaterPoint(),
  ]);

  const waterPoints = wpRes.data;
  const complaints = cRes.data;
  const schemaMissing = wpRes.schemaMissing || cRes.schemaMissing;

  const operationalCount = waterPoints.filter(
    (w) => w.status === "operational"
  ).length;
  const maintenanceCount = waterPoints.filter(
    (w) => w.status === "under_maintenance"
  ).length;
  const nonOperationalCount = waterPoints.filter(
    (w) => w.status === "non_operational"
  ).length;

  const awaitingReview = complaints.filter(
    (c) => c.status === "submitted" || c.status === "under_review"
  ).length;
  const activeRepairs = complaints.filter(
    (c) =>
      c.status === "assigned" ||
      c.status === "in_progress" ||
      c.status === "reopened"
  ).length;
  const awaitingVerification = complaints.filter(
    (c) => c.status === "resolved"
  ).length;

  const firstName = profile.fullName.split(/\s+/)[0] ?? profile.fullName;

  return (
    <div className="animate-subtle-rise space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-[1.9rem] font-medium leading-tight tracking-[-0.02em] text-foreground sm:text-[2.1rem]">
            Operations Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, {firstName}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/manager/complaints">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              All Complaints
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/manager/water-points/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Register Water Point
            </Link>
          </Button>
        </div>
      </header>

      {schemaMissing ? <SchemaSetupNotice /> : null}

      {/* Real DB-derived KPI strip */}
      <section
        aria-label="Operational overview metrics"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
      >
        <StatTile
          label="Water Points"
          value={schemaMissing ? null : waterPoints.length}
          icon={MapPin}
          tone="navy"
          meta={
            schemaMissing
              ? "Pending DB"
              : `${operationalCount} operational`
          }
        />
        <StatTile
          label="Awaiting Review"
          value={schemaMissing ? null : awaitingReview}
          icon={AlertCircle}
          tone="amber"
          meta={schemaMissing ? "Pending DB" : `${complaints.length} total`}
        />
        <StatTile
          label="Active Repairs"
          value={schemaMissing ? null : activeRepairs}
          icon={Wrench}
          tone="slate"
          meta={
            schemaMissing
              ? "Pending DB"
              : `${maintenanceCount + nonOperationalCount} impacted`
          }
        />
        <Link
          href="/manager/complaints?status=resolved"
          className="block rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <StatTile
            label="Awaiting Verify"
            value={schemaMissing ? null : awaitingVerification}
            icon={CheckCircle2}
            tone="teal"
            meta={schemaMissing ? "Pending DB" : "Needs approval"}
          />
        </Link>
      </section>

      {/* Pending Verification review section */}
      {!schemaMissing ? (
        <VerificationQueue
          complaints={complaints}
          technicianNames={profileNames}
        />
      ) : null}

      {/* Primary Control Center Grid: Queue + Interactive Map */}
      <div className="grid gap-5 xl:grid-cols-[1.4fr_0.9fr] xl:items-start">
        <ComplaintsTable
          complaints={complaints}
          technicianNames={profileNames}
          compact
        />

        <section
          aria-labelledby="site-map-heading"
          className="overflow-hidden rounded-[8px] border border-border bg-card"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3.5 sm:px-5">
            <h2
              id="site-map-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-foreground"
            >
              Water Point Map
            </h2>
            <Link
              href="/manager/water-points"
              className="text-xs font-medium text-teal hover:underline"
            >
              Manage →
            </Link>
          </div>
          <div className="p-3">
            <WaterPointsMap
              waterPoints={waterPoints}
              complaintCounts={complaintCounts}
              showFilters
            />
          </div>
        </section>
      </div>
    </div>
  );
}
