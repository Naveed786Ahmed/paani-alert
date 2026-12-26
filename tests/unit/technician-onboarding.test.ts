import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ host: "localhost:3000" })),
}));

const mockRequireActionRole = vi.fn();
vi.mock("@/lib/auth/guards", () => ({
  requireActionRole: (...args: unknown[]) => mockRequireActionRole(...args),
}));

const mockInviteUserByEmail = vi.fn();
const mockDeleteUser = vi.fn();
const mockListUsers = vi.fn();
const mockProfileInsert = vi.fn();
const mockProfileMaybeSingle = vi.fn();
const mockAdminFrom = vi.fn(() => ({
  insert: mockProfileInsert,
  select: vi.fn(() => ({
    eq: vi.fn(() => ({ maybeSingle: mockProfileMaybeSingle })),
  })),
}));

const { mockCreateSupabaseAdminClient, MockSupabaseAdminConfigError } =
  vi.hoisted(() => {
    class MockSupabaseAdminConfigError extends Error {
      constructor(message: string) {
        super(message);
        this.name = "SupabaseAdminConfigError";
      }
    }
    return {
      mockCreateSupabaseAdminClient: vi.fn(),
      MockSupabaseAdminConfigError,
    };
  });
vi.mock("@/lib/supabase/admin", () => ({
  SupabaseAdminConfigError: MockSupabaseAdminConfigError,
  isSupabaseAdminConfigured: vi.fn(() => true),
  createSupabaseAdminClient: () => mockCreateSupabaseAdminClient(),
}));

const mockUpdateUser = vi.fn();
const mockGetUser = vi.fn();
const mockServerProfileMaybeSingle = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
      updateUser: mockUpdateUser,
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({ maybeSingle: mockServerProfileMaybeSingle })),
      })),
    })),
  })),
}));

const mockRedirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({
  redirect: (path: string) => mockRedirect(path),
}));

import {
  inviteTechnicianAction,
  setInvitedPasswordAction,
} from "@/lib/actions/staff";

function makeForm(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    fd.set(k, v);
  }
  return fd;
}

