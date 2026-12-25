import { ShieldCheck } from "lucide-react";
import { requireTechnician } from "@/lib/auth/guards";
import { listComplaintsForTechnician } from "@/lib/queries/data";
import { SchemaSetupNotice } from "@/components/app/schema-setup-notice";
import { TechnicianJobList } from "@/components/maintenance/technician-job-list";

export default async function TechnicianDashboardPage() {
  const { profile } = await requireTechnician();
  const { data: jobs, schemaMissing } = await listComplaintsForTechnician();
  const firstName = profile.fullName.split(/\s+/)[0] ?? profile.fullName;

  return (
    <div className="animate-subtle-rise space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-teal">
            Maintenance Workspace
          </p>
          <h1 className="font-serif text-[1.95rem] font-medium leading-tight tracking-[-0.015em] text-foreground">
            My Assigned Jobs
          </h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, {firstName}. Only jobs assigned directly to you are
            shown.
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#b8d9d8] bg-teal-soft px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#0b5d5c]">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Assigned Only
        </span>
      </header>

      {schemaMissing ? <SchemaSetupNotice /> : null}

      <TechnicianJobList jobs={jobs} />
    </div>
  );
}
