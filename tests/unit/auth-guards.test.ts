import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockRedirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({
  redirect: (path: string) => mockRedirect(path),
}));

const mockGetUser = vi.fn();
const mockSignOut = vi.fn();
const mockMaybeSingle = vi.fn();
const mockEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
      signOut: mockSignOut,
    },
    from: mockFrom,
  })),
}));

import {
  getVerifiedAuthContext,
  requireActionRole,
  requireApiRole,
  requireManager,
  requireTechnician,
} from "@/lib/auth/guards";

describe("server-side auth guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue({ error: null });
  });

  it("returns UNAUTHENTICATED / 401 when user is missing (AC-05, NT-02)", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const actionResult = await requireActionRole("manager");
    expect(actionResult.ok).toBe(false);
    if (!actionResult.ok) {
      expect(actionResult.code).toBe("UNAUTHENTICATED");
    }

    const apiResult = await requireApiRole("technician");
    expect(apiResult.ok).toBe(false);
    if (!apiResult.ok) {
      expect(apiResult.response.status).toBe(401);
    }
  });

  it("authorizes solely from profiles.role and ignores spoofed user_metadata (AC-07, NT-17)", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "tech-1",
          email: "tech@example.invalid",
          user_metadata: { role: "manager" },
        },
      },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: { id: "tech-1", full_name: "Demo Tech", role: "technician" },
      error: null,
    });

    const mgrAttempt = await requireActionRole("manager");
    expect(mgrAttempt.ok).toBe(false);
    if (!mgrAttempt.ok) {
      expect(mgrAttempt.code).toBe("FORBIDDEN");
    }

    const apiAttempt = await requireApiRole("manager");
    expect(apiAttempt.ok).toBe(false);
    if (!apiAttempt.ok) {
      expect(apiAttempt.response.status).toBe(403);
    }

    const techCtx = await requireTechnician();
    expect(techCtx.userId).toBe("tech-1");
    expect(techCtx.profile.role).toBe("technician");
    expect(mockEq).toHaveBeenCalledWith("id", "tech-1");
  });

  it("redirects cross-role page access to /unauthorized (AC-06)", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "tech-1", email: "tech@example.invalid" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: { id: "tech-1", full_name: "Demo Tech", role: "technician" },
      error: null,
    });

    await expect(requireManager()).rejects.toThrow("NEXT_REDIRECT:/unauthorized");

    mockMaybeSingle.mockResolvedValue({
      data: { id: "mgr-1", full_name: "Demo Manager", role: "manager" },
      error: null,
    });
    await expect(requireTechnician()).rejects.toThrow(
      "NEXT_REDIRECT:/unauthorized"
    );
  });

  it("cleans up session when profile is missing or invalid in action/API guards (AC-09, NT-11)", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "orphan-1", email: "orphan@example.invalid" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    const actionResult = await requireActionRole("manager");
    expect(actionResult.ok).toBe(false);
    if (!actionResult.ok) {
      expect(actionResult.code).toBe("INVALID_PROFILE");
    }
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });

    mockSignOut.mockClear();
    mockMaybeSingle.mockResolvedValue({
      data: { id: "orphan-1", full_name: "Bad Role", role: "admin" },
      error: null,
    });
    const apiResult = await requireApiRole("technician");
    expect(apiResult.ok).toBe(false);
    if (!apiResult.ok) {
      expect(apiResult.response.status).toBe(403);
    }
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("fails closed without signing out in page-mode when profile is missing", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "orphan-1", email: "orphan@example.invalid" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    const result = await getVerifiedAuthContext({
      cleanupOnInvalidProfile: false,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("INVALID_PROFILE");
    }
    expect(mockSignOut).not.toHaveBeenCalled();

    await expect(requireManager()).rejects.toThrow(
      "NEXT_REDIRECT:/login?error=account_not_configured"
    );
  });

  it("fails closed with SERVICE_ERROR / 500 on auth or DB outages", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: { status: 503, name: "AuthRetryableFetchError", message: "down" },
    });

    const apiAuthDown = await requireApiRole("manager");
    expect(apiAuthDown.ok).toBe(false);
    if (!apiAuthDown.ok) {
      expect(apiAuthDown.response.status).toBe(500);
    }

    mockGetUser.mockResolvedValue({
      data: { user: { id: "mgr-1", email: "mgr@example.invalid" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: { message: "connection lost" },
    });

    const dbDown = await requireActionRole("manager");
    expect(dbDown.ok).toBe(false);
    if (!dbDown.ok) {
      expect(dbDown.code).toBe("SERVICE_ERROR");
    }
  });
});
