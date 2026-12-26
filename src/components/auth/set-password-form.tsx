"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import {
  setInvitedPasswordAction,
  type StaffActionState,
} from "@/lib/actions/staff";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL: StaffActionState = { error: null };

export function SetPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    setInvitedPasswordAction,
    INITIAL
  );
  const [showPassword, setShowPassword] = useState(false);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state.error ? (
        <Alert
          variant="destructive"
          className="flex items-start gap-2.5 rounded-[4px] border-[#e4bcbc] bg-[#faf2f2] px-3.5 py-3 text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <AlertDescription className="text-[13px] leading-snug">
            {state.error}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="password">New password</Label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            disabled={isPending}
            aria-invalid={Boolean(fe.password)}
            className="pr-11"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={isPending}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[4px] text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {fe.password ? (
          <p role="alert" className="text-xs font-medium text-destructive">
            {fe.password}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Minimum 8 characters.</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={8}
          disabled={isPending}
          aria-invalid={Boolean(fe.confirmPassword)}
        />
        {fe.confirmPassword ? (
          <p role="alert" className="text-xs font-medium text-destructive">
            {fe.confirmPassword}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        variant="teal"
        size="lg"
        className="w-full"
        disabled={isPending}
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Activating account…
          </>
        ) : (
          "Activate Account & Continue"
        )}
      </Button>
    </form>
  );
}
