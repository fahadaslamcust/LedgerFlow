import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users} from "@/db/schema";
import { createSessionToken } from "@/session";
import { POST } from "@/app/api/expenses/route";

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

const createExpense = (expense_date: string) =>
  POST(
    new NextRequest(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount_cents: 9,
        currency: "USD",
        expense_date,
        vendor: "Test Vendor",
        category: "TRAVEL", 
        description: "LF-05 test"
      })
    })
  );
// change the 1st string in .each since this is tomorrow's date it may change in the future so the test may fail
describe("invalid dates", () => {
  it.each(["2026-12-23","2020-01-01","2026-02-30"])("rejected with 422 and field error", async (expense_date) => {
    const response = await createExpense(expense_date);
    const body = await response.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.fieldErrors.expense_date).toBeDefined();
    expect(body.error.fieldErrors.expense_date.length).toBeGreaterThan(0);
  });
});