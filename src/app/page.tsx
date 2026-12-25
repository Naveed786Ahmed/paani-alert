import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Droplet,
  Filter,
  FlaskConical,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
  Zap,
  Camera,
} from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Button } from "@/components/ui/button";

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Scan the QR code",
    description: "Scan the QR label posted at any registered water point.",
    icon: QrCode,
  },
  {
    number: "02",
    title: "Report the issue",
    description:
      "Select the problem, add a short description, and attach an optional photo.",
    icon: Camera,
  },
  {
    number: "03",
    title: "Track your complaint",
    description:
      "Follow updates anytime using your reference number and tracking code.",
    icon: Search,
  },
] as const;

const COMMON_ISSUES = [
  {
    title: "Water supply unavailable or low output",
    description: "No water flow, dry taps, or noticeably weak pressure.",
    icon: Droplet,
    accent: "text-[#1d6fa5] bg-[#e8f2f8] border-[#c8deee]",
  },
  {
    title: "Leaking or damaged taps",
    description: "Dripping outlets, loose valves, or broken tap handles.",
    icon: Wrench,
    accent: "text-[#0b5d5c] bg-teal-soft border-[#b8d9d8]",
  },
  {
    title: "Pump or electrical problems",
    description: "Non-working pumps, tripping switches, or power faults.",
    icon: Zap,
    accent: "text-[#8a5800] bg-[#faf3e3] border-[#e7d4a8]",
  },
  {
    title: "Filtration system issues",
    description: "Visible filter housing damage, leaks, or blocked units.",
    icon: Filter,
    accent: "text-[#1d6fa5] bg-[#e8f2f8] border-[#c8deee]",
  },
  {
    title: "Water quality concerns",
    description: "Cloudy appearance, unusual odor, or taste concerns.",
    icon: FlaskConical,
    accent: "text-[#0b5d5c] bg-teal-soft border-[#b8d9d8]",
  },
  {
    title: "Cleanliness and sanitation",
    description: "Drainage blockage, standing water, or unclean surroundings.",
    icon: Sparkles,
    accent: "text-primary bg-primary/8 border-primary/15",
  },
] as const;

const WHY_POINTS = [
  {
    title: "Easy public reporting",
    description:
      "Built for mobile phones—report a fault directly from the site QR code without registering.",
    icon: QrCode,
  },
  {
    title: "Transparent complaint tracking",
    description:
      "Every report gets a unique reference and private tracking code to check real progress.",
    icon: Search,
  },
  {
    title: "Organized maintenance coordination",
    description:
      "Managers review incoming faults, prioritize work, and assign responsible technicians.",
    icon: Users,
  },
  {
    title: "Better accountability",
    description:
      "Repairs are verified before closure, with an append-only history of key updates.",
    icon: ShieldCheck,
  },
] as const;

