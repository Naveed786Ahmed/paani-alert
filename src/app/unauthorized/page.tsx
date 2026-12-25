import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { requirePageProfile } from "@/lib/auth/guards";
import { getRoleHome } from "@/lib/auth/redirects";
import { BrandMark } from "@/components/brand/brand-mark";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function UnauthorizedPage() {
  const { profile } = await requirePageProfile();
  const homeHref = getRoleHome(profile.role);
  const roleLabel = profile.role === "manager" ? "Manager" : "Technician";

  return (
    <div className="civic-grid-light flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-sm animate-subtle-rise space-y-5 text-center">
        <BrandMark className="mx-auto h-10 w-10" />

        <div className="rounded-[10px] border border-border-strong bg-card p-7 shadow-sm">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#fbecec] text-destructive">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </span>

          <h1 className="font-serif text-[1.75rem] font-medium tracking-[-0.015em] text-foreground">
            Restricted Access
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Not available for <strong className="text-foreground">{roleLabel}</strong> accounts.
          </p>

          <div className="mt-6 flex flex-col gap-2">
            <Button asChild className="w-full">
              <Link href={homeHref}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Go to {roleLabel} Workspace
              </Link>
            </Button>
            <SignOutButton className="w-full justify-center" />
          </div>
        </div>
      </div>
    </div>
  );
}
