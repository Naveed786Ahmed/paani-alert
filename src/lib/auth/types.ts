export type AppRole = "manager" | "technician";

export interface VerifiedProfile {
  id: string;
  fullName: string;
  role: AppRole;
}

export interface AuthContext {
  userId: string;
  email: string | null;
  profile: VerifiedProfile;
}

export type AuthFailureCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "INVALID_PROFILE"
  | "SERVICE_ERROR";

export function isAppRole(value: unknown): value is AppRole {
  return value === "manager" || value === "technician";
}
