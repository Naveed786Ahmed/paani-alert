import { describe, expect, it } from "vitest";
import {
  AUTH_ERROR_MESSAGES,
  getAllowlistedLoginError,
  loginSchema,
} from "@/lib/auth/validation";

describe("auth validation", () => {
  it("normalizes and accepts valid login credentials", () => {
    const result = loginSchema.safeParse({
      email: "  Manager@Example.com  ",
      password: "valid-password",
      next: "/manager",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("manager@example.com");
      expect(result.data.password).toBe("valid-password");
      expect(result.data.next).toBe("/manager");
    }
  });

  it("rejects empty or malformed email and empty password (NT-13)", () => {
    expect(loginSchema.safeParse({ email: "", password: "x" }).success).toBe(
      false
    );
    expect(
      loginSchema.safeParse({ email: "not-an-email", password: "x" }).success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "user@example.com", password: "" }).success
    ).toBe(false);
  });

  it("maps only allowlisted login error keys and ignores arbitrary query strings", () => {
    expect(getAllowlistedLoginError("account_not_configured")).toBe(
      AUTH_ERROR_MESSAGES.account_not_configured
    );
    expect(getAllowlistedLoginError("session_expired")).toBe(
      AUTH_ERROR_MESSAGES.session_expired
    );
    expect(getAllowlistedLoginError("<script>alert(1)</script>")).toBeNull();
    expect(getAllowlistedLoginError("toString")).toBeNull();
    expect(getAllowlistedLoginError("constructor")).toBeNull();
    expect(getAllowlistedLoginError(undefined)).toBeNull();
  });
});
