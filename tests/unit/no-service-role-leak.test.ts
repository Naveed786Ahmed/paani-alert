import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const FORBIDDEN_PATTERNS = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "service_role",
  "sb_secret_",
  "getSession(",
];

function collectSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

describe("secret and auth hygiene (AC-13)", () => {
  it("contains no service-role keys, secret keys, or unsafe getSession() calls in src/", () => {
    const srcDir = path.resolve(process.cwd(), "src");
    const files = collectSourceFiles(srcDir);
    const violations: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN_PATTERNS) {
        if (content.includes(pattern)) {
          violations.push(`${path.relative(process.cwd(), file)}: ${pattern}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
