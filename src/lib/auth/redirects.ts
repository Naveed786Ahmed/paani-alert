import type { AppRole } from "./types";

const DUMMY_ORIGIN = "http://localhost";
const BLOCKED_RETURN_PREFIXES = ["/login", "/unauthorized"];
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;

export function getRoleHome(role: AppRole): "/manager" | "/technician" {
  return role === "manager" ? "/manager" : "/technician";
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPathAllowedForRole(pathname: string, role: AppRole): boolean {
  if (role === "manager") {
    return matchesPrefix(pathname, "/manager");
  }
  return matchesPrefix(pathname, "/technician");
}

function isSafeRelativePath(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("://") ||
    CONTROL_CHAR_REGEX.test(trimmed)
  ) {
    return null;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return null;
  }

  if (
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    decoded.includes("://") ||
    CONTROL_CHAR_REGEX.test(decoded)
  ) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, DUMMY_ORIGIN);
  } catch {
    return null;
  }

  if (parsed.origin !== DUMMY_ORIGIN) {
    return null;
  }

  if (
    BLOCKED_RETURN_PREFIXES.some((prefix) =>
      matchesPrefix(parsed.pathname, prefix)
    )
  ) {
    return null;
  }

  return `${parsed.pathname}${parsed.search}`;
}

export function sanitizeReturnPath(rawNext: unknown): string | null;
export function sanitizeReturnPath(rawNext: unknown, role: AppRole): string;
export function sanitizeReturnPath(
  rawNext: unknown,
  role?: AppRole
): string | null {
  const safePath =
    typeof rawNext === "string" ? isSafeRelativePath(rawNext) : null;

  if (!role) {
    return safePath;
  }

  if (!safePath) {
    return getRoleHome(role);
  }

  const parsed = new URL(safePath, DUMMY_ORIGIN);
  if (!isPathAllowedForRole(parsed.pathname, role)) {
    return getRoleHome(role);
  }

  return safePath;
}
