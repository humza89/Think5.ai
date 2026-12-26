/**
 * Crawler files (/llms.txt, /robots.txt, /sitemap.xml) must be served
 * without a session, while protected page routes keep redirecting to sign-in.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: null } }) },
  }),
}));
vi.mock("@/lib/api-rate-limit", () => ({ applyRateLimit: async () => null }));

import { proxy } from "@/proxy";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

const get = (path: string) => proxy(new NextRequest(`https://www.think5.ai${path}`));

describe("crawler files are public", () => {
  for (const path of ["/llms.txt", "/robots.txt", "/sitemap.xml"]) {
    it(`${path} is not redirected to sign-in`, async () => {
      const res = await get(path);
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    });
  }

  it("does not make look-alike or nested paths public", async () => {
    for (const path of ["/llms.txt/x", "/robots.txt.bak", "/sitemap.xml/x", "/llms.txtx"]) {
      const res = await get(path);
      expect(res.headers.get("location") ?? "").toContain("/auth/signin");
    }
  });

  it("protected routes still redirect unauthenticated users to sign-in", async () => {
    for (const path of ["/dashboard", "/admin", "/candidate/dashboard"]) {
      const res = await get(path);
      expect(res.status).toBe(307);
      expect(new URL(res.headers.get("location")!).pathname).toBe("/auth/signin");
    }
  });

  it("protected API routes still return 401", async () => {
    expect((await get("/api/jobs")).status).toBe(401);
  });
});

describe("crawler file content", () => {
  it("public/llms.txt matches the approved file", () => {
    const buf = readFileSync("public/llms.txt");
    expect(createHash("sha256").update(buf).digest("hex")).toBe(
      "37a281939bd3d494d627943fe848ed1782e266b4ba751d551f177cf3e5fa17e4",
    );
    const text = buf.toString("utf8");
    expect(text).toContain("## About");
    expect(text).toContain("## Frequently Asked Questions");
  });

  it("robots points to the sitemap and sitemap lists only public marketing URLs", () => {
    expect(robots().sitemap).toBe("https://www.think5.ai/sitemap.xml");
    expect(sitemap().map((e) => e.url)).toEqual([
      "https://www.think5.ai/",
      "https://www.think5.ai/product",
      "https://www.think5.ai/recruitment",
      "https://www.think5.ai/ai-training",
      "https://www.think5.ai/about",
      "https://www.think5.ai/contact",
      "https://www.think5.ai/research",
      "https://www.think5.ai/auth/signup",
    ]);
  });
});
