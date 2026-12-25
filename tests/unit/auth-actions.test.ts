import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockRedirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({
  redirect: (path: string) => mockRedirect(path),
}));

const mockSignInWithPassword = vi.fn();
const mockSignOut = vi.fn();
const mockMaybeSingle = vi.fn();
const mockEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signOut: mockSignOut,
    },
    from: mockFrom,
  })),
}));

import { loginAction, logoutAction } from "@/lib/auth/actions";
import { AUTH_ERROR_MESSAGES } from "@/lib/auth/validation";

function makeForm(fields: Record<string, string>): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    form.set(k, v);
  }
  return form;
}

describe("auth server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue({ error: null });
  });

  it("rejects invalid form input before calling Supabase Auth (NT-13)", async () => {
    const result = await loginAction(
      { error: null },
      makeForm({ email: "invalid", password: "" })
    );

    expect(result.error).toBeTruthy();
    expect(result.fieldErrors?.email).toBeTruthy();
    expect(result.fieldErrors?.password).toBeTruthy();
    expect(mockSignInWithPassword).not.toHaveBeenCalled();
  });

  it("returns identical generic message for bad email vs bad password (AC-11, NT-12)", async () => {
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 400, message: "Invalid login credentials" },
    });
    const first = await loginAction(
      { error: null },
      makeForm({ email: "unknown@example.invalid", password: "wrong" })
    );

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 400, message: "User not found" },
    });
    const second = await loginAction(
      { error: null },
      makeForm({ email: "manager@example.invalid", password: "wrong" })
    );

    expect(first.error).toBe(AUTH_ERROR_MESSAGES.invalid_credentials);
    expect(second.error).toBe(AUTH_ERROR_MESSAGES.invalid_credentials);
  });

  it("signs out immediately when login succeeds but profile is missing (AC-09, NT-11)", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: "orphan-1" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    const result = await loginAction(
      { error: null },
      makeForm({ email: "orphan@example.invalid", password: "secret" })
    );

    expect(result.error).toBe(AUTH_ERROR_MESSAGES.account_not_configured);
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects manager to safe return path and blocks cross-role / external next (AC-01, AC-12, NT-14, NT-15)", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: "mgr-1" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: { id: "mgr-1", full_name: "Demo Manager", role: "manager" },
      error: null,
    });

    await expect(
      loginAction(
        { error: null },
        makeForm({
          email: "manager@example.invalid",
          password: "secret",
          next: "https://evil.example",
        })
      )
    ).rejects.toThrow("NEXT_REDIRECT:/manager");

    await expect(
      loginAction(
        { error: null },
        makeForm({
          email: "manager@example.invalid",
          password: "secret",
          next: "/technician/jobs",
        })
      )
    ).rejects.toThrow("NEXT_REDIRECT:/manager");
  });

  it("redirects technician to /technician and ignores manager next path (AC-02, NT-15)", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: "tech-1" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: { id: "tech-1", full_name: "Demo Tech", role: "technician" },
      error: null,
    });

    await expect(
      loginAction(
        { error: null },
        makeForm({
          email: "tech@example.invalid",
          password: "secret",
          next: "/manager/water-points",
        })
      )
    ).rejects.toThrow("NEXT_REDIRECT:/technician");
  });

  it("calls server signOut and redirects to /login on logout (AC-10)", async () => {
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
