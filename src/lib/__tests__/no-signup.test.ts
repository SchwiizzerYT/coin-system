import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "@/middleware";

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Ro'yxatdan o'tib bo'lmaydi (faqat login)", () => {
  it("src/app ichida register yoki signup sahifa/API fayllari mavjud emas", () => {
    const appDir = path.resolve(process.cwd(), "src/app");
    const allFiles = walkFiles(appDir);
    const forbidden = allFiles.filter((filePath) => {
      const rel = path.relative(appDir, filePath).toLowerCase();
      return (
        rel.includes("register") ||
        rel.includes("signup") ||
        rel.includes("sign-up")
      );
    });
    expect(forbidden).toEqual([]);
  });

  it("middleware ro'yxatdan o'tish manzillariga 404 qaytaradi", () => {
    const paths = [
      "/register",
      "/signup",
      "/sign-up",
      "/api/register",
      "/api/signup",
      "/api/auth/register",
      "/api/auth/signup",
    ];

    for (const p of paths) {
      const req = new NextRequest(`http://localhost:3000${p}`, {
        method: p.startsWith("/api/") ? "POST" : "GET",
      });
      const res = middleware(req);
      expect(res.status, `Expected 404 for ${p}`).toBe(404);
    }
  });
});
