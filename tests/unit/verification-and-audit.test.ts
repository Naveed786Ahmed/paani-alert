import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const mockRequireActionRole = vi.fn();
vi.mock("@/lib/auth/guards", () => ({
  requireActionRole: (...args: unknown[]) => mockRequireActionRole(...args),
}));

const mockRpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: mockRpc,
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn(async () => ({ error: null })),
      })),
    },
  })),
}));

import {
  managerReviewAction,
  technicianJobAction,
} from "@/lib/actions/maintenance";
import { validateStatusTransition } from "@/lib/domain/workflow";

const COMPLAINT_ID = "11111111-1111-4111-8111-111111111111";
const MANAGER_ID = "33333333-3333-4333-8333-333333333301";
const TECH_1_ID = "22222222-2222-4222-8222-222222222201";
const TECH_2_ID = "22222222-2222-4222-8222-222222222202";

function makeForm(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    fd.set(k, v);
  }
  return fd;
}

describe("F05 verification and audit trail actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: { ok: true }, error: null });
  });

  it("allows an authenticated manager to approve and close a resolved repair", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: MANAGER_ID, profile: { role: "manager" } },
    });

    const res = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "approve_verification",
      })
    );

    expect(res.error).toBeNull();
    expect(res.success).toBe("Repair verified and complaint closed.");
    expect(mockRpc).toHaveBeenCalledWith("manager_update_complaint", {
      p_complaint_id: COMPLAINT_ID,
      p_action: "approve_verification",
      p_priority: null,
      p_reason: null,
    });
  });

  it("requires a valid mandatory reason when rejecting verification", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: MANAGER_ID, profile: { role: "manager" } },
    });

    const emptyReason = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "reject_verification",
        reason: "",
      })
    );
    expect(emptyReason.error).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled();

    const shortReason = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "reject_verification",
        reason: "no",
      })
    );
    expect(shortReason.error).toContain("at least 5 characters");
    expect(mockRpc).not.toHaveBeenCalled();

    const validReject = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "reject_verification",
        reason: "Photo does not confirm tap leak stopped under pressure.",
      })
    );
    expect(validReject.error).toBeNull();
    expect(validReject.success).toBe(
      "Resolution rejected and reopened for follow-up."
    );
    expect(mockRpc).toHaveBeenCalledWith("manager_update_complaint", {
      p_complaint_id: COMPLAINT_ID,
      p_action: "reject_verification",
      p_priority: null,
      p_reason: "Photo does not confirm tap leak stopped under pressure.",
    });
  });

  it("handles duplicate or concurrent verification attempts with a clear conflict message", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: MANAGER_ID, profile: { role: "manager" } },
    });

    // Simulate second concurrent request seeing status already changed under FOR UPDATE lock.
    mockRpc.mockResolvedValueOnce({
      error: {
        code: "22023",
        message: "Only resolved complaints can be verified and closed",
      },
    });
    const dupApprove = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "approve_verification",
      })
    );
    expect(dupApprove.error).toContain("no longer awaiting verification");
    expect(dupApprove.success).toBeUndefined();

    mockRpc.mockResolvedValueOnce({
      error: {
        code: "22023",
        message: "Only resolved complaints can have verification rejected",
      },
    });
    const dupReject = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "reject_verification",
        reason: "Attempting duplicate rejection after already closed.",
      })
    );
    expect(dupReject.error).toContain("no longer awaiting verification");
    expect(dupReject.success).toBeUndefined();
  });

  it("blocks unauthorized users and technicians from approving or rejecting verification", async () => {
    mockRequireActionRole.mockResolvedValueOnce({
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    });
    const unauth = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "approve_verification",
      })
    );
    expect(unauth.error).toContain("Authentication");
    expect(mockRpc).not.toHaveBeenCalled();

    mockRequireActionRole.mockResolvedValueOnce({
      ok: false,
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action.",
    });
    const techTryManagerAction = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "approve_verification",
      })
    );
    expect(techTryManagerAction.error).toContain("permission");
    expect(mockRpc).not.toHaveBeenCalled();

    // Technician cannot invoke verification via technicianJobAction either.
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: TECH_1_ID, profile: { role: "technician" } },
    });
    for (const forbidden of [
      "approve_verification",
      "reject_verification",
      "reopen",
      "delete_audit",
    ]) {
      const res = await technicianJobAction(
        { error: null },
        makeForm({ complaintId: COMPLAINT_ID, action: forbidden })
      );
      expect(res.error).toBe("Unsupported job action.");
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("enforces self-verification prohibition and valid reopened maintenance flow in workflow validator", () => {
    expect(
      validateStatusTransition({
        from: "resolved",
        to: "verified_closed",
        actorRole: "manager",
        actorId: TECH_1_ID,
        assignedTechnicianId: TECH_1_ID,
      }).allowed
    ).toBe(false);

    expect(
      validateStatusTransition({
        from: "resolved",
        to: "verified_closed",
        actorRole: "technician",
        actorId: TECH_1_ID,
        assignedTechnicianId: TECH_1_ID,
      }).allowed
    ).toBe(false);

    // Rejected verification -> reopened -> in_progress -> resolved -> verified_closed
    expect(
      validateStatusTransition({
        from: "resolved",
        to: "reopened",
        actorRole: "manager",
        actorId: MANAGER_ID,
        assignedTechnicianId: TECH_1_ID,
      }).allowed
    ).toBe(true);
    expect(
      validateStatusTransition({
        from: "reopened",
        to: "in_progress",
        actorRole: "technician",
        actorId: TECH_1_ID,
        assignedTechnicianId: TECH_1_ID,
      }).allowed
    ).toBe(true);
    expect(
      validateStatusTransition({
        from: "reopened",
        to: "in_progress",
        actorRole: "technician",
        actorId: TECH_2_ID,
        assignedTechnicianId: TECH_1_ID,
      }).allowed
    ).toBe(false);
    expect(
      validateStatusTransition({
        from: "in_progress",
        to: "resolved",
        actorRole: "technician",
        actorId: TECH_1_ID,
        assignedTechnicianId: TECH_1_ID,
      }).allowed
    ).toBe(true);
    expect(
      validateStatusTransition({
        from: "resolved",
        to: "verified_closed",
        actorRole: "manager",
        actorId: MANAGER_ID,
        assignedTechnicianId: TECH_1_ID,
      }).allowed
    ).toBe(true);

    // Invalid skips rejected
    expect(
      validateStatusTransition({
        from: "in_progress",
        to: "verified_closed",
        actorRole: "manager",
        actorId: MANAGER_ID,
        assignedTechnicianId: TECH_1_ID,
      }).allowed
    ).toBe(false);
    expect(
      validateStatusTransition({
        from: "assigned",
        to: "reopened",
        actorRole: "manager",
        actorId: MANAGER_ID,
      }).allowed
    ).toBe(false);
  });

  it("ignores client-spoofed verified_by or role fields on verification approval", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: MANAGER_ID, profile: { role: "manager" } },
    });

    await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "approve_verification",
        verifiedBy: TECH_1_ID,
        role: "manager",
      })
    );

    // Server passes no client actor identifier to the RPC; RPC derives auth.uid().
    expect(mockRpc).toHaveBeenCalledWith("manager_update_complaint", {
      p_complaint_id: COMPLAINT_ID,
      p_action: "approve_verification",
      p_priority: null,
      p_reason: null,
    });
  });

  it("allows manager to reopen a verified_closed complaint with a mandatory reason", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: MANAGER_ID, profile: { role: "manager" } },
    });

    const missing = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "reopen",
        reason: "   ",
      })
    );
    expect(missing.error).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled();

    const ok = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "reopen",
        reason: "Leak returned after two days of normal use.",
      })
    );
    expect(ok.error).toBeNull();
    expect(ok.success).toContain("reopened");
  });

  it("blocks technicians from submitting verification approval or rejection when DB raises 42501", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: { userId: MANAGER_ID, profile: { role: "manager" } },
    });
    mockRpc.mockResolvedValueOnce({
      error: {
        code: "42501",
        message: "Cannot verify your own assigned repair",
      },
    });

    const res = await managerReviewAction(
      { error: null },
      makeForm({
        complaintId: COMPLAINT_ID,
        action: "approve_verification",
      })
    );
    expect(res.error).toContain("own assigned repair");
    expect(res.success).toBeUndefined();
  });
});
