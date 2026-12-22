import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users, expenses } from "@/db/schema";
import { createSessionToken } from "@/session";
import { GET, POST } from "@/app/api/expenses/route";

const session = vi.hoisted(() => ({ token: "" }));

vi.mock("@/db", async () => {
  const { drizzle } = await import("drizzle-orm/libsql");
  return { db: drizzle({ connection: { url: ":memory:" } }) };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: session.token }) }),
}));

const URL = "http://localhost/api/expenses";

beforeAll(async () => {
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
    .values({ email: "employee@test.com", name: "test user", role: "EMPLOYEE", department: "Engineering" })
    .returning();
  process.env.SESSION_SECRET = "test-secret";
  session.token = createSessionToken(user.id);
});

const createExpense = (amount_cents: number) =>
  POST(
    new NextRequest(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount_cents,
        currency: "USD",
        expense_date: "2026-12-01",
        vendor: "Test Vendor",
        category: "TRAVEL", 
        description: "LF-01 precision test"
      })
    })
  );

describe("floating-point precision", () => {
  it("stores 1999 and 1 cents and totals exactly $20.00", async () => {
    for (const cents of [1999, 1]) {
      const res = await createExpense(cents);
      expect(res.status, await res.clone().text()).toBe(201);
    }
    const rows = await db.select().from(expenses).orderBy(expenses.id);
    expect(rows.map((r) => r.amountCents)).toEqual([1999, 1]);
    expect(rows.map((r) => r.usdEquivalentCents)).toEqual([19.99, 0.01]);
    const body = await (await GET(new NextRequest(URL))).json();
    const draft = body.kpis.byStatus.find((k: { status: string }) => k.status === "DRAFT");
    expect(draft.totalAmountCents).toBe(20);
  });
});