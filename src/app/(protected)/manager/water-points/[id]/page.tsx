import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardList, MapPin } from "lucide-react";
import { requireManager } from "@/lib/auth/guards";
import {
  getWaterPointById,
  listComplaintsByWaterPoint,
} from "@/lib/queries/data";
import { updateWaterPointAction } from "@/lib/actions/water-points";
import {
  buildPublicReportUrl,
  generateQrDataUrl,
  getAppBaseUrl,
} from "@/lib/qr";
import { COMPLAINT_CATEGORY_LABELS } from "@/lib/domain/constants";
import { formatComplaintAge, formatDateTime } from "@/lib/domain/format";
import { WaterPointForm } from "@/components/water-points/water-point-form";
import { QuickStatusControl } from "@/components/water-points/quick-status-control";
import { QrCodeCard } from "@/components/water-points/qr-code-card";
import {
  PriorityBadge,
  StatusPill,
  WaterPointStatusBadge,
} from "@/components/app/status-pill";
import { EmptyState } from "@/components/app/empty-state";

export default async function WaterPointDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireManager();
  const { id } = await params;

  const [{ data: wp }, { data: linkedComplaints }] = await Promise.all([
    getWaterPointById(id),
    listComplaintsByWaterPoint(id),
  ]);

  if (!wp) {
    notFound();
  }

  const baseUrl = await getAppBaseUrl();
  const reportUrl = buildPublicReportUrl(baseUrl, wp.code);
  const qrDataUrl = await generateQrDataUrl(reportUrl);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 border-b border-border pb-5 sm:flex-row sm:items-end print:hidden">
        <div className="space-y-2">
          <Link
            href="/manager/water-points"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All Water Points
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-[4px] bg-primary px-2 py-0.5 font-mono text-xs font-semibold text-primary-foreground">
              {wp.code}
            </span>
            <WaterPointStatusBadge status={wp.status} />
          </div>

          <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.015em] text-foreground">
            {wp.name}
          </h1>

          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              {wp.address} · {wp.area}
            </span>
            {wp.latitude !== null && wp.longitude !== null ? (
              <span className="font-mono text-xs text-muted-foreground">
                ({wp.latitude.toFixed(5)}, {wp.longitude.toFixed(5)})
              </span>
            ) : null}
          </p>
        </div>

        <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
          Updated {formatDateTime(wp.updated_at)}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="space-y-6 print:hidden">
          <QuickStatusControl waterPointId={wp.id} currentStatus={wp.status} />

          {/* Edit Details Form */}
          <section className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.04)]">
            <div className="border-b border-border bg-secondary/40 px-6 py-3.5">
              <h2 className="text-sm font-semibold text-foreground">
                Edit Site Details
              </h2>
            </div>
            <div className="p-6">
              <WaterPointForm
                action={updateWaterPointAction}
                initial={wp}
                submitLabel="Save Changes"
              />
            </div>
          </section>

          {/* Associated Complaint & Maintenance History */}
          <section className="overflow-hidden rounded-[6px] border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-foreground">
                Complaint &amp; Maintenance History
              </h2>
              <span className="rounded-full bg-card px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground ring-1 ring-border">
                {linkedComplaints.length}
              </span>
            </div>

            {linkedComplaints.length === 0 ? (
              <EmptyState
                compact
                icon={ClipboardList}
                title="No maintenance history yet"
                description="Complaints and repairs linked to this water point will appear here once submitted."
              />
            ) : (
              <ul className="divide-y divide-border">
                {linkedComplaints.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/manager/complaints/${c.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-background/70"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-semibold text-primary">
                          {c.reference_code}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {COMPLAINT_CATEGORY_LABELS[c.category]} ·{" "}
                          {formatComplaintAge(c.created_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <PriorityBadge priority={c.priority} />
                        <StatusPill status={c.status} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Printable QR Label */}
        <div className="lg:sticky lg:top-6">
          <QrCodeCard
            waterPointId={wp.id}
            code={wp.code}
            name={wp.name}
            area={wp.area}
            qrDataUrl={qrDataUrl}
            reportUrl={reportUrl}
          />
        </div>
      </div>
    </div>
  );
}
