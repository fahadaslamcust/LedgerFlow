import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users, expenses} from "@/db/schema";
import { createSessionToken } from "@/session";
import { POST as reimburse } from "@/app/api/expenses/[id]/reimburse/route";

const session = vi.hoisted(() => ({ token: "" }));

vi.mock("@/db", async () => {
  const { drizzle } = await import("drizzle-orm/libsql");
  return { db: drizzle({ connection: { url: ":memory:" } }) };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: session.token }) })
}));

let expenseId: number;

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
  await db.run(sql`CREATE TABLE expense_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    expense_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT NOT NULL,
    note TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )`);

  const [employee] = await db
    .insert(users)
    .values({ email: "employee@test.com", name: "test user", role: "EMPLOYEE", department: "Engineering" })
    .returning();

  const [expense] = await db
    .insert(expenses)
    .values({
      ownerId: String(employee.id),
      department: "Engineering",
      expenseDate: "2026-12-01",
      vendor: "test vendor",
      category: "TRAVEL",
      description: "LF-12",
      amountCents: 1000,
      currency: "USD",
      usdEquivalentCents: 1000,
      status: "APPROVED"
    })
    .returning();

  expenseId = expense.id;
  process.env.SESSION_SECRET = "test-secret";
  session.token = createSessionToken(employee.id);
});

const callReimburse = (id: number, body: unknown) =>
  reimburse(
    new NextRequest(`http://localhost/api/expenses/${id}/reimburse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
    { params: Promise.resolve({ id: String(id) }) }
  );

describe("role bypass via direct API", () => {
  it("EMPLOYEE calling reimburse directly is rejected with FORBIDDEN", async () => {
    const res = await callReimburse(expenseId, { payment_ref: "PAY-123" });
    const body = await res.json();
    expect(body.error.code).toBe("FORBIDDEN");
  });
});