describe("Manager-Controlled Technician Onboarding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: {
        userId: "mgr-1",
        email: "mgr@example.invalid",
        profile: { id: "mgr-1", fullName: "Demo Manager", role: "manager" },
      },
    });
    mockCreateSupabaseAdminClient.mockReturnValue({
      auth: {
        admin: {
          inviteUserByEmail: mockInviteUserByEmail,
          deleteUser: mockDeleteUser,
          listUsers: mockListUsers,
        },
      },
      from: mockAdminFrom,
    });
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
    mockInviteUserByEmail.mockResolvedValue({
      data: { user: { id: "new-tech-uuid", email: "tech.new@example.invalid" } },
      error: null,
    });
    mockProfileInsert.mockResolvedValue({ error: null });
    mockDeleteUser.mockResolvedValue({ error: null });
  });

  it("blocks non-managers (technician or unauthenticated) from inviting technicians", async () => {
    mockRequireActionRole.mockResolvedValueOnce({
      ok: false,
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action.",
    });

    const res = await inviteTechnicianAction(
      { error: null },
      makeForm({
        fullName: "Attempted Tech",
        email: "attempt@example.invalid",
        role: "manager",
      })
    );

    expect(res.error).toContain("permission");
    expect(mockInviteUserByEmail).not.toHaveBeenCalled();
    expect(mockProfileInsert).not.toHaveBeenCalled();
  });

  it("rejects missing full name and invalid email format", async () => {
    const badName = await inviteTechnicianAction(
      { error: null },
      makeForm({ fullName: "A", email: "tech@example.invalid" })
    );
    expect(badName.fieldErrors?.fullName).toBeTruthy();
    expect(mockInviteUserByEmail).not.toHaveBeenCalled();

    const badEmail = await inviteTechnicianAction(
      { error: null },
      makeForm({ fullName: "Ali Khan", email: "not-an-email" })
    );
    expect(badEmail.fieldErrors?.email).toBeTruthy();
    expect(mockInviteUserByEmail).not.toHaveBeenCalled();
  });

  it("invites a new technician with hardcoded technician role, ignoring client role spoofing", async () => {
    const res = await inviteTechnicianAction(
      { error: null },
      makeForm({
        fullName: "  Ali Raza  ",
        email: "  Ali.Raza@Example.ORG ",
        role: "manager", // spoofed client field — must be ignored
      })
    );

    expect(res.error).toBeNull();
    expect(res.success).toContain("ali.raza@example.org");

    expect(mockInviteUserByEmail).toHaveBeenCalledTimes(1);
    const inviteCall = mockInviteUserByEmail.mock.calls[0] as [
      string,
      { redirectTo: string; data: Record<string, unknown> },
    ];
    expect(inviteCall[0]).toBe("ali.raza@example.org");
    expect(inviteCall[1].redirectTo).toContain("/auth/confirm");
    expect(inviteCall[1].redirectTo).toContain("next=%2Fauth%2Fset-password");
    expect("role" in inviteCall[1].data).toBe(false);

    // Authoritative profile row must strictly receive role: "technician"
    expect(mockProfileInsert).toHaveBeenCalledWith({
      id: "new-tech-uuid",
      full_name: "Ali Raza",
      role: "technician",
    });
  });

  it("handles duplicate email safely without creating duplicate accounts or profiles", async () => {
    mockListUsers.mockResolvedValueOnce({
      data: {
        users: [
          { id: "existing-id", email: "existing@example.invalid" },
        ],
      },
      error: null,
    });

    const res = await inviteTechnicianAction(
      { error: null },
      makeForm({
        fullName: "Existing User",
        email: "existing@example.invalid",
      })
    );

    expect(res.error).toContain("already exists");
    expect(res.fieldErrors?.email).toBeTruthy();
    expect(mockInviteUserByEmail).not.toHaveBeenCalled();
    expect(mockProfileInsert).not.toHaveBeenCalled();
  });

  it("handles failed invitation safely with clear error and no profile insert", async () => {
    mockInviteUserByEmail.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Email rate limit exceeded" },
    });

    const res = await inviteTechnicianAction(
      { error: null },
      makeForm({
        fullName: "New Tech",
        email: "newtech@example.invalid",
      })
    );

    expect(res.error).toBeTruthy();
    expect(res.success).toBeUndefined();
    expect(mockProfileInsert).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("rolls back Auth account via deleteUser if profile creation fails (prevents orphans)", async () => {
    mockProfileInsert.mockResolvedValueOnce({
      error: { code: "23505", message: "duplicate key" },
    });

    const res = await inviteTechnicianAction(
      { error: null },
      makeForm({
        fullName: "Rollback Tech",
        email: "rollback@example.invalid",
      })
    );

    expect(res.error).toContain("rolled back");
    expect(mockDeleteUser).toHaveBeenCalledWith("new-tech-uuid");
  });

  it("returns truthful configuration error when server admin key is missing", async () => {
    mockCreateSupabaseAdminClient.mockImplementationOnce(() => {
      throw new MockSupabaseAdminConfigError("Server admin key is not configured.");
    });

    const res = await inviteTechnicianAction(
      { error: null },
      makeForm({
        fullName: "Missing Key Tech",
        email: "missing@example.invalid",
      })
    );

    expect(res.error).toContain("not configured");
    expect(res.error).toContain(".env.local");
    expect(res.success).toBeUndefined();
    expect(mockInviteUserByEmail).not.toHaveBeenCalled();
  });

  it("validates password and allows activated technician to set password and enter /technician", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "new-tech-uuid", email: "tech@example.invalid" } },
      error: null,
    });
    mockServerProfileMaybeSingle.mockResolvedValue({
      data: { id: "new-tech-uuid", full_name: "New Tech", role: "technician" },
      error: null,
    });
    mockUpdateUser.mockResolvedValue({ error: null });

    const shortPw = await setInvitedPasswordAction(
      { error: null },
      makeForm({ password: "short", confirmPassword: "short" })
    );
    expect(shortPw.fieldErrors?.password).toBeTruthy();
    expect(mockUpdateUser).not.toHaveBeenCalled();

    const mismatch = await setInvitedPasswordAction(
      { error: null },
      makeForm({ password: "StrongPassword1!", confirmPassword: "DifferentPassword1!" })
    );
    expect(mismatch.fieldErrors?.confirmPassword).toBeTruthy();
    expect(mockUpdateUser).not.toHaveBeenCalled();

    await expect(
      setInvitedPasswordAction(
        { error: null },
        makeForm({ password: "StrongPassword1!", confirmPassword: "StrongPassword1!" })
      )
    ).rejects.toThrow("NEXT_REDIRECT:/technician");

    expect(mockUpdateUser).toHaveBeenCalledWith({
      password: "StrongPassword1!",
    });
  });
});
