import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/expenses/[id]/receipt/route";
const { select, insert, writeFile } = vi.hoisted(() => ({
  select: vi.fn(),
  insert: vi.fn(),
  writeFile: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "token" }) }),
}));
vi.mock("@/session", () => ({
  SESSION_COOKIE: "session",
  verifySessionToken: () => "1",
}));
vi.mock("@/db", () => ({ db: { select, insert } }));
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  const promises = { ...actual.promises, mkdir: vi.fn(), writeFile };
  return { ...actual, default: { ...actual, promises }, promises };
});
function query(rows: unknown[]) {
  const result = Object.assign(Promise.resolve(rows), { limit: async () => rows });
  return { from: () => ({ where: () => result }) };
}
describe("spoofed file extension", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    select
      .mockReturnValueOnce(query([{ id: 1 }]))     
      .mockReturnValueOnce(query([{ id: 1, ownerId: "1" }]));
  });
  it("rejects renamed receipt.pdf", async () => {
    const form = new FormData();
    // the contents of a .txt file are wrapped in a pdf file
    form.append("receipt", new File(["just plain text"], "receipt.pdf", { type: "application/pdf" }));
    const req = new NextRequest("http://localhost/api/expenses/1/receipt", {
      method: "POST",
      body: form
    });
    const res = await POST(req, { params: Promise.resolve({ id: "1" }) });
    const body = await res.json();
    expect(body.error.code).toBe("INVALID_FILE_SIGNATURE");
    expect(writeFile).not.toHaveBeenCalled(); // upload does not happen
  });
});