import Link from "next/link";
import {
  BarChart3,
  ClipboardList,
  LayoutGrid,
  MapPin,
  Users,
  Wrench,
} from "lucide-react";
import type { VerifiedProfile } from "@/lib/auth/types";
import { getRoleHome } from "@/lib/auth/redirects";
import { BrandMark } from "@/components/brand/brand-mark";
import { SignOutButton } from "./sign-out-button";
import { RoleNavLink } from "./role-nav-link";

interface RoleShellProps {
  profile: VerifiedProfile;
  children: React.ReactNode;
}

const MANAGER_NAV_ITEMS = [
  { href: "/manager", label: "Overview", icon: "overview", exact: true },
  { href: "/manager/water-points", label: "Water Points", icon: "water-points", exact: false },
  { href: "/manager/complaints", label: "Complaints", icon: "complaints", exact: false },
  { href: "/manager/technicians", label: "Technicians", icon: "technicians", exact: false },
  { href: "/manager/analytics", label: "Analytics", icon: "analytics", exact: false },
] as const;

const TECH_NAV_ITEMS = [
  { href: "/technician", label: "Home", icon: "home", exact: true },
  { href: "/technician/jobs", label: "My Jobs", icon: "jobs", exact: false },
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PA";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return `${first}${last}`.toUpperCase() || "PA";
}

export function RoleShell({ profile, children }: RoleShellProps) {
  const isManager = profile.role === "manager";
  const homeHref = getRoleHome(profile.role);
  const initials = getInitials(profile.fullName);

  if (isManager) {
    return (
      <div className="min-h-screen bg-background lg:grid lg:grid-cols-[240px_1fr]">
        {/* Deep-navy operations sidebar */}
        <aside className="hidden flex-col justify-between bg-primary text-primary-foreground lg:sticky lg:top-0 lg:flex lg:h-screen">
          <div>
            <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4">
              <Link
                href={homeHref}
                className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
              >
                <BrandMark tone="light" className="h-8 w-8" />
                <div className="leading-tight">
                  <p className="text-[14px] font-semibold tracking-[-0.015em] text-white">
                    Paani Alert
                  </p>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8fd4d3]">
                    Operations
                  </p>
                </div>
              </Link>
            </div>

            <nav aria-label="Manager navigation" className="space-y-1 p-3">
              {MANAGER_NAV_ITEMS.map((item) => (
                <RoleNavLink
                  key={item.href}
                  href={item.href}
                  label={item.label}
                  exact={item.exact}
                  variant="sidebar"
                >
                  {item.icon === "overview" && (
                    <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {item.icon === "water-points" && (
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {item.icon === "complaints" && (
                    <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {item.icon === "technicians" && (
                    <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {item.icon === "analytics" && (
                    <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </RoleNavLink>
              ))}
            </nav>
          </div>

          <div className="border-t border-white/10 p-3">
            <div className="mb-3 flex items-center gap-2.5 rounded-[6px] bg-white/5 px-2.5 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal/25 font-mono text-[11px] font-semibold text-[#8fd4d3]">
                {initials}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[13px] font-medium text-white">
                  {profile.fullName}
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-slate-400">
                  Manager
                </p>
              </div>
            </div>
            <SignOutButton tone="dark" className="w-full justify-center" />
          </div>
        </aside>

        {/* Main workspace column */}
        <div className="flex min-w-0 flex-col pb-16 lg:pb-0">
          {/* Mobile top header */}
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-primary px-4 text-white lg:hidden">
            <Link href={homeHref} className="flex items-center gap-2.5">
              <BrandMark tone="light" className="h-8 w-8" />
              <span className="text-sm font-semibold tracking-[-0.01em]">
                Paani Alert
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal/30 font-mono text-[10px] font-semibold text-[#8fd4d3]">
                {initials}
              </span>
              <SignOutButton tone="dark" />
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            {children}
          </main>

          {/* Mobile bottom nav for manager */}
          <nav
            aria-label="Manager mobile navigation"
            className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur lg:hidden"
          >
            <div className="grid grid-cols-5">
              {MANAGER_NAV_ITEMS.map((item) => (
                <RoleNavLink
                  key={item.href}
                  href={item.href}
                  label={item.label === "Water Points" ? "Sites" : item.label}
                  exact={item.exact}
                  variant="bottom"
                >
                  {item.icon === "overview" && (
                    <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  )}
                  {item.icon === "water-points" && (
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                  )}
                  {item.icon === "complaints" && (
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  )}
                  {item.icon === "technicians" && (
                    <Users className="h-4 w-4" aria-hidden="true" />
                  )}
                  {item.icon === "analytics" && (
                    <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  )}
                </RoleNavLink>
              ))}
            </div>
          </nav>
        </div>
      </div>
    );
  }

  // Technician: mobile-app-like field workspace
  return (
    <div className="flex min-h-screen flex-col bg-background pb-20 sm:pb-8">
      <header className="sticky top-0 z-20 bg-primary text-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href={homeHref}
              className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              <BrandMark tone="light" className="h-8 w-8" />
              <div className="leading-tight">
                <p className="text-sm font-semibold tracking-[-0.01em] text-white">
                  Paani Alert
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fd4d3]">
                  Field App
                </p>
              </div>
            </Link>

            <nav aria-label="Technician navigation" className="hidden items-center gap-1 sm:flex">
              {TECH_NAV_ITEMS.map((item) => (
                <RoleNavLink
                  key={item.href}
                  href={item.href}
                  label={item.label}
                  exact={item.exact}
                  variant="topbar"
                />
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-2 sm:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal/25 font-mono text-[10px] font-semibold text-[#8fd4d3]">
                {initials}
              </span>
              <span className="text-[13px] font-medium text-slate-100">
                {profile.fullName}
              </span>
            </span>
            <SignOutButton tone="dark" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
        {children}
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Field app navigation"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur sm:hidden"
      >
        <div className="grid grid-cols-2">
          {TECH_NAV_ITEMS.map((item) => (
            <RoleNavLink
              key={item.href}
              href={item.href}
              label={item.label}
              exact={item.exact}
              variant="bottom"
            >
              {item.icon === "home" ? (
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Wrench className="h-4 w-4" aria-hidden="true" />
              )}
            </RoleNavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
