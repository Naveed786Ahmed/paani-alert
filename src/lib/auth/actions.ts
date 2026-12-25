"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeReturnPath } from "./redirects";
import { isAppRole } from "./types";
import { AUTH_ERROR_MESSAGES, loginSchema } from "./validation";

export interface LoginActionState {
  error: string | null;
  fieldErrors?: {
    email?: string;
    password?: string;
  };
}

function isServiceAuthError(error: { status?: number; name?: string }): boolean {
  if (error.name === "AuthRetryableFetchError") {
    return true;
  }
  return typeof error.status === "number" && (error.status === 0 || error.status >= 500);
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const rawEmail = formData.get("email");
  const rawPassword = formData.get("password");
  const rawNext = formData.get("next");

  const parsed = loginSchema.safeParse({
    email: typeof rawEmail === "string" ? rawEmail : "",
    password: typeof rawPassword === "string" ? rawPassword : "",
    next: typeof rawNext === "string" ? rawNext : undefined,
  });

  if (!parsed.success) {
    const fieldErrors: NonNullable<LoginActionState["fieldErrors"]> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "email" && !fieldErrors.email) {
        fieldErrors.email = issue.message;
      }
      if (field === "password" && !fieldErrors.password) {
        fieldErrors.password = issue.message;
      }
    }
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors,
    };
  }

  let destination: string;

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error || !data.user) {
      if (error && isServiceAuthError(error)) {
        return { error: AUTH_ERROR_MESSAGES.service_error };
      }
      // Generic message prevents account enumeration (AC-11, NT-12).
      return { error: AUTH_ERROR_MESSAGES.invalid_credentials };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profileError) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      return { error: AUTH_ERROR_MESSAGES.service_error };
    }

    if (!profile || !isAppRole(profile.role)) {
      // Immediately revoke session and clear auth cookies (AC-09, NT-11).
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      return { error: AUTH_ERROR_MESSAGES.account_not_configured };
    }

    destination = sanitizeReturnPath(parsed.data.next, profile.role);
  } catch {
    return { error: AUTH_ERROR_MESSAGES.service_error };
  }

  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Still redirect to /login so client exits protected views cleanly.
  }
  redirect("/login");
}
