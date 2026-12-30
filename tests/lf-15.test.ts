import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users} from "@/db/schema";
import { createSessionToken } from "@/session";
import { POST } from "@/app/api/expenses/route";
import {POST as reject} from "@/app/api/expenses/[id]/reject/route"
const session = vi.hoisted(() => ({ token: "" }));

vi.mock("@/db", async () => {
  const { drizzle } = await import("drizzle-orm/libsql");
  return { db: drizzle({ connection: { url: ":memory:" } }) };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: session.token }) })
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

const createExpense = () =>
  POST(
    new NextRequest(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount_cents: 9,
        currency: "USD",
        expense_date:"2026-09-09",
        vendor: "Test Vendor",
        category: "TRAVEL", 
        description: "LF-15"
      })
    })
  );
describe("Rejection with invalid reason", () => {
  it("returns 422 VALIDATION_ERROR", async () => {
    const createRes = await createExpense();
    const { data: expense } = await createRes.json();
    const res = await reject(
      new NextRequest(`${URL}/${expense.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "no" }),
      }),
      { params: Promise.resolve({ id: String(expense.id) }) }
    );
    const body = await res.json();     
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });
});
