import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getToken = vi.fn();
const checkRateLimit = vi.fn();
vi.mock("next-auth/jwt", () => ({ getToken }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit,
}));

describe("API authorization proxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimit.mockResolvedValue({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000, available: true });
  });

  it("returns 401 for anonymous access to previously unprotected APIs", async () => {
    getToken.mockResolvedValue(null);
    const { proxy } = await import("./proxy");
    const response = await proxy(new NextRequest("http://localhost/api/admin/dashboard"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Authentication required" });
  });

  it("refuses imports and extraction on the live site, but not reads", async () => {
    getToken.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
    const { proxy } = await import("./proxy");
    const write = await proxy(new NextRequest("http://localhost/api/admin/books/b1/ingestions/r1/extract-questions", { method: "POST" }));
    expect(write.status).toBe(409);
    await expect(write.json()).resolves.toMatchObject({ code: "IMPORTS_ON_STAGING" });
    const read = await proxy(new NextRequest("http://localhost/api/admin/books"));
    expect(read.status).toBe(200);
  });

  it("allows imports and extraction on the staging site", async () => {
    vi.stubEnv("CONTENT_ROLE", "staging");
    try {
      getToken.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
      const { proxy } = await import("./proxy");
      const write = await proxy(new NextRequest("http://localhost/api/admin/books", { method: "POST" }));
      expect(write.status).toBe(200);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("returns 403 for cross-role access", async () => {
    getToken.mockResolvedValue({ id: "student-1", role: "STUDENT" });
    const { proxy } = await import("./proxy");
    const response = await proxy(new NextRequest("http://localhost/api/teacher/tests"));

    expect(response.status).toBe(403);
  });

  it.each([
    ["ADMIN", "/api/admin/stats"],
    ["TEACHER", "/api/teacher/batches"],
    ["STUDENT", "/api/student/tests/assigned"],
    ["PARENT", "/api/parent/dashboard"],
  ])("allows %s through its API namespace", async (role, path) => {
    getToken.mockResolvedValue({ id: `${role.toLowerCase()}-1`, role });
    const { proxy } = await import("./proxy");
    const response = await proxy(new NextRequest(`http://localhost${path}`));

    expect(response.status).toBe(200);
  });

  it("keeps registration and public site content accessible", async () => {
    getToken.mockResolvedValue(null);
    const { proxy } = await import("./proxy");

    expect((await proxy(new NextRequest("http://localhost/api/auth/register"))).status).toBe(200);
    expect((await proxy(new NextRequest("http://localhost/api/site-page/home"))).status).toBe(200);
  });

  it("returns 429 when the distributed limit is exceeded", async () => {
    getToken.mockResolvedValue({ id: "student-1", role: "STUDENT" });
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetAt: Date.now() + 30_000, available: true });
    const { proxy } = await import("./proxy");
    const response = await proxy(new NextRequest("http://localhost/api/student/report"));

    expect(response.status).toBe(429);
    expect(response.headers.get("X-RateLimit-Remaining")).toBe("0");
  });

  it.each([
    ["/api/student/practice/generate", "ai"],
    ["/api/student/practice/hint", "ai"],
    ["/api/student/practice/worksheet-solve", "ai"],
    ["/api/student/practice/next", "general"],
    ["/api/student/practice/submit", "general"],
    ["/api/student/practice/mistakes", "general"],
    ["/api/student/doubt-buddy/ask", "ai"],
  ])("rate-limits %s on the %s tier (model calls are scarce, plain reads and writes are not)", async (path, tier) => {
    getToken.mockResolvedValue({ id: "student-1", role: "STUDENT" });
    const { proxy } = await import("./proxy");
    await proxy(new NextRequest(`http://localhost${path}`));
    expect(checkRateLimit).toHaveBeenCalledWith("user:student-1", tier);
  });

  it("rate-limits the public enquiry form per address, like sign-up", async () => {
    getToken.mockResolvedValue(null);
    const { proxy } = await import("./proxy");
    await proxy(new NextRequest("http://localhost/api/enquiries", { method: "POST", headers: { "cf-connecting-ip": "203.0.113.9" } }));
    expect(checkRateLimit).toHaveBeenCalledWith("ip:203.0.113.9", "auth");
  });

  it("fails safely when protection is unavailable for authentication", async () => {
    vi.stubEnv("NODE_ENV", "production");
    getToken.mockResolvedValue(null);
    checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5, resetAt: Date.now(), available: false });
    const { proxy } = await import("./proxy");
    const response = await proxy(new NextRequest("http://localhost/api/auth/register", { method: "POST" }));

    expect(response.status).toBe(503);
    vi.unstubAllEnvs();
  });
});
