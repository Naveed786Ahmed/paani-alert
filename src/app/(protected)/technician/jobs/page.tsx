import { requireTechnician } from "@/lib/auth/guards";
import { listComplaintsForTechnician } from "@/lib/queries/data";
import { SchemaSetupNotice } from "@/components/app/schema-setup-notice";
import { TechnicianJobList } from "@/components/maintenance/technician-job-list";

export default async function TechnicianJobsPage() {
  await requireTechnician();
  const { data: jobs, schemaMissing } = await listComplaintsForTechnician();

  return (
    <div className="animate-subtle-rise space-y-5">
      <header>
        <h1 className="font-serif text-[1.85rem] font-medium leading-tight tracking-[-0.02em] text-foreground">
          My Assigned Jobs
        </h1>
        <p className="text-sm text-muted-foreground">
          Update progress, upload repair photos, and submit work for
          verification
        </p>
      </header>

      {schemaMissing ? <SchemaSetupNotice /> : null}

      <TechnicianJobList jobs={jobs} />
    </div>
  );
}
