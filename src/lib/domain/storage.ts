import crypto from "node:crypto";
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_PHOTO_BYTES,
  type AllowedPhotoMime,
} from "./constants";

export interface ValidatedPhotoFile {
  bytes: Uint8Array;
  mimeType: AllowedPhotoMime;
  extension: "jpg" | "png" | "webp";
  sizeBytes: number;
}

function sniffImageMime(bytes: Uint8Array): {
  mimeType: AllowedPhotoMime;
  extension: "jpg" | "png" | "webp";
} | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: "image/png", extension: "png" };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }

  return null;
}

/**
 * Validates uploaded image strictly on the server using size, declared MIME,
 * and actual magic-byte inspection. Client filenames are never trusted.
 */
export async function validatePhotoUpload(
  file: File
): Promise<
  { ok: true; file: ValidatedPhotoFile } | { ok: false; error: string }
> {
  if (file.size <= 0) {
    return { ok: false, error: "Uploaded photo file is empty." };
  }

  if (file.size > MAX_PHOTO_BYTES) {
    return { ok: false, error: "Photo must be 5 MB or smaller." };
  }

  if (
    file.type &&
    !ALLOWED_PHOTO_MIME_TYPES.includes(file.type as AllowedPhotoMime)
  ) {
    return { ok: false, error: "Only JPEG, PNG, or WebP photos are allowed." };
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const sniffed = sniffImageMime(bytes);

  if (!sniffed) {
    return {
      ok: false,
      error: "File contents do not match a valid JPEG, PNG, or WebP image.",
    };
  }

  return {
    ok: true,
    file: {
      bytes,
      mimeType: sniffed.mimeType,
      extension: sniffed.extension,
      sizeBytes: bytes.byteLength,
    },
  };
}

export function buildSubmissionStoragePath(extension: "jpg" | "png" | "webp"): string {
  return `submissions/${crypto.randomUUID()}/${crypto.randomUUID()}.${extension}`;
}

export function buildRepairStoragePath(
  complaintId: string,
  extension: "jpg" | "png" | "webp"
): string {
  return `repairs/${complaintId}/${crypto.randomUUID()}.${extension}`;
}
