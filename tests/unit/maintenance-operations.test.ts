import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const mockRequireActionRole = vi.fn();
vi.mock("@/lib/auth/guards", () => ({
  requireActionRole: (...args: unknown[]) => mockRequireActionRole(...args),
}));

const mockRpc = vi.fn();
const mockUpload = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: mockRpc,
    storage: {
      from: vi.fn(() => ({
        upload: mockUpload,
      })),
    },
  })),
}));

import {
  assignTechnicianAction,
  managerReviewAction,
  technicianJobAction,
} from "@/lib/actions/maintenance";
import { MAX_PHOTO_BYTES } from "@/lib/domain/constants";

const COMPLAINT_ID = "11111111-1111-4111-8111-111111111111";
const TECH_1_ID = "22222222-2222-4222-8222-222222222201";
const TECH_2_ID = "22222222-2222-4222-8222-222222222202";

const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
]);

function makeForm(fields: Record<string, string | File>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    fd.set(k, v);
  }
  return fd;
}

describe("F04 maintenance operations actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpload.mockResolvedValue({ error: null });
    mockRpc.mockResolvedValue({ data: { ok: true }, error: null });
  });

  it("allows manager to assign and reassign a complaint with optional dispatch note", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: "mgr-1", profile: { role: "manager" } },
    });

    const assignRes = await assignTechnicianAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        technicianId: TECH_1_ID,
        note: "Bring replacement tap washer.",
      })
    );
    expect(assignRes.error).toBeNull();
    expect(assignRes.success).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith("assign_complaint_technician", {
      p_complaint_id: COMPLAINT_ID,
      p_technician_id: TECH_1_ID,
      p_note: "Bring replacement tap washer.",
    });

    const reassignRes = await assignTechnicianAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        technicianId: TECH_2_ID,
      })
    );
    expect(reassignRes.error).toBeNull();
    expect(mockRpc).toHaveBeenLastCalledWith("assign_complaint_technician", {
      p_complaint_id: COMPLAINT_ID,
      p_technician_id: TECH_2_ID,
      p_note: null,
    });
  });

  it("blocks non-managers from assigning or reviewing complaints", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: false,
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action.",
    });

    const assignRes = await assignTechnicianAction(
      { error: null },
      makeForm({ complaintId: COMPLAINT_ID, technicianId: TECH_1_ID })
    );
    expect(assignRes.error).toContain("permission");
    expect(mockRpc).not.toHaveBeenCalled();

    const reviewRes = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "mark_under_review",
      })
    );
    expect(reviewRes.error).toContain("permission");
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("rejects invalid UUIDs before hitting storage or RPCs", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: TECH_1_ID, profile: { role: "technician" } },
    });

    const badReview = await managerReviewAction(
      { error: null },
      makeForm({ complaintId: "not-a-uuid", action: "mark_under_review" })
    );
    expect(badReview.error).toBe("Invalid complaint ID.");

    const badJob = await technicianJobAction(
      { error: null },
      makeForm({ complaintId: "not-a-uuid", action: "start_work" })
    );
    expect(badJob.error).toBe("Invalid job ID.");

    const badUpload = await technicianJobAction(
      { error: null },
      makeForm({
        complaintId: "../escape",
        action: "upload_evidence",
        photo: new File([VALID_PNG], "repair.png", { type: "image/png" }),
      })
    );
    expect(badUpload.error).toBe("Invalid job ID.");
    expect(mockUpload).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("allows assigned technician to start work and add inspection or progress notes", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: TECH_1_ID, profile: { role: "technician" } },
    });

    const startRes = await technicianJobAction(
      { error: null },
      makeForm({ complaintId: COMPLAINT_ID, action: "start_work" })
    );
    expect(startRes.error).toBeNull();
    expect(mockRpc).toHaveBeenCalledWith("technician_update_job", {
      p_complaint_id: COMPLAINT_ID,
      p_action: "start_work",
      p_note: null,
      p_storage_path: null,
      p_mime_type: null,
      p_file_size: null,
    });

    const noteRes = await technicianJobAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "add_inspection_note",
        note: "Valve seal worn out.",
      })
    );
    expect(noteRes.error).toBeNull();

    const progRes = await technicianJobAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "add_progress_note",
        note: "New brass valve installed and pressure tested.",
      })
    );
    expect(progRes.error).toBeNull();
    expect(progRes.success).toBe("Progress update saved.");
  });

  it("validates repair evidence upload and blocks disguised or oversized files", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: TECH_1_ID, profile: { role: "technician" } },
    });

    const fake = new File(["fake"], "repair.jpg", { type: "image/jpeg" });
    const fakeRes = await technicianJobAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "upload_evidence",
        photo: fake,
      })
    );
    expect(fakeRes.error).toBeTruthy();
    expect(mockUpload).not.toHaveBeenCalled();

    const huge = new File([new Uint8Array(MAX_PHOTO_BYTES + 1)], "huge.png", {
      type: "image/png",
    });
    const hugeRes = await technicianJobAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "upload_evidence",
        photo: huge,
      })
    );
    expect(hugeRes.error).toContain("5 MB");
    expect(mockUpload).not.toHaveBeenCalled();

    const valid = new File([VALID_PNG], "../../badname.png", {
      type: "image/png",
    });
    const okRes = await technicianJobAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "upload_evidence",
        photo: valid,
      })
    );
    expect(okRes.error).toBeNull();
    const uploadPath = String((mockUpload.mock.calls[0] as unknown[])[0]);
    expect(uploadPath).toMatch(
      new RegExp(`^repairs/${COMPLAINT_ID}/[0-9a-f-]{36}\\.png$`)
    );
    expect(uploadPath).not.toContain("badname");
  });

  it("fails loudly if photo upload fails during mark_resolved", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: TECH_1_ID, profile: { role: "technician" } },
    });
    mockUpload.mockResolvedValueOnce({ error: { message: "denied" } });

    const res = await technicianJobAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "mark_resolved",
        note: "Replaced valve and stopped leak.",
        photo: new File([VALID_PNG], "after.png", { type: "image/png" }),
      })
    );
    expect(res.error).toBeTruthy();
    expect(res.success).toBeUndefined();
    expect(mockRpc).not.toHaveBeenCalledWith(
      "technician_update_job",
      expect.objectContaining({ p_action: "mark_resolved" })
    );
  });

  it("blocks technician from verifying/closing or modifying unassigned jobs", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: TECH_1_ID, profile: { role: "technician" } },
    });

    const verifyAttempt = await technicianJobAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "approve_verification",
      })
    );
    expect(verifyAttempt.error).toBe("Unsupported job action.");
    expect(mockRpc).not.toHaveBeenCalled();

    mockRpc.mockResolvedValueOnce({
      error: { code: "42501", message: "You can only update jobs assigned to you" },
    });
    const otherJobAttempt = await technicianJobAction(
      { error: null },
      makeForm({ complaintId: COMPLAINT_ID, action: "start_work" })
    );
    expect(otherJobAttempt.error).toContain("assigned to you");
  });

  it("returns explicit reassignment message when changing an existing assignee", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: "mgr-1", profile: { role: "manager" } },
    });

    const res = await assignTechnicianAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        technicianId: TECH_2_ID,
        isReassignment: "true",
      })
    );
    expect(res.error).toBeNull();
    expect(res.success).toBe("Assignment updated.");
  });
});
