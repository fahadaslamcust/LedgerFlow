import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createSessionToken } from "@/session";
import { DELETE } from "@/app/api/expenses/[id]/route";

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  delete: vi.fn(),
  cookieGet: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({ limit: mocks.limit }),
      }),
    }),
    delete: mocks.delete
  }
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.cookieGet })
}));

const userA = { id: 1 };
const userB = { id: 2 };
const draftOfUserB = { id: 10, ownerId: String(userB.id), status: "DRAFT" };

describe("Horizontal privilege escalation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("SESSION_SECRET", "test-secret");
  });
  it("returns FORBIDDEN when user A deletes user B's DRAFT expense", async () => {//403
    mocks.cookieGet.mockReturnValue({ value: createSessionToken(userA.id) });
    mocks.limit
      .mockResolvedValueOnce([userA])
      .mockResolvedValueOnce([draftOfUserB]);
    const req = new NextRequest(
      `http://localhost/api/expenses/${draftOfUserB.id}`,
      { method: "DELETE" },
    );
    const res = await DELETE(req, {
      params: Promise.resolve({ id: String(draftOfUserB.id) }),
    });
    const body = await res.json();
    expect(body.error.code).toBe("FORBIDDEN");
  });
});