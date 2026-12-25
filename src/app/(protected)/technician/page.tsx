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
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-[1.85rem] font-medium leading-tight tracking-[-0.02em] text-foreground">
            Hi, {firstName}
          </h1>
          <p className="text-sm text-muted-foreground">Assigned maintenance</p>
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
