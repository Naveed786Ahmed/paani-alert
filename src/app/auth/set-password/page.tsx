import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand/brand-mark";
import { SetPasswordForm } from "@/components/auth/set-password-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function SetPasswordPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    redirect("/login?error=session_expired");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-[400px] space-y-6">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <BrandMark />
          <span className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Paani Alert
          </span>
        </Link>

        <div className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.05)]">
          <div className="h-[3px] w-full bg-teal" aria-hidden="true" />
          <div className="space-y-5 p-6 sm:p-7">
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-teal">
                Account Activation
              </p>
              <h1 className="font-serif text-[1.75rem] font-medium leading-tight text-foreground">
                Set your password
              </h1>
              <p className="text-sm text-muted-foreground">
                Create a password for{" "}
                <strong className="font-medium text-foreground">
                  {data.user.email}
                </strong>{" "}
                to finish activating your staff account.
              </p>
            </div>

            <SetPasswordForm />
          </div>
        </div>
      </div>
    </div>
  );
}
