import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSessionToken } from "@/session";
import { POST as importExpenses } from "@/app/api/expenses/import/route";

const session = vi.hoisted(() => ({ token: "" }));

vi.mock("@/db", async () => {
  const { drizzle } = await import("drizzle-orm/libsql");
  return { db: drizzle({ connection: { url: ":memory:" } }) };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: session.token }) }),
}));

const URL = "http://localhost/api/expenses/import";
const HEADER = ["expense_date", "vendor", "category", "amount", "currency", "description"];

function isoDaysAgo(days: number): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function toCsv(rows: string[][]): string {
  return [HEADER.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

function uploadCsv(csv: string) {
  const form = new FormData();
  form.append("file", new File([csv], "expenses.csv", { type: "text/csv" }));
  return new NextRequest(URL, { method: "POST", body: form });
}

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

describe("CSV partial failure", () => {
  it("imports the 8 valid rows and reports both bad rows with row + message", async () => {
    const rows = Array.from({ length: 10 }, (_, i) => [
      isoDaysAgo(i + 1),
      `Vendor ${i + 1}`,
      "TRAVEL",
      "900",                    
      "USD",
      `Imported row ${i + 1}`,
    ]);
    // header+ row[0] makes the actual number 5 or 8
    rows[3] = [isoDaysAgo(-1), "Future Vendor", "TRAVEL", "900", "USD", "Future dated expense"];
    rows[6] = [isoDaysAgo(6), "Bad Category Vendor", "PETS", "900", "USD", "Invalid category expense"];
    const res = await importExpenses(uploadCsv(toCsv(rows)));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.importedCount).toBe(8);

    const futureError = body.errors.find((e: any) => e.row === 5);
    expect(futureError).toBeDefined();
    expect(futureError.message).toBeTruthy();

    const categoryError = body.errors.find((e: any) => e.row === 8);
    expect(categoryError).toBeDefined();
    expect(categoryError.message).toBeTruthy();

  });
});
