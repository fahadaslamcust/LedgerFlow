import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import Papa from "papaparse";
import { db } from "@/db";
import { expenses, users } from "@/db/schema";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import { createExpenseSchema, calculateUsdEquivalentCents } from "@/validation/create";
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_DATA_ROWS = 200;
const REQUIRED_HEADERS = [
  "expense_date",
  "vendor",
  "category",
  "amount",
  "currency",
  "description"
] as const;
type Header = (typeof REQUIRED_HEADERS)[number];
type RowError = { row: number; field: string; message: string };
function fail( code: string, message: string ) {
  return NextResponse.json({ error: { code, message } });
}
export async function POST(req: NextRequest) {
  const cookieJar = await cookies();
  const userId = verifySessionToken(cookieJar.get(SESSION_COOKIE)?.value);
  if (!userId) {
    return fail( "UNAUTHENTICATED", "User lacks authentication credentials");
  }
  const [currentUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, Number(userId)))
    .limit(1);
  if (!currentUser) return fail( "UNAUTHENTICATED", "User not found");
  if (Number(req.headers.get("content-length")) > MAX_FILE_BYTES + 10_240) { // reject before parsing the upload
    return fail( "PAYLOAD_TOO_LARGE", "File must not exceed 1 MB");
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return fail( "BAD_REQUEST", 'Send multipart/form-data with a CSV in the "file" field');
  }
  if (file.size > MAX_FILE_BYTES) {
    return fail( "PAYLOAD_TOO_LARGE", "File must not exceed 1 MB");
  }
  const text = (await file.text()).replace(/^\uFEFF/, "");
  const parsed = Papa.parse<string[]>(text, { delimiter: "," });
  if (parsed.errors.length > 0) {
    return fail( "BAD_REQUEST", `Malformed CSV: ${parsed.errors[0].message}`);
  }
  const [headerRow = [], ...records] = parsed.data;
  const headers = headerRow.map((h) => h.trim());
  const headersValid =
    headers.length === REQUIRED_HEADERS.length &&
    REQUIRED_HEADERS.every((h) => headers.includes(h));
  if (!headersValid) {
    return fail( "INVALID_HEADERS", `Required columns: ${REQUIRED_HEADERS.join(",")}`);
  }
  const rows = records
    .map((cells, i) => ({ cells, row: i + 2 }))
    .filter(({ cells }) => cells.some((c) => c.trim() !== ""));
  if (rows.length > MAX_DATA_ROWS) {
    return fail("TOO_MANY_ROWS", `Maximum ${MAX_DATA_ROWS} data rows`);
  }
  const errors: RowError[] = [];
  const values: (typeof expenses.$inferInsert)[] = [];
  let failedCount = 0;
  for (const { cells, row } of rows) {
    if (cells.length !== headers.length) {
      errors.push({
        row,
        field: "row",
        message: `Expected ${headers.length} columns, got ${cells.length}`
      });
      failedCount++;
      continue;
    }
    const record = Object.fromEntries(headers.map((h, i) => [h, cells[i].trim()])) as Record<Header, string>;
    const { amount, ...rest } = record;
    const cents = amount === "" ? NaN : Number(amount);
    const result = createExpenseSchema.safeParse({ ...rest, amount_cents: cents });
    if (!result.success) {
      for (const issue of result.error.issues) {
            const field = String(issue.path[0] ?? "row");
            errors.push({
                row,
                field: field === "amount_cents" ? "amount" : field,
                message: issue.message
            });
       }
      failedCount++;
      continue;
    }
    const data = result.data;
    values.push({
      ownerId: String(currentUser.id),
      department: currentUser.department,
      expenseDate: data.expense_date,
      vendor: data.vendor,
      category: data.category,
      description: data.description,
      amountCents: data.amount_cents,
      currency: data.currency,
      usdEquivalentCents: calculateUsdEquivalentCents(data.amount_cents, data.currency),
      status: "DRAFT"
    });
  }
  if (values.length > 0) await db.insert(expenses).values(values);
  return NextResponse.json(
    {
      totalRows: rows.length,
      importedCount: values.length,
      failedCount,
      errors
    }
  );
}