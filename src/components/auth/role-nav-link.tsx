"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface RoleNavLinkProps {
  href: string;
  label: string;
  exact?: boolean;
  variant: "sidebar" | "topbar" | "bottom";
  children?: React.ReactNode;
}

export function RoleNavLink({
  href,
  label,
  exact = false,
  variant,
  children,
}: RoleNavLinkProps) {
  const pathname = usePathname();
  const isActive = exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);

  if (variant === "sidebar") {
    return (
      <Link
        href={href}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-sm transition-colors duration-150",
          isActive
            ? "bg-white/12 font-medium text-white shadow-inner"
            : "text-slate-300/85 hover:bg-white/8 hover:text-white"
        )}
      >
        <span className={cn(isActive ? "text-[#49b6b5]" : "text-slate-400")}>
          {children}
        </span>
        <span className="truncate">{label}</span>
        {isActive ? (
          <span
            className="ml-auto h-1.5 w-1.5 rounded-full bg-[#49b6b5]"
            aria-hidden="true"
          />
        ) : null}
      </Link>
    );
  }

  if (variant === "topbar") {
    return (
      <Link
        href={href}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "rounded-[5px] px-3 py-1.5 text-xs font-medium transition-colors",
          isActive
            ? "bg-white/14 text-white"
            : "text-slate-300 hover:bg-white/8 hover:text-white"
        )}
      >
        {label}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex h-15 flex-col items-center justify-center gap-1 transition-colors",
        isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
      )}
    >
      <span
        className={cn(
          "flex h-6 w-11 items-center justify-center rounded-full transition-colors",
          isActive ? "bg-teal-soft text-[#0b5d5c]" : ""
        )}
      >
        {children}
      </span>
      <span className="text-[10px] font-medium leading-none">{label}</span>
    </Link>
  );
}
