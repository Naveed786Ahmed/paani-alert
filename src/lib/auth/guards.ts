import "server-only";

import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isAppRole,
  type AppRole,
  type AuthContext,
  type AuthFailureCode,
} from "./types";
import { AUTH_ERROR_MESSAGES } from "./validation";

export type AuthContextResult =
  | { ok: true; context: AuthContext }
  | { ok: false; code: Exclude<AuthFailureCode, "FORBIDDEN">; message: string };

export type RoleGuardResult =
  | { ok: true; context: AuthContext }
  | { ok: false; code: AuthFailureCode; message: string };

export type ApiRoleGuardResult =
  | { ok: true; context: AuthContext }
  | { ok: false; response: NextResponse };

function isTransientAuthError(error: { status?: number; name?: string }): boolean {
  if (error.name === "AuthRetryableFetchError") {
    return true;
  }
  return typeof error.status === "number" && (error.status === 0 || error.status >= 500);
}

export async function getVerifiedAuthContext(options?: {
  cleanupOnInvalidProfile?: boolean;
}): Promise<AuthContextResult> {
  const cleanupOnInvalidProfile = options?.cleanupOnInvalidProfile ?? false;

  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return {
      ok: false,
      code: "SERVICE_ERROR",
      message: AUTH_ERROR_MESSAGES.service_error,
    };
  }

  let userId: string;
  let userEmail: string | null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      if (isTransientAuthError(error)) {
        return {
          ok: false,
          code: "SERVICE_ERROR",
          message: AUTH_ERROR_MESSAGES.service_error,
        };
      }
      return {
        ok: false,
        code: "UNAUTHENTICATED",
        message: AUTH_ERROR_MESSAGES.unauthenticated,
      };
    }

    if (!data.user) {
      return {
        ok: false,
        code: "UNAUTHENTICATED",
        message: AUTH_ERROR_MESSAGES.unauthenticated,
      };
    }

    userId = data.user.id;
    userEmail = data.user.email ?? null;
  } catch {
    return {
      ok: false,
      code: "SERVICE_ERROR",
      message: AUTH_ERROR_MESSAGES.service_error,
    };
  }

  try {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) {
      return {
        ok: false,
        code: "SERVICE_ERROR",
        message: AUTH_ERROR_MESSAGES.service_error,
      };
    }

    if (!profile || !isAppRole(profile.role)) {
      if (cleanupOnInvalidProfile) {
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      }
      return {
        ok: false,
        code: "INVALID_PROFILE",
        message: AUTH_ERROR_MESSAGES.account_not_configured,
      };
    }

    return {
      ok: true,
      context: {
        userId,
        email: userEmail,
        profile: {
          id: profile.id,
          fullName: profile.full_name,
          role: profile.role,
        },
      },
    };
  } catch {
    return {
      ok: false,
      code: "SERVICE_ERROR",
      message: AUTH_ERROR_MESSAGES.service_error,
    };
  }
}

export async function requirePageProfile(): Promise<AuthContext> {
  const result = await getVerifiedAuthContext({
    cleanupOnInvalidProfile: false,
  });

  if (!result.ok) {
    if (result.code === "INVALID_PROFILE") {
      redirect("/login?error=account_not_configured");
    }
    if (result.code === "SERVICE_ERROR") {
      throw new Error(AUTH_ERROR_MESSAGES.service_error);
    }
    redirect("/login");
  }

  return result.context;
}

export async function requirePageRole(expectedRole: AppRole): Promise<AuthContext> {
  const context = await requirePageProfile();
  if (context.profile.role !== expectedRole) {
    redirect("/unauthorized");
  }
  return context;
}

export async function requireManager(): Promise<AuthContext> {
  return requirePageRole("manager");
}

export async function requireTechnician(): Promise<AuthContext> {
  return requirePageRole("technician");
}

export async function requireActionRole(
  expectedRole: AppRole
): Promise<RoleGuardResult> {
  const result = await getVerifiedAuthContext({
    cleanupOnInvalidProfile: true,
  });

  if (!result.ok) {
    return result;
  }

  if (result.context.profile.role !== expectedRole) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: AUTH_ERROR_MESSAGES.forbidden,
    };
  }

  return result;
}

export async function requireApiRole(
  expectedRole: AppRole
): Promise<ApiRoleGuardResult> {
  const result = await requireActionRole(expectedRole);

  if (!result.ok) {
    const status =
      result.code === "UNAUTHENTICATED"
        ? 401
        : result.code === "SERVICE_ERROR"
          ? 500
          : 403;

    return {
      ok: false,
      response: NextResponse.json(
        { error: result.message, code: result.code },
        { status }
      ),
    };
  }

  return result;
}
