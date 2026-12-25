import { describe, expect, it } from "vitest";
import {
  getRoleHome,
  isPathAllowedForRole,
  sanitizeReturnPath,
} from "@/lib/auth/redirects";

describe("auth redirects", () => {
  it("returns the correct default home route per role", () => {
    expect(getRoleHome("manager")).toBe("/manager");
    expect(getRoleHome("technician")).toBe("/technician");
  });

  it("enforces strict role-prefix matching", () => {
    expect(isPathAllowedForRole("/manager", "manager")).toBe(true);
    expect(isPathAllowedForRole("/manager/water-points", "manager")).toBe(true);
    expect(isPathAllowedForRole("/manager-fake", "manager")).toBe(false);
    expect(isPathAllowedForRole("/technician", "manager")).toBe(false);

    expect(isPathAllowedForRole("/technician", "technician")).toBe(true);
    expect(isPathAllowedForRole("/technician/jobs/123", "technician")).toBe(
      true
    );
    expect(isPathAllowedForRole("/technician-fake", "technician")).toBe(false);
    expect(isPathAllowedForRole("/manager", "technician")).toBe(false);
    expect(isPathAllowedForRole("/manager/water-points", "technician")).toBe(
      false
    );
  });

  it("allows valid same-origin relative paths matching the role", () => {
    expect(sanitizeReturnPath("/manager/water-points?tab=active", "manager")).toBe(
      "/manager/water-points?tab=active"
    );
    expect(sanitizeReturnPath("/technician/jobs/42", "technician")).toBe(
      "/technician/jobs/42"
    );
    expect(sanitizeReturnPath("/manager/water-points")).toBe(
      "/manager/water-points"
    );
  });

  it("falls back to role home for cross-role return paths (NT-15)", () => {
    expect(sanitizeReturnPath("/manager/water-points", "technician")).toBe(
      "/technician"
    );
    expect(sanitizeReturnPath("/technician/jobs", "manager")).toBe("/manager");
  });

  it("rejects external, protocol-relative, encoded, and malformed URLs (AC-12, NT-14)", () => {
    const vectors = [
      "https://evil.example",
      "http://evil.example/manager",
      "//evil.example",
      "//evil.example/manager",
      "/%2f%2fevil.example",
      "/\\evil.example",
      "\\evil.example",
      "javascript:alert(1)",
      "/manager\nHeader: evil",
      "/login",
      "/login?next=/manager",
      "/unauthorized",
      "",
      "   ",
      null,
      undefined,
      123,
    ];

    for (const vector of vectors) {
      expect(sanitizeReturnPath(vector)).toBeNull();
      expect(sanitizeReturnPath(vector, "manager")).toBe("/manager");
      expect(sanitizeReturnPath(vector, "technician")).toBe("/technician");
    }
  });
});
