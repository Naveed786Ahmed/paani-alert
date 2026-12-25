import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .transform((value) => value.toLowerCase())
    .pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Password is required."),
  next: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const AUTH_ERROR_MESSAGES = {
  invalid_credentials: "Invalid email or password.",
  account_not_configured:
    "Your account is not configured for access. Contact an administrator.",
  session_expired: "Your session has expired. Please sign in again.",
  service_error:
    "Authentication service is temporarily unavailable. Please try again.",
  forbidden: "You do not have permission to perform this action.",
  unauthenticated: "Authentication is required.",
} as const;

export type LoginQueryErrorCode = "account_not_configured" | "session_expired";

const LOGIN_QUERY_ERROR_MAP: Record<LoginQueryErrorCode, string> = {
  account_not_configured: AUTH_ERROR_MESSAGES.account_not_configured,
  session_expired: AUTH_ERROR_MESSAGES.session_expired,
};

export function getAllowlistedLoginError(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }

  if (Object.prototype.hasOwnProperty.call(LOGIN_QUERY_ERROR_MAP, raw)) {
    return LOGIN_QUERY_ERROR_MAP[raw as LoginQueryErrorCode];
  }

  return null;
}
