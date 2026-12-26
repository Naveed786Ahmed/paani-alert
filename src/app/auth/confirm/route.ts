import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_NEXT_PATHS = new Set(["/auth/set-password", "/technician", "/manager"]);

function resolveSafeNext(raw: string | null): string {
  if (raw && ALLOWED_NEXT_PATHS.has(raw)) {
    return raw;
  }
  return "/auth/set-password";
}

/**
 * Handles Supabase Auth email confirmation / invitation links.
 * Sets SSR HttpOnly session cookies before redirecting to password setup.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = resolveSafeNext(searchParams.get("next"));

  try {
    const supabase = await createSupabaseServerClient();

    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      if (!error) {
        return NextResponse.redirect(new URL(next, origin));
      }
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL(next, origin));
      }
    }
  } catch {
    // Redirect safely to login on unexpected errors.
  }

  const fallback = new URL("/login", origin);
  fallback.searchParams.set("error", "session_expired");
  return NextResponse.redirect(fallback);
}
