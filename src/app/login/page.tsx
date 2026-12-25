import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Lock, QrCode, Search } from "lucide-react";
import { sanitizeReturnPath } from "@/lib/auth/redirects";
import { getAllowlistedLoginError } from "@/lib/auth/validation";
import { BrandMark } from "@/components/brand/brand-mark";
import { LoginForm } from "@/components/auth/login-form";

interface LoginPageProps {
  searchParams: Promise<{
    next?: string | string[];
    error?: string | string[];
  }>;
}

const WORKFLOW_STEPS = [
  "Citizen reports fault",
  "Manager reviews & assigns",
  "Technician repairs",
  "Manager verifies & closes",
] as const;

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const rawError = Array.isArray(params.error) ? params.error[0] : params.error;

  const safeNext = sanitizeReturnPath(rawNext);
  const allowlistedError = getAllowlistedLoginError(rawError);

  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[minmax(360px,42%)_1fr]">
      {/* Left civic identity column (desktop) */}
      <aside className="hidden flex-col justify-between bg-primary px-10 py-10 text-primary-foreground lg:flex xl:px-14 xl:py-12">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#49b6b5] focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
          >
            <BrandMark tone="light" className="h-9 w-9" />
            <div className="leading-tight">
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-white">
                Paani Alert
              </p>
              <p className="text-xs text-slate-300/80">
                Water Point Maintenance
              </p>
            </div>
          </Link>
        </div>

        <div className="max-w-sm border-l-2 border-[#49b6b5]/70 pl-6">
          <p className="font-serif text-[1.9rem] font-medium leading-[1.22] tracking-[-0.015em] text-[#f7f6f2]">
            Keeping public drinking-water points accountable from report to
            verified repair.
          </p>

          <ol
            aria-label="Maintenance workflow"
            className="mt-8 space-y-2.5 border-t border-white/15 pt-6"
          >
            {WORKFLOW_STEPS.map((step, index) => (
              <li
                key={step}
                className="flex items-center gap-3 text-[13px] text-slate-200/90"
              >
                <span className="font-mono text-[11px] text-[#7ec9c8]">
                  0{index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <p className="text-xs text-slate-400">
          Karachi · Public water infrastructure service
        </p>
      </aside>

      {/* Right sign-in workspace */}
      <div className="flex min-h-screen flex-col px-5 py-6 sm:px-8 lg:min-h-0 lg:px-14 lg:py-10">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-[4px] py-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to home</span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <BrandMark className="h-8 w-8" />
            <span className="text-sm font-semibold tracking-[-0.01em] text-foreground">
              Paani Alert
            </span>
          </Link>
        </header>

        {/* Main centered sign-in column */}
        <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10 lg:py-12">
          <div className="space-y-6">
            <div className="space-y-1.5">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-teal">
                Staff Portal
              </p>
              <h1 className="font-serif text-[2rem] font-medium leading-[1.15] tracking-[-0.015em] text-foreground">
                Staff Sign In
              </h1>
              <p className="text-sm text-muted-foreground">
                Sign in with your assigned manager or technician account.
              </p>
            </div>

            <div className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.05)]">
              <div className="h-[3px] w-full bg-teal" aria-hidden="true" />
              <div className="p-6 sm:p-7">
                <LoginForm nextPath={safeNext} initialError={allowlistedError} />
              </div>
              <div className="flex items-center gap-2 border-t border-border bg-secondary/45 px-6 py-3 text-xs text-muted-foreground sm:px-7">
                <Lock className="h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden="true" />
                <span>
                  Restricted to authorized staff. Accounts are provisioned
                  administratively.
                </span>
              </div>
            </div>

            {/* Public citizen reporting & tracking navigation */}
            <section
              aria-label="Citizen reporting options"
              className="border-t border-border pt-5"
            >
              <p className="text-xs font-medium text-muted-foreground">
                Citizen reporting — no account needed
              </p>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-[4px] text-sm font-medium text-teal transition-colors hover:text-[#0b5d5c] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Public Citizen Reporting</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>

                <Link
                  href="/track"
                  className="inline-flex items-center gap-1.5 rounded-[4px] text-sm text-foreground/80 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span>Track a complaint</span>
                </Link>
              </div>
            </section>
          </div>
        </main>

        {/* Quiet mobile footer */}
        <footer className="text-center text-xs text-muted-foreground lg:hidden">
          Karachi · Water Point Maintenance Service
        </footer>
      </div>
    </div>
  );
}
