import Link from "next/link";
import { AlertCircle, ArrowLeft, Info, MapPin } from "lucide-react";
import { getPublicWaterPointByIdentifier } from "@/lib/queries/data";
import type { WaterPointStatus } from "@/lib/domain/constants";
import { BrandMark } from "@/components/brand/brand-mark";
import { WaterPointStatusBadge } from "@/components/app/status-pill";
import { PublicReportForm } from "@/components/citizen/public-report-form";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

function safeDecodeParam(value: string): string {
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return value.trim();
  }
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ waterPointId: string }>;
}) {
  const { waterPointId } = await params;
  const identifier = safeDecodeParam(waterPointId);
  const { data: waterPoint, schemaMissing } =
    await getPublicWaterPointByIdentifier(identifier);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 bg-primary text-white">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark tone="light" className="h-8 w-8" />
            <span className="text-sm font-semibold">Paani Alert</span>
          </Link>
          <Link
            href="/track"
            className="rounded-[4px] border border-white/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/10"
          >
            Track Complaint
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-6 sm:py-8">
        {!waterPoint ? (
          <div className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.04)]">
            <div className="h-[3px] w-full bg-destructive" aria-hidden="true" />
            <div className="p-8 text-center">
              <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#faf2f2] text-destructive">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="font-serif text-2xl font-medium text-foreground">
                {schemaMissing
                  ? "Reporting unavailable right now"
                  : "Water point not found"}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {schemaMissing
                  ? "Please try again shortly."
                  : "This link or QR code does not match a registered water point."}
              </p>
              <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                <Button asChild variant="outline">
                  <Link href="/">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back to Home
                  </Link>
                </Button>
                <Button asChild variant="teal">
                  <Link href="/track">Track a Complaint</Link>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-teal">
                Report a Maintenance Issue
              </p>
              <h1 className="font-serif text-[1.75rem] font-medium leading-tight tracking-[-0.015em] text-foreground">
                You are reporting for this water point
              </h1>
            </div>

            <section
              aria-label="Selected water point"
              className="rounded-[6px] border border-border-strong/90 bg-card p-4 shadow-[0_1px_3px_rgba(14,34,51,0.04)] sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] bg-teal-soft text-[#0b5d5c]">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-mono text-[11px] font-semibold text-primary">
                      {waterPoint.code}
                    </p>
                    <h2 className="text-base font-semibold leading-snug text-foreground">
                      {waterPoint.name}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {waterPoint.address} · {waterPoint.area}
                    </p>
                    {waterPoint.description ? (
                      <p className="pt-1 text-xs leading-relaxed text-muted-foreground">
                        {waterPoint.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                <WaterPointStatusBadge
                  status={waterPoint.status as WaterPointStatus}
                />
              </div>

              {waterPoint.status === "under_maintenance" ||
              waterPoint.status === "non_operational" ? (
                <div className="mt-3 flex items-start gap-2 rounded-[4px] border border-[#e7d4a8] bg-[#faf3e3] px-3 py-2 text-xs text-[#6f4700]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    This site is currently marked{" "}
                    <strong>
                      {waterPoint.status === "under_maintenance"
                        ? "Under Maintenance"
                        : "Non-Operational"}
                    </strong>
                    . You can still submit a report below.
                  </span>
                </div>
              ) : null}
            </section>

            <PublicReportForm
              waterPointIdentifier={waterPoint.code}
              waterPointName={waterPoint.name}
            />
          </div>
        )}
      </main>
    </div>
  );
}
