"use client";

import { useFormStatus } from "react-dom";
import { Loader2, LogOut } from "lucide-react";
import { logoutAction } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function SubmitButton({
  variant,
  className,
}: {
  variant?: "outline" | "default" | "ghost";
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant={variant ?? "outline"}
      size="sm"
      disabled={pending}
      className={cn("h-9", className)}
    >
      {pending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{pending ? "Signing out..." : "Sign out"}</span>
    </Button>
  );
}

interface SignOutButtonProps {
  variant?: "outline" | "default" | "ghost";
  tone?: "light" | "dark";
  className?: string;
}

export function SignOutButton({
  variant = "outline",
  tone = "light",
  className,
}: SignOutButtonProps) {
  const toneClass =
    tone === "dark"
      ? "border-white/20 bg-transparent text-slate-100 hover:bg-white/10 hover:text-white focus-visible:ring-teal"
      : undefined;

  return (
    <form action={logoutAction} className={className}>
      <SubmitButton
        variant={tone === "dark" ? "ghost" : variant}
        className={cn(
          tone === "dark" ? "border border-white/15" : undefined,
          toneClass,
          className
        )}
      />
    </form>
  );
}
