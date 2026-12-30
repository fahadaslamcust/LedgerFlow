import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {eq} from "drizzle-orm";
import { db } from "@/db";
import { expenses, users } from "@/db/schema";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import {calculateUsdEquivalentCents,SUPPORTED_CURRENCIES } from "@/validation/create";
import {expenseIdSchema,updateExpenseSchema} from "@/validation/edit"
export async function PATCH(req: NextRequest,{ params }: { params: Promise<{ id: string }> }) {
  const cookieJar = await cookies();
  const userId = verifySessionToken(cookieJar.get(SESSION_COOKIE)?.value);
  if (!userId) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message:"User lacks authentication credentials" } });
  }
  const [currentUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, Number(userId)))
    .limit(1);
  if (!currentUser) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message:"User lacks authentication credentials" } });
  }
  const idResult = expenseIdSchema.safeParse((await params).id);
  if (!idResult.success) {
    return NextResponse.json( { error: { code:"BAD_REQUEST", message:"The provided id is not a valid integer", logs:idResult.error.flatten() } });
  }
  const [existing] = await db
    .select()
    .from(expenses)
    .where(eq(expenses.id, idResult.data))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message:"Expense not found" } });
  }
  if (existing.ownerId !== String(currentUser.id)) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"You can edit your own expense only" } });
  }
  if (existing.status !== "DRAFT") {
    return NextResponse.json({ error: { code: "CONFLICT", message:"Only DRAFT expenses can be edited. Please refresh this page", currentState:{status: existing.status}}});
  }
  const body = await req.json().catch(() => null);
  const parseResult = updateExpenseSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json( { error: { code:"BAD_REQUEST", message:"Input is malformed", logs:parseResult.error.flatten() } });
  }
  const data = parseResult.data;
  const amountCents = data.amount_cents ?? existing.amountCents;
  const currency = data.currency ?? (existing.currency as (typeof SUPPORTED_CURRENCIES)[number]);
  const [updated] = await db
    .update(expenses)
    .set({
      expenseDate: data.expense_date,
      vendor: data.vendor,
      category: data.category,
      description: data.description,
      amountCents,
      currency,
      usdEquivalentCents: calculateUsdEquivalentCents(amountCents, currency)
    })
    .where(eq(expenses.id, existing.id))
    .returning();
  return NextResponse.json(updated);
}
// req is not used in the function but it is passed because next js expects this function to have 2 arguments
export async function DELETE( req: NextRequest,{ params }: { params: Promise<{ id: string }> }) {
  const cookieJar = await cookies();
  const userId = verifySessionToken(cookieJar.get(SESSION_COOKIE)?.value);
  if (!userId) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message:"User lacks authentication credentials" } });
  }
  const [currentUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, Number(userId)))
    .limit(1);
  if (!currentUser) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message:"User lacks authentication credentials" } });
  }
  const idParam=(await params).id
  const [existing] = await db
    .select()
    .from(expenses)
    .where(eq(expenses.id, Number(idParam)))
    .limit(1);
  if (existing.ownerId !== String(currentUser.id)) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"You can delete your own expense only" } });
  }
  if (existing.status !== "DRAFT") {
    return NextResponse.json({ error: { code: "CONFLICT", message:"Only DRAFT expenses can be deleted", currentState:{status: existing.status}}});
  }
  const deleted =await db.delete(expenses).where(eq(expenses.id, Number(idParam)))
  return NextResponse.json(deleted)
}