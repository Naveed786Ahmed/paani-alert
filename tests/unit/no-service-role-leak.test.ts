import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ALLOWED_SERVICE_ROLE_FILE = path.normalize("src/lib/supabase/admin.ts");

const SECRET_PATTERNS = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "service_role",
  "sb_secret_",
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
  it("isolates service-role usage strictly to server-only src/lib/supabase/admin.ts", () => {
    const srcDir = path.resolve(process.cwd(), "src");
    const files = collectSourceFiles(srcDir);
    const violations: string[] = [];

    for (const file of files) {
      const rel = path.normalize(path.relative(process.cwd(), file));
      const content = fs.readFileSync(file, "utf8");

      if (content.includes("getSession(")) {
        violations.push(`${rel}: unsafe getSession(`);
      }

      if (/NEXT_PUBLIC_[A-Z0-9_]*(SERVICE|SECRET)/i.test(content)) {
        violations.push(`${rel}: NEXT_PUBLIC_ secret/service env reference`);
      }

      if (rel === ALLOWED_SERVICE_ROLE_FILE) {
        if (!content.includes('import "server-only"')) {
          violations.push(`${rel}: missing import "server-only"`);
        }
        continue;
      }

      for (const pattern of SECRET_PATTERNS) {
        if (content.includes(pattern)) {
          violations.push(`${rel}: forbidden ${pattern}`);
        }
      }

      const isClientComponent =
        /^\s*["']use client["']/.test(content);
      if (isClientComponent && content.includes("supabase/admin")) {
        violations.push(`${rel}: client component imports supabase/admin`);
      }
    }

    expect(violations).toEqual([]);
  });
});
