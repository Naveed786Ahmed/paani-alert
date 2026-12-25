import Link from "next/link";
import { ArrowRight, QrCode, Search, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Button } from "@/components/ui/button";
import { LifecycleStepper } from "@/components/app/lifecycle-stepper";
import { RolePreviewPanel } from "@/components/app/role-preview-panel";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark />
            <div className="leading-tight">
              <p className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                Paani Alert
              </p>
              <p className="hidden font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground sm:block">
                Karachi
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/track">
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                Track Report
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/login">
                Staff Sign In
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="civic-grid-light border-b border-border">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:py-16">
            <div className="animate-subtle-rise space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#b8d9d8] bg-teal-soft px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#0b5d5c]">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-teal"
                  aria-hidden="true"
                />
                Water Point Maintenance
              </div>

              <h1 className="font-serif text-[2.75rem] font-medium leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[3.7rem]">
                Water maintenance, verified.
              </h1>

              <p className="max-w-md text-base leading-relaxed text-muted-foreground">
                Report faults by QR, dispatch technicians, and verify every
                repair before closure.
              </p>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link href="/login">
                    Open Operations Portal
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                  <Link href="/track">
                    <QrCode className="h-4 w-4 text-teal" aria-hidden="true" />
                    Track a Complaint
                  </Link>
                </Button>
              </div>

              <div className="flex items-center gap-5 pt-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
                  Verified closure
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  Full audit trail
                </span>
              </div>
            </div>

            <div className="animate-subtle-rise">
              <RolePreviewPanel />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-12">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Maintenance Lifecycle
            </h2>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
              6 Stages
            </span>
          </div>
          <LifecycleStepper />
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 text-xs text-muted-foreground sm:px-6">
          <div className="flex items-center gap-2">
            <BrandMark className="h-6 w-6" />
            <span className="font-medium text-foreground">Paani Alert</span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em]">
            Karachi · Public Water Points
          </span>
        </div>
      </footer>
    </div>
  );
}
