import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";

interface PendingCookie {
  name: string;
  value: string;
  options: CookieOptions;
}

function hardenCookieOptions(options?: CookieOptions): CookieOptions {
  return {
    ...options,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

export function createSupabaseProxyClient(request: NextRequest) {
  const { url, publishableKey } = getSupabasePublicEnv();
  const pendingCookies: PendingCookie[] = [];
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          const hardened = hardenCookieOptions(options);
          request.cookies.set(name, value);
          const existingIndex = pendingCookies.findIndex(
            (item) => item.name === name
          );
          if (existingIndex >= 0) {
            pendingCookies[existingIndex] = { name, value, options: hardened };
          } else {
            pendingCookies.push({ name, value, options: hardened });
          }
        }

        response = NextResponse.next({ request });
        for (const { name, value, options } of pendingCookies) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  function applyPendingCookies(target: NextResponse): NextResponse {
    for (const { name, value, options } of pendingCookies) {
      target.cookies.set(name, value, options);
    }
    return target;
  }

  function nextResponse(): NextResponse {
    return applyPendingCookies(response);
  }

  function redirectWithCookies(destination: URL): NextResponse {
    const redirectResponse = NextResponse.redirect(destination);
    return applyPendingCookies(redirectResponse);
  }

  return {
    supabase,
    nextResponse,
    redirectWithCookies,
  };
}
