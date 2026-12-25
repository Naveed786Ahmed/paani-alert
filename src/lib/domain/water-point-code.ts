const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Generates a readable, unique water point code (e.g., WP-K7M4P9).
 * Avoids ambiguous characters (0/O, 1/I) for physical QR labels.
 * Uses Web Crypto so it works identically on server and browser.
 */
export function generateWaterPointCode(prefix = "WP"): string {
  const cleanPrefix = prefix
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6) || "WP";

  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);

  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] ?? 0;
    suffix += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }

  return `${cleanPrefix}-${suffix}`;
}
