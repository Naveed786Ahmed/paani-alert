import crypto from "node:crypto";

/**
 * Generates a high-entropy, unpredictable citizen tracking credential.
 * Only its SHA-256 hash is ever persisted in PostgreSQL.
 */
export function generateTrackingToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashTrackingToken(token: string): string {
  return crypto.createHash("sha256").update(token.trim()).digest("hex");
}
