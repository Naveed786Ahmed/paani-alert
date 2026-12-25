import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseProxyClient } from "@/lib/supabase/middleware";
import { getRoleHome, sanitizeReturnPath } from "@/lib/auth/redirects";
import { isAppRole } from "@/lib/auth/types";

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isTransientAuthError(error: { status?: number; name?: string }): boolean {
  if (error.name === "AuthRetryableFetchError") {
    return true;
  }
  return (
    typeof error.status === "number" &&
    (error.status === 0 || error.status >= 500)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isLoginRoute = pathname === "/login";
  const isUnauthorizedRoute = pathname === "/unauthorized";
  const isManagerRoute = matchesPrefix(pathname, "/manager");
  const isTechnicianRoute = matchesPrefix(pathname, "/technician");
  const isProtectedRoute =
    isManagerRoute || isTechnicianRoute || isUnauthorizedRoute;

  // Keep public citizen routes unauthenticated and fast (AC-03).
  if (!isLoginRoute && !isProtectedRoute) {
    return NextResponse.next();
  }

  let proxyClient: ReturnType<typeof createSupabaseProxyClient>;
  try {
    proxyClient = createSupabaseProxyClient(request);
  } catch {
    if (isProtectedRoute) {
      return NextResponse.json(
        { error: "Authentication service is temporarily unavailable." },
        { status: 503 }
      );
    }
    return NextResponse.next();
  }

  const { supabase, nextResponse, redirectWithCookies } = proxyClient;

  let userId: string | null = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error && isTransientAuthError(error)) {
      if (isProtectedRoute) {
        return NextResponse.json(
          { error: "Authentication service is temporarily unavailable." },
          { status: 503 }
        );
      }
      return nextResponse();
    }
    userId = data.user?.id ?? null;
  } catch {
    if (isProtectedRoute) {
      return NextResponse.json(
        { error: "Authentication service is temporarily unavailable." },
        { status: 503 }
      );
    }
    return nextResponse();
  }

  if (!userId) {
    if (isLoginRoute) {
      return nextResponse();
    }

    const loginUrl = new URL("/login", request.url);
    if (isManagerRoute || isTechnicianRoute) {
      const safeNext = sanitizeReturnPath(`${pathname}${search}`);
      if (safeNext) {
        loginUrl.searchParams.set("next", safeNext);
      }
    }
    return redirectWithCookies(loginUrl);
  }

  // Verify authoritative profile role from public.profiles (never user_metadata).
  let role: string | null = null;
  try {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: "Authentication service is temporarily unavailable." },
        { status: 503 }
      );
    }
    role = profile?.role ?? null;
  } catch {
    return NextResponse.json(
      { error: "Authentication service is temporarily unavailable." },
      { status: 503 }
    );
  }

  if (!isAppRole(role)) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);

    // Avoid redirect loop when already on /login (AC-09, NT-11).
    if (isLoginRoute) {
      return nextResponse();
    }

    const errorUrl = new URL("/login", request.url);
    errorUrl.searchParams.set("error", "account_not_configured");
    return redirectWithCookies(errorUrl);
  }

  if (isLoginRoute) {
    return redirectWithCookies(new URL(getRoleHome(role), request.url));
  }

  if (isManagerRoute && role !== "manager") {
    return redirectWithCookies(new URL("/unauthorized", request.url));
  }

  if (isTechnicianRoute && role !== "technician") {
    return redirectWithCookies(new URL("/unauthorized", request.url));
  }

  return nextResponse();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
