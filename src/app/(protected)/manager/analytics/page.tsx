import { requireManager } from "@/lib/auth/guards";
import {
  listComplaintsForManager,
  listTechnicians,
  listWaterPoints,
} from "@/lib/queries/data";
import { getNowMs } from "@/lib/domain/format";
import { SchemaSetupNotice } from "@/components/app/schema-setup-notice";
import { AnalyticsDashboardClient } from "@/components/analytics/analytics-dashboard-client";

export default async function ManagerAnalyticsPage() {
  await requireManager();
  const [wpRes, cRes, technicians] = await Promise.all([
    listWaterPoints(),
    listComplaintsForManager(),
    listTechnicians(),
  ]);

  return (
    <div className="animate-subtle-rise space-y-5">
      <header>
        <h1 className="font-serif text-[1.9rem] font-medium leading-tight tracking-[-0.02em] text-foreground">
          Analytics
        </h1>
        <p className="text-sm text-muted-foreground">
          Live maintenance distributions derived directly from database records
        </p>
      </header>

      {wpRes.schemaMissing || cRes.schemaMissing ? <SchemaSetupNotice /> : null}

      <AnalyticsDashboardClient
        waterPoints={wpRes.data}
        complaints={cRes.data}
        technicians={technicians}
        renderedAtMs={getNowMs()}
      />
    </div>
  );
}
