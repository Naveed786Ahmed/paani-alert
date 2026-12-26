import { requireManager } from "@/lib/auth/guards";
import {
  listComplaintsForManager,
  listProfileNamesMap,
} from "@/lib/queries/data";
import {
  COMPLAINT_STATUSES,
  type ComplaintStatus,
} from "@/lib/domain/constants";
import { ComplaintsTable } from "@/components/maintenance/complaints-table";
import { SchemaSetupNotice } from "@/components/app/schema-setup-notice";

export default async function ManagerComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireManager();
  const [{ status }, { data: complaints, schemaMissing }, profileNames] =
    await Promise.all([
      searchParams,
      listComplaintsForManager(),
      listProfileNamesMap(),
    ]);

  const initialStatus =
    status && COMPLAINT_STATUSES.includes(status as ComplaintStatus)
      ? status
      : "all";

  return (
    <div className="animate-subtle-rise space-y-5">
      <header>
        <h1 className="font-serif text-[1.9rem] font-medium leading-tight tracking-[-0.02em] text-foreground">
          Complaints &amp; Verification
        </h1>
        <p className="text-sm text-muted-foreground">
          Triage citizen reports, flag duplicates, dispatch technicians, and
          verify completed repairs
        </p>
      </header>

      {schemaMissing ? <SchemaSetupNotice /> : null}

      <ComplaintsTable
        complaints={complaints}
        technicianNames={profileNames}
        initialStatus={initialStatus}
      />
    </div>
  );
}
