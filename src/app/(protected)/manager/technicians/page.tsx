import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Mail,
  Users,
  Wrench,
} from "lucide-react";
import { requireManager } from "@/lib/auth/guards";
import { listComplaintsForManager } from "@/lib/queries/data";
import {
  listStaffDirectory,
  type TechnicianActivationStatus,
} from "@/lib/queries/staff";
import { EmptyState } from "@/components/app/empty-state";
import { formatDateTime } from "@/lib/domain/format";
import { StatusPill } from "@/components/app/status-pill";
import { AddTechnicianPanel } from "@/components/staff/add-technician-panel";

function ActivationBadge({ status }: { status: TechnicianActivationStatus }) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-teal/25 bg-teal-soft px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[#0b5d5c]">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Active
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-amber-800">
        <Clock className="h-3 w-3" aria-hidden="true" />
        Pending Invite
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
      <HelpCircle className="h-3 w-3" aria-hidden="true" />
      Status Unavailable
    </span>
  );
}

export default async function ManagerTechniciansPage() {
  await requireManager();
  const [directory, { data: complaints }] = await Promise.all([
    listStaffDirectory(),
    listComplaintsForManager(),
  ]);

  const { technicians, adminConfigured, error: directoryError } = directory;

  return (
    <div className="animate-subtle-rise space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-teal">
            Staff Management
          </p>
          <h1 className="mt-1 font-serif text-[1.9rem] font-medium leading-tight tracking-[-0.02em] text-foreground">
            Technicians
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Invite field technicians, view activation status, and track assigned
            workload.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <AddTechnicianPanel adminConfigured={adminConfigured} />
        </div>
      </header>

      {!adminConfigured && (
        <div
          role="note"
          className="rounded-[8px] border border-amber-300/80 bg-amber-50/80 p-4 text-[13px] text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <p className="font-semibold">
                Supabase invitation service is not configured yet
              </p>
              <p className="text-amber-900/90">
                Existing technician profiles are shown below, but sending email
                invitations and viewing email/activation status require server
                configuration:
              </p>
              <ul className="list-disc space-y-1 pl-5 text-xs text-amber-900">
                <li>
                  Add the server-only Supabase admin key listed in{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    .env.example
                  </code>{" "}
                  (never prefixed with{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    NEXT_PUBLIC_
                  </code>
                  ) and optionally{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    NEXT_PUBLIC_APP_URL
                  </code>{" "}
                  to{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    .env.local
                  </code>
                  .
                </li>
                <li>
                  In Supabase Dashboard &rarr; Authentication &rarr; URL
                  Configuration, allow{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    /auth/confirm
                  </code>{" "}
                  as a Redirect URL.
                </li>
                <li>
                  Update the Supabase <strong>Invite user</strong> email
                  template link to{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    {"{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/set-password"}
                  </code>
                  .
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {directoryError && (
        <div
          role="alert"
          className="rounded-[8px] border border-[#f5c2c7] bg-[#fdf2f2] px-4 py-3 text-sm text-[#842029]"
        >
          {directoryError}
        </div>
      )}

      {technicians.length === 0 ? (
        <div className="rounded-[8px] border border-border bg-card">
          <EmptyState
            icon={Users}
            title="No technician profiles yet"
            description="Use Add Technician above to send an activation invite, or provision a technician account with a public.profiles row set to role 'technician'."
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

            const initials = tech.fullName
              .split(/\s+/)
              .filter(Boolean)
              .map((p) => p[0] ?? "")
              .slice(0, 2)
              .join("")
              .toUpperCase();

            return (
              <article
                key={tech.id}
                className="overflow-hidden rounded-[8px] border border-border bg-card"
              >
                <div className="flex items-start justify-between gap-3 border-b border-border bg-secondary/45 px-5 py-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-soft font-mono text-xs font-semibold text-[#0b5d5c]">
                      {initials || "TX"}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-foreground">
                          {tech.fullName}
                        </p>
                        <ActivationBadge status={tech.activationStatus} />
                      </div>
                      {tech.email && (
                        <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                          <Mail
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{tech.email}</span>
                        </p>
                      )}
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                        Added {formatDateTime(tech.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Wrench
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal"
                    aria-hidden="true"
                  />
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
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
