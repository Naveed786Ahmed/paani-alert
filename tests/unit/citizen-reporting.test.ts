import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const mockRpc = vi.fn();
const mockUpload = vi.fn();

vi.mock("@/lib/supabase/public", () => ({
  createSupabasePublicClient: vi.fn(() => ({
    rpc: mockRpc,
    storage: {
      from: vi.fn(() => ({
        upload: mockUpload,
      })),
    },
  })),
}));

import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_CATEGORY_LABELS,
  MAX_PHOTO_BYTES,
} from "@/lib/domain/constants";
import { hashTrackingToken } from "@/lib/domain/tracking";
import {
  submitPublicComplaintAction,
  trackPublicComplaintAction,
} from "@/lib/actions/complaints-public";

function makeForm(fields: Record<string, string | File>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    fd.set(k, v);
  }
  return fd;
}

const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
]);

describe("F03 citizen reporting and secure tracking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpload.mockResolvedValue({ error: null });
  });

  it("defines all 7 approved complaint categories", () => {
    expect(COMPLAINT_CATEGORIES).toEqual([
      "water_supply",
      "leakage_tap",
      "pump_electrical",
      "filtration",
      "water_quality",
      "sanitation",
      "other",
    ]);
    for (const cat of COMPLAINT_CATEGORIES) {
      expect(COMPLAINT_CATEGORY_LABELS[cat].length).toBeGreaterThan(2);
    }
  });

  it("rejects missing category and short/invalid descriptions before contacting Supabase", async () => {
    const shortRes = await submitPublicComplaintAction(
      { error: null },
      makeForm({
        waterPointIdentifier: "WP-TEST12",
        category: "leakage_tap",
        description: "Too short",
      })
    );
    expect(shortRes.fieldErrors?.description).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled();

    const badCatRes = await submitPublicComplaintAction(
      { error: null },
      makeForm({
        waterPointIdentifier: "WP-TEST12",
        category: "not_a_category",
        description: "Valid description with plenty of detail.",
      })
    );
    expect(badCatRes.fieldErrors?.category).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("verifies water point exists BEFORE uploading photo and rejects invalid references safely", async () => {
    mockRpc.mockResolvedValueOnce({ data: [], error: null });

    const photo = new File([VALID_PNG], "leak.png", { type: "image/png" });
    const res = await submitPublicComplaintAction(
      { error: null },
      makeForm({
        waterPointIdentifier: "WP-MISSING",
        category: "leakage_tap",
        description: "Continuous leakage from the main spout.",
        photo,
      })
    );

    expect(res.error).toBe("This water point could not be found.");
    expect(mockUpload).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith("get_public_water_point", {
      p_identifier: "WP-MISSING",
    });
  });

  it("rejects disguised invalid file types and oversized photos without creating complaints", async () => {
    mockRpc.mockResolvedValue({
      data: [{ code: "WP-TEST12", name: "Test Point" }],
      error: null,
    });

    const fakeJpg = new File(["<html>not image</html>"], "trick.jpg", {
      type: "image/jpeg",
    });
    const badTypeRes = await submitPublicComplaintAction(
      { error: null },
      makeForm({
        waterPointIdentifier: "WP-TEST12",
        category: "water_quality",
        description: "Water appears cloudy since morning.",
        photo: fakeJpg,
      })
    );
    expect(badTypeRes.fieldErrors?.photo).toBeTruthy();
    expect(mockUpload).not.toHaveBeenCalled();

    const hugeFile = new File(
      [new Uint8Array(MAX_PHOTO_BYTES + 1)],
      "huge.png",
      { type: "image/png" }
    );
    const bigRes = await submitPublicComplaintAction(
      { error: null },
      makeForm({
        waterPointIdentifier: "WP-TEST12",
        category: "water_quality",
        description: "Water appears cloudy since morning.",
        photo: hugeFile,
      })
    );
    expect(bigRes.fieldErrors?.photo).toBeTruthy();
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it("fails closed when photo upload fails (no misleading successful submission)", async () => {
    mockRpc.mockResolvedValueOnce({
      data: [{ code: "WP-TEST12", name: "Test Point" }],
      error: null,
    });
    mockUpload.mockResolvedValueOnce({ error: { message: "bucket denied" } });

    const photo = new File([VALID_PNG], "leak.png", { type: "image/png" });
    const res = await submitPublicComplaintAction(
      { error: null },
      makeForm({
        waterPointIdentifier: "WP-TEST12",
        category: "leakage_tap",
        description: "Left tap handle is broken and leaking.",
        photo,
      })
    );

    expect(res.confirmation).toBeUndefined();
    expect(res.error).toContain("No report was submitted");
    expect(mockRpc).toHaveBeenCalledTimes(1); // Only WP check, never submit RPC
  });

  it("submits valid complaint with hashed token, randomized photo path, Submitted status, and omits internal DB ID", async () => {
    mockRpc
      .mockResolvedValueOnce({
        data: [{ code: "WP-TEST12", name: "Test Water Point" }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [
          {
            complaint_id: "internal-uuid-must-not-leak",
            reference_code: "PA-20261225-ABC234",
            status: "submitted",
            is_potential_duplicate: false,
            created_at: "2026-12-25T05:00:00Z",
          },
        ],
        error: null,
      });

    const photo = new File([VALID_PNG], "../../evil-name.png", {
      type: "image/png",
    });
    const res = await submitPublicComplaintAction(
      { error: null },
      makeForm({
        waterPointIdentifier: "WP-TEST12",
        category: "filtration",
        description: "Water filter housing appears cracked and dripping.",
        photo,
      })
    );

    expect(res.error).toBeNull();
    expect(res.confirmation).toBeDefined();
    const conf = res.confirmation!;
    expect(conf.referenceCode).toBe("PA-20261225-ABC234");
    expect(conf.status).toBe("submitted");
    expect(conf.waterPointCode).toBe("WP-TEST12");
    expect(conf.trackingToken.length).toBeGreaterThanOrEqual(24);
    expect("complaint_id" in conf).toBe(false);

    // Uploaded path must ignore client filename and follow submissions/<uuid>/<uuid>.png
    const uploadCall = mockUpload.mock.calls[0] as unknown[];
    const uploadedPath = String(uploadCall[0]);
    expect(uploadedPath).toMatch(
      /^submissions\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.png$/
    );
    expect(uploadedPath).not.toContain("evil-name");

    // DB must receive ONLY the SHA-256 hash, never the plaintext tracking token
    const submitCall = mockRpc.mock.calls[1] as [string, Record<string, unknown>];
    expect(submitCall[0]).toBe("submit_public_complaint");
    expect(submitCall[1].p_tracking_token_hash).toBe(
      hashTrackingToken(conf.trackingToken)
    );
    expect(submitCall[1].p_tracking_token_hash).not.toBe(conf.trackingToken);
    expect(submitCall[1].p_photo_path).toBe(uploadedPath);
  });

  it("tracks complaint with valid credentials and returns generic error on invalid credentials", async () => {
    const validToken = "a".repeat(32);

    mockRpc.mockResolvedValueOnce({ data: null, error: null });
    const badRes = await trackPublicComplaintAction(
      { error: null },
      makeForm({
        referenceCode: "PA-20261225-ABC234",
        trackingToken: "b".repeat(32),
      })
    );
    expect(badRes.complaint).toBeUndefined();
    expect(badRes.notFound).toBe(true);
    expect(badRes.error).toBe(
      "No complaint matched that reference number and tracking code."
    );

    mockRpc.mockResolvedValueOnce({
      data: {
        reference_code: "PA-20261225-ABC234",
        category: "filtration",
        description: "Filter dripping steadily.",
        status: "submitted",
        priority: "medium",
        created_at: "2026-12-25T05:00:00Z",
        updated_at: "2026-12-25T05:00:00Z",
        water_point: {
          code: "WP-TEST12",
          name: "Test Water Point",
          area: "Test Area",
          address: "Test Street 1",
        },
        timeline: [
          {
            event_type: "complaint_submitted",
            summary: "Complaint submitted via public water-point reporting page.",
            created_at: "2026-12-25T05:00:00Z",
          },
        ],
      },
      error: null,
    });
    const okRes = await trackPublicComplaintAction(
      { error: null },
      makeForm({
        referenceCode: "pa-20261225-abc234",
        trackingToken: validToken,
      })
    );
    expect(okRes.error).toBeNull();
    expect(okRes.complaint?.reference_code).toBe("PA-20261225-ABC234");
    expect(okRes.complaint?.status).toBe("submitted");

    const trackCall = mockRpc.mock.calls[1] as [string, Record<string, unknown>];
    expect(trackCall[1].p_reference_code).toBe("PA-20261225-ABC234");
    expect(trackCall[1].p_tracking_token_hash).toBe(
      hashTrackingToken(validToken)
    );
  });
});
