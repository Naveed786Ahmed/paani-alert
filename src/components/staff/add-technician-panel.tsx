"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  inviteTechnicianAction,
  type StaffActionState,
} from "@/lib/actions/staff";

interface AddTechnicianPanelProps {
  adminConfigured: boolean;
}

const INITIAL_STATE: StaffActionState = {
  error: null,
  success: null,
};

export function AddTechnicianPanel({
  adminConfigured,
}: AddTechnicianPanelProps) {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [state, formAction, isPending] = useActionState(
    inviteTechnicianAction,
    INITIAL_STATE
  );
  const prevSuccessRef = useRef<string | null | undefined>(null);

  useEffect(() => {
    if (state.success && state.success !== prevSuccessRef.current) {
      prevSuccessRef.current = state.success;
      setFullName("");
      setEmail("");
    }
  }, [state.success]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-[#1e3148] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <UserPlus className="h-4 w-4" aria-hidden="true" />
        Add Technician
      </button>
    );
  }

  const nameError = state.fieldErrors?.fullName;
  const emailError = state.fieldErrors?.email;

  return (
    <section
      aria-labelledby="add-technician-heading"
      className="w-full rounded-[8px] border border-border bg-card shadow-[0_1px_2px_rgba(16,32,51,0.04)]"
    >
      <div className="flex items-start justify-between gap-4 border-b border-border bg-secondary/45 px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-teal-soft text-[#0b5d5c]">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="add-technician-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-foreground"
            >
              Invite New Technician
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Sends an account activation link. The invited staff member sets
              their own password after opening the email.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close invite technician form"
          className="rounded-[6px] p-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form action={formAction} noValidate className="space-y-4 p-5">
        {state.error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[6px] border border-[#f5c2c7] bg-[#fdf2f2] px-3.5 py-3 text-[13px] text-[#842029]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{state.error}</span>
          </div>
        )}

        {state.success && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[6px] border border-teal/30 bg-teal-soft/70 px-3.5 py-3 text-[13px] text-[#0b4b4a]"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-teal"
              aria-hidden="true"
            />
            <span>{state.success}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="technician-full-name"
              className="block text-[13px] font-medium text-foreground"
            >
              Full name <span className="text-[#a12633]">*</span>
            </label>
            <input
              id="technician-full-name"
              name="fullName"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={isPending || !adminConfigured}
              aria-invalid={Boolean(nameError)}
              aria-describedby={
                nameError ? "technician-full-name-error" : undefined
              }
              placeholder="e.g. Tariq Mahmood"
              className="h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20 disabled:cursor-not-allowed disabled:bg-secondary/60"
            />
            {nameError && (
              <p
                id="technician-full-name-error"
                className="text-xs text-[#a12633]"
              >
                {nameError}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="technician-email"
              className="block text-[13px] font-medium text-foreground"
            >
              Email address <span className="text-[#a12633]">*</span>
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="technician-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isPending || !adminConfigured}
                aria-invalid={Boolean(emailError)}
                aria-describedby={
                  emailError ? "technician-email-error" : undefined
                }
                placeholder="technician@example.org"
                className="h-10 w-full rounded-[6px] border border-border bg-white pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20 disabled:cursor-not-allowed disabled:bg-secondary/60"
              />
            </div>
            {emailError && (
              <p id="technician-email-error" className="text-xs text-[#a12633]">
                {emailError}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex items-center gap-2 rounded-[6px] border border-border bg-secondary/50 px-3 py-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
            <span>
              Assigned role:{" "}
              <strong className="font-semibold text-foreground">
                Technician
              </strong>{" "}
              (enforced server-side)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-[6px] border border-border bg-white px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending || !adminConfigured}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-[#1e3148] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Sending invite...
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Send Invitation
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
