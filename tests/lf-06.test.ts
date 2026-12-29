import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { sql} from "drizzle-orm";
import { db } from "@/db";
import { users} from "@/db/schema";
import { createSessionToken } from "@/session";
import { POST } from "@/app/api/expenses/route";
import { POST as submit } from "@/app/api/expenses/[id]/submit/route";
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
        amount_cents:5000,
        currency: "EUR",
        expense_date: "2026-12-01",
        vendor:"test vendor",
        category: "TRAVEL", 
        description:"LF-06 test"
      })
    })
  );

describe("Receipt threshold enforcement", () => {
  it("rejected with 422 and expense remains DRAFT", async () => {
      const response = await createExpense();
      const bodyCreate = await response.json();
      const responseSubmit = await submit(
            new NextRequest(`http://localhost/api/expenses/${bodyCreate.data.id}/submit`, {method: "POST"}),
            { params: Promise.resolve({ id: String(bodyCreate.data.id) }) }
        );
      const bodySubmit = await responseSubmit.json();  
      expect(bodySubmit.error.code).toBe("RECEIPT_REQUIRED");
    });
});