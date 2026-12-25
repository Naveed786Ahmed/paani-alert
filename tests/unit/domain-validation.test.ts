import { describe, expect, it } from "vitest";
import {
  publicComplaintSchema,
  trackComplaintSchema,
  waterPointFormSchema,
} from "@/lib/domain/validation";
import {
  generateTrackingToken,
  hashTrackingToken,
} from "@/lib/domain/tracking";
import { validatePhotoUpload } from "@/lib/domain/storage";
import { formatComplaintAge } from "@/lib/domain/format";

describe("domain validation & security helpers", () => {
  it("validates water points and requires coordinate pairs", () => {
    expect(
      waterPointFormSchema.safeParse({
        code: "khi-wp-001",
        name: "Block 7 Filter Unit",
        area: "Gulshan-e-Iqbal",
        address: "Near Block 7 Park",
        latitude: "24.9180",
        longitude: "67.0971",
        status: "operational",
      }).success
    ).toBe(true);

    // Only latitude without longitude must fail
    expect(
      waterPointFormSchema.safeParse({
        code: "KHI-WP-002",
        name: "Block 8 Unit",
        area: "Gulshan",
        address: "Main Road",
        latitude: "24.9180",
        longitude: "",
        status: "operational",
      }).success
    ).toBe(false);

    // Out-of-range latitude must fail
    expect(
      waterPointFormSchema.safeParse({
        code: "KHI-WP-003",
        name: "Invalid Coord",
        area: "Clifton",
        address: "Block 4",
        latitude: "120",
        longitude: "67",
        status: "unknown",
      }).success
    ).toBe(false);
  });

  it("validates public complaint and tracking inputs", () => {
    expect(
      publicComplaintSchema.safeParse({
        waterPointIdentifier: "KHI-WP-001",
        category: "leakage_tap",
        description: "The left brass tap is leaking continuously.",
      }).success
    ).toBe(true);

    expect(
      publicComplaintSchema.safeParse({
        waterPointIdentifier: "KHI-WP-001",
        category: "leakage_tap",
        description: "Too short",
      }).success
    ).toBe(false);

    expect(
      trackComplaintSchema.safeParse({
        referenceCode: "PA-20261225-A3F9K2",
        trackingToken: "x".repeat(24),
      }).success
    ).toBe(true);

    expect(
      trackComplaintSchema.safeParse({
        referenceCode: "not-a-ref",
        trackingToken: "short",
      }).success
    ).toBe(false);
  });

  it("generates high-entropy tracking tokens and deterministic SHA-256 hex hashes", () => {
    const t1 = generateTrackingToken();
    const t2 = generateTrackingToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(24);
    expect(hashTrackingToken(t1)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashTrackingToken(t1)).toBe(hashTrackingToken(`  ${t1}  `));
    expect(hashTrackingToken(t1)).not.toBe(hashTrackingToken(t2));
  });

  it("validates photo magic bytes and rejects disguised files", async () => {
    const fakeJpg = new File(["not really a jpeg"], "evil.jpg", {
      type: "image/jpeg",
    });
    const fakeRes = await validatePhotoUpload(fakeJpg);
    expect(fakeRes.ok).toBe(false);

    // Valid PNG magic header + padding
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const validPng = new File([pngBytes], "photo.png", { type: "image/png" });
    const okRes = await validatePhotoUpload(validPng);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.file.mimeType).toBe("image/png");
      expect(okRes.file.extension).toBe("png");
    }
  });

  it("formats factual complaint age without SLA assumptions", () => {
    const now = Date.parse("2026-12-25T12:00:00Z");
    expect(formatComplaintAge("2026-12-25T11:59:30Z", now)).toBe("Just now");
    expect(formatComplaintAge("2026-12-25T11:20:00Z", now)).toBe("40m ago");
    expect(formatComplaintAge("2026-12-25T09:00:00Z", now)).toBe("3h ago");
    expect(formatComplaintAge("2026-12-23T12:00:00Z", now)).toBe("2d ago");
  });
});
