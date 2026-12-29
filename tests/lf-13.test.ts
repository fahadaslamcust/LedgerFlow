import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, expenses,expenseAuditLogs } from "@/db/schema";
import { createSessionToken } from "@/session";
import { POST as approve } from "@/app/api/expenses/[id]/approve/route";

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
  await db.run(sql`CREATE TABLE expense_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    expense_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    note TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )`);
});

describe("Concurrent double-approval", () => {
  it("lets exactly one request win and writes one audit entry", async () => {
    const [manager] = await db
      .insert(users)
      .values({ email: "manager@test.com", name: "manager", role: "MANAGER", department: "Engineering" })
      .returning();
    session.token = createSessionToken(manager.id);

    const [expense] = await db
      .insert(expenses)
      .values({
        ownerId: "999",
        department: "Engineering",
        expenseDate: "2026-12-01",
        vendor: "test vendor",
        category: "TRAVEL",
        description: "LF-13",
        amountCents: 5000,
        currency: "USD",
        usdEquivalentCents: 5000,
        status: "SUBMITTED",
      })
      .returning();

    const send = () =>
      approve(
        new NextRequest(`http://localhost/api/expenses/${expense.id}/approve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ version: expense.version }),
        }),
        { params: Promise.resolve({ id: String(expense.id) }) },
      );

    const batch = vi.spyOn(db, "batch");
    const responses = await Promise.all([send(), send()]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    const loser = responses.find((r) => r.status === 409)!;
    expect((await loser.json()).error.code).toBe("CONFLICT");
    expect(batch).toHaveBeenCalledTimes(2);
     const logs = await db
      .select()
      .from(expenseAuditLogs)
      .where(eq(expenseAuditLogs.expenseId, String(expense.id)));
    expect(logs).toHaveLength(1);
  });
});
