import Link from "next/link";
import { Users, Wrench } from "lucide-react";
import { requireManager } from "@/lib/auth/guards";
import {
  listComplaintsForManager,
  listTechnicians,
} from "@/lib/queries/data";
import { EmptyState } from "@/components/app/empty-state";
import { formatDateTime } from "@/lib/domain/format";
import { StatusPill } from "@/components/app/status-pill";

export default async function ManagerTechniciansPage() {
  await requireManager();
  const [technicians, { data: complaints }] = await Promise.all([
    listTechnicians(),
    listComplaintsForManager(),
  ]);

  return (
    <div className="animate-subtle-rise space-y-5">
      <header>
        <h1 className="font-serif text-[1.9rem] font-medium leading-tight tracking-[-0.02em] text-foreground">
          Technicians
        </h1>
        <p className="text-sm text-muted-foreground">
          Current job workload across provisioned technician accounts
        </p>
      </header>

      {technicians.length === 0 ? (
        <div className="rounded-[8px] border border-border bg-card">
          <EmptyState
            icon={Users}
            title="No technician profiles yet"
            description="Provision technician accounts in the Supabase Dashboard and add their public.profiles row with role 'technician'."
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {technicians.map((tech) => {
            const techJobs = complaints.filter(
              (c) => c.assigned_technician_id === tech.id
            );
            const active = techJobs.filter((c) =>
              ["assigned", "in_progress", "reopened"].includes(c.status)
            );
            const awaitingVerify = techJobs.filter(
              (c) => c.status === "resolved"
            );
            const closed = techJobs.filter(
              (c) => c.status === "verified_closed"
            );

            return (
              <div
                key={tech.id}
                className="overflow-hidden rounded-[8px] border border-border bg-card"
              >
                <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/45 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-soft font-mono text-xs font-semibold text-[#0b5d5c]">
                      {tech.full_name
                        .split(/\s+/)
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </span>
                    <div>
                      <p className="font-semibold text-foreground">
                        {tech.full_name}
                      </p>
                      <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                        Since {formatDateTime(tech.created_at)}
                      </p>
                    </div>
                  </div>
                  <Wrench className="h-4 w-4 text-teal" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-3 divide-x divide-border border-b border-border text-center">
                  <div className="p-3.5">
                    <p className="font-mono text-xl font-semibold tabular-nums text-primary">
                      {active.length}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Active</p>
                  </div>
                  <div className="p-3.5">
                    <p className="font-mono text-xl font-semibold tabular-nums text-[#0b5d5c]">
                      {awaitingVerify.length}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Resolved
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="font-mono text-xl font-semibold tabular-nums text-foreground">
                      {closed.length}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Verified</p>
                  </div>
                </div>

                {active.length === 0 ? (
                  <p className="px-5 py-4 text-xs text-muted-foreground">
                    No active jobs currently assigned.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {active.slice(0, 4).map((job) => (
                      <li key={job.id}>
                        <Link
                          href={`/manager/complaints/${job.id}`}
                          className="flex items-center justify-between gap-2 px-5 py-3 text-xs transition-colors hover:bg-background/70"
                        >
                          <span className="font-mono font-semibold text-primary">
                            {job.reference_code}
                          </span>
                          <StatusPill status={job.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
