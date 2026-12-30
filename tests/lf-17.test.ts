import { describe, it, expect,vi,beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { POST as importExpenses } from "@/app/api/expenses/import/route";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { users } from "@/db/schema";
import { createSessionToken } from "@/session";
const session = vi.hoisted(() => ({ token: "" }));

vi.mock("@/db", async () => {
  const { drizzle } = await import("drizzle-orm/libsql");
  return { db: drizzle({ connection: { url: ":memory:" } }) };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: session.token }) }),
}));
beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret";
  await db.run(sql`CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    department TEXT NOT NULL
  )`);
  await db.run(sql`CREATE TABLE expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id TEXT NOT NULL,
    department TEXT NOT NULL,
    expense_date TEXT NOT NULL,
    vendor TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL,
    usd_equivalent_cents INTEGER NOT NULL,
    status TEXT NOT NULL,
    rejection_reason TEXT,
    payment_ref TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
  )`);
  const [user] = await db
    .insert(users)
    .values({
      email: "importer@test.com",
      name: "import user",
      role: "EMPLOYEE",
      department: "Engineering",
    })
    .returning();
  session.token = createSessionToken(user.id);
});

const URL = "http://localhost/api/expenses/import";

function uploadCsv(csv: string) {
  const form = new FormData();
  form.append("file", new File([csv], "expenses.csv", { type: "text/csv" }));
  return new NextRequest(URL, { method: "POST", body: form });
}

describe("CSV empty file", () => {
  it("empty CSV is rejected", async () => {
    const body = await (await importExpenses(uploadCsv(""))).json();
    expect(body.error.code).toBe("INVALID_HEADERS");
    expect(body.error.message).toBeTruthy();
  });
});
