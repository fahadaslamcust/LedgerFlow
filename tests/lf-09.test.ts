import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { resolve, sep, basename, dirname } from "node:path";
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

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const STORAGE_DIR = resolve(process.cwd(), "uploads", "receipts");

describe("path traversal filename", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    select
      .mockReturnValueOnce(query([{ id: 1 }]))
      .mockReturnValueOnce(query([{ id: 1, ownerId: "1" }]));
    insert.mockReturnValue({
      values: (v: Record<string, unknown>) => ({ returning: async () => [{ id: 1, ...v }] }),
    });
  });

  it("stores ../../evil.png under a UUID key inside the upload directory", async () => {
    const form = new FormData();
    form.append("receipt", new File([PNG], "../../evil.png", { type: "image/png" }));

    const req = new NextRequest("http://localhost/api/expenses/1/receipt", {
      method: "POST",
      body: form,
    });
    const res = await POST(req, { params: Promise.resolve({ id: "1" }) });
    const body = await res.json();

    expect(writeFile).toHaveBeenCalledTimes(1);
    const [writtenPath] = writeFile.mock.calls[0] as [string, Buffer];

    expect(dirname(writtenPath)).toBe(STORAGE_DIR);
    expect(resolve(writtenPath).startsWith(STORAGE_DIR + sep)).toBe(true);
    expect(writtenPath).not.toContain("..");

    expect(basename(writtenPath)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/
    );
    expect(body.storageKey).toBe(basename(writtenPath));
    expect(body.storageKey).not.toContain("/");

    expect(body.originalName).toBe("evil.png");
    expect(body.mimeType).toBe("image/png");
  });
});