const ROLES = [
  {
    label: "Public",
    title: "Citizens",
    description:
      "Scan a water point QR code to report a fault and track updates privately—no account needed.",
    ctaLabel: "Track a Complaint",
    href: "/track",
    ctaVariant: "outline" as const,
    icon: QrCode,
  },
  {
    label: "Staff",
    title: "Managers",
    description:
      "Register water points, generate QR labels, review complaints, assign technicians, and verify repairs.",
    ctaLabel: "Staff Sign In",
    href: "/login",
    ctaVariant: "outline" as const,
    icon: ClipboardCheck,
  },
  {
    label: "Staff",
    title: "Technicians",
    description:
      "Access assigned maintenance jobs, record inspection notes, upload repair evidence, and mark work resolved.",
    ctaLabel: "Staff Sign In",
    href: "/login",
    ctaVariant: "outline" as const,
    icon: Wrench,
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark />
            <div className="leading-tight">
              <p className="whitespace-nowrap text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                Paani Alert
              </p>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                Community Water Maintenance
              </p>
            </div>
          </Link>

          <nav
            aria-label="Homepage sections"
            className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
          >
            <a
              href="#how-it-works"
              className="transition-colors hover:text-foreground"
            >
              How It Works
            </a>
            <a href="#issues" className="transition-colors hover:text-foreground">
              Issues
            </a>
            <a href="#why" className="transition-colors hover:text-foreground">
              Why Paani Alert
            </a>
            <a href="#roles" className="transition-colors hover:text-foreground">
              Roles
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/track">
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Track Report</span>
                <span className="sm:hidden">Track</span>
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
        {/* Hero Section */}
        <section className="border-b border-border bg-background">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:py-16">
            <div className="animate-subtle-rise space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#b8d9d8] bg-teal-soft px-3 py-1 text-xs font-medium text-[#0b5d5c]">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-teal"
                  aria-hidden="true"
                />
                Community Water Point Maintenance
              </div>

              <h1 className="font-serif text-[2.35rem] font-medium leading-[1.1] tracking-[-0.02em] text-foreground sm:text-[3.1rem] lg:text-[3.35rem]">
                Report Water Point Issues. Help Keep Communities Connected.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-[17px]">
                Paani Alert is a public complaint reporting and maintenance
                system for community drinking-water points—connecting citizens,
                managers, and technicians through one accountable repair
                workflow.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Button asChild variant="teal" size="lg" className="w-full sm:w-auto">
                  <a href="#how-it-works">
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    Report an Issue
                  </a>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  <Link href="/track">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    Track Your Complaint
                  </Link>
                </Button>
              </div>

              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-teal"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-medium text-foreground">
                    No account needed.
                  </strong>{" "}
                  Citizens simply scan the QR code at the water point to report
                  an issue.
                </span>
              </p>
            </div>

            <div className="animate-subtle-rise">
              <div className="overflow-hidden rounded-[10px] border border-border/80 bg-[#f6f5f0]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/hero-water-point.jpg"
                  alt="Citizen scanning a QR code plaque on a community drinking-water point to report a leaking tap"
                  width={1200}
                  height={900}
                  className="aspect-[4/3] w-full object-cover mix-blend-multiply"
                />
              </div>
              <p className="mt-2.5 text-center text-xs text-muted-foreground">
                Scan the water point QR code to open its dedicated reporting
                page.
              </p>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-b border-border bg-card"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium uppercase tracking-[0.1em] text-teal">
                How It Works
              </p>
              <h2 className="font-serif text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-[2.15rem]">
                Three simple steps to report and follow a repair.
              </h2>
            </div>

            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map(({ number, title, description, icon: Icon }) => (
                <li
                  key={number}
                  className="group relative rounded-[8px] border border-border bg-background p-6 transition-colors duration-150 hover:border-border-strong"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-[#b8d9d8] bg-teal-soft text-[#0b5d5c] transition-transform duration-150 group-hover:scale-105">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-medium text-muted-foreground">
                      Step {number}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-foreground">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </li>
              ))}
            </ol>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-border bg-secondary/45 px-5 py-3.5 text-sm">
              <p className="text-foreground/90">
                Already have a reference number and tracking code?
              </p>
              <Link
                href="/track"
                className="inline-flex items-center gap-1.5 font-medium text-teal transition-colors hover:text-[#0b5d5c] hover:underline"
              >
                Track Your Complaint
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Common Issues We Handle */}
        <section
          id="issues"
          className="scroll-mt-16 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-medium uppercase tracking-[0.1em] text-teal">
                  Common Issues We Handle
                </p>
                <h2 className="font-serif text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-[2.15rem]">
                  Report everyday maintenance problems clearly.
                </h2>
              </div>
              <p className="max-w-sm text-sm text-muted-foreground">
                Each water point reporting form includes clear categories plus an
                &ldquo;Other / unknown&rdquo; option.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {COMMON_ISSUES.map(({ title, description, icon: Icon, accent }) => (
                <article
                  key={title}
                  className="group rounded-[8px] border border-border bg-card p-5 transition-colors duration-150 hover:border-border-strong"
                >
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-[6px] border transition-transform duration-150 group-hover:scale-105 ${accent}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-[15px] font-semibold leading-snug text-foreground">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Why Paani Alert */}
        <section
          id="why"
          className="scroll-mt-16 border-b border-border bg-card"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-14 lg:py-18">
            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-[0.1em] text-teal">
                Why Paani Alert
              </p>
              <h2 className="font-serif text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-[2.15rem]">
                Built for dependable follow-through, not just reporting.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Reporting alone does not guarantee a tap gets fixed. Paani Alert
                keeps every step visible—from citizen submission to verified
                repair closure.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {WHY_POINTS.map(({ title, description, icon: Icon }) => (
                <div
                  key={title}
                  className="rounded-[8px] border border-border bg-background p-5"
                >
                  <Icon
                    className="h-5 w-5 text-teal"
                    aria-hidden="true"
                  />
                  <h3 className="mt-3 text-[15px] font-semibold text-foreground">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Role-Based Access */}
        <section
          id="roles"
          className="scroll-mt-16 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium uppercase tracking-[0.1em] text-teal">
                Role-Based Access
              </p>
              <h2 className="font-serif text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-[2.15rem]">
                Clear responsibilities for every participant.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {ROLES.map(
                ({ label, title, description, ctaLabel, href, ctaVariant, icon: Icon }) => (
                  <article
                    key={title}
                    className="flex flex-col justify-between rounded-[8px] border border-border bg-card p-6 transition-colors duration-150 hover:border-border-strong"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-10 w-10 items-center justify-center rounded-[6px] bg-primary/8 text-primary">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="rounded-[3px] border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {label}
                        </span>
                      </div>
                      <h3 className="mt-5 text-lg font-semibold text-foreground">
                        {title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {description}
                      </p>
                    </div>

                    <div className="mt-6 pt-2">
                      <Button
                        asChild
                        variant={ctaVariant}
                        size="sm"
                        className="w-full"
                      >
                        <Link href={href}>
                          {ctaLabel}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </article>
                )
              )}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center lg:py-16">
            <div className="max-w-xl space-y-2">
              <h2 className="font-serif text-3xl font-medium tracking-[-0.015em] text-white sm:text-[2.15rem]">
                Notice a problem at a community water point?
              </h2>
              <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                Follow the QR reporting steps to submit a fault without creating
                an account, or check the progress of an existing report.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button asChild variant="teal" size="lg" className="w-full sm:w-auto">
                <a href="#how-it-works">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  Report an Issue
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white sm:w-auto"
              >
                <Link href="/track">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Track Your Complaint
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-navy-deep text-slate-300">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-6 text-xs sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <BrandMark tone="light" className="h-7 w-7" />
            <span className="font-medium text-white">Paani Alert</span>
            <span className="hidden text-slate-500 sm:inline">·</span>
            <span className="hidden text-slate-400 sm:inline">
              Community Water Point Maintenance System
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-slate-400">
            <a href="#how-it-works" className="hover:text-white">
              How It Works
            </a>
            <a href="#issues" className="hover:text-white">
              Common Issues
            </a>
            <Link href="/track" className="hover:text-white">
              Track Complaint
            </Link>
            <Link href="/login" className="hover:text-white">
              Staff Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
