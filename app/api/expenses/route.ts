import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { expenses, users } from "@/db/schema";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import { parseExpenseListQuery } from "@/validation/expenses";
import { createExpenseSchema,calculateUsdEquivalentCents } from "@/validation/create";
export async function POST(req: NextRequest) {
  const cookieJar = await cookies();
  const sessionToken = cookieJar.get(SESSION_COOKIE)?.value;
  const userId = verifySessionToken(sessionToken);
  if (!userId) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message:"User lacks authentication credentials" } });
  }
  const [currentUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, Number(userId)))
    .limit(1);
  if (!currentUser) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message:"User not found" } });
  }
  const body = await req.json();
  const parseResult = createExpenseSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
       { error: { code:"VALIDATION_ERROR", message:"Input is malformed", fieldErrors:parseResult.error.flatten().fieldErrors } } 
    );
  }
  const data = parseResult.data;
  const usdEquivalentCents = calculateUsdEquivalentCents(data.amount_cents,data.currency);
  const [expense] = await db
    .insert(expenses)
    .values({
      ownerId: String(currentUser.id),
      department: currentUser.department,
      expenseDate: data.expense_date,
      vendor: data.vendor,
      category: data.category,
      description: data.description,
      amountCents: data.amount_cents,
      currency: data.currency,
      usdEquivalentCents,
      status: "DRAFT"
    })
    .returning();
  return NextResponse.json({ data: expense }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const cookieJar = await cookies();
  const sessionToken = cookieJar.get(SESSION_COOKIE)?.value;
  const userId = verifySessionToken(sessionToken);
  if (!userId) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message:"User lacks authentication credentials" } });
  }
  const [currentUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, Number(userId)))
    .limit(1);
  if (!currentUser) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message:"User not found" } });
  }
  const result = parseExpenseListQuery(req.nextUrl);
 if (!result.success) {
  return NextResponse.json( { error: { code:"BAD_REQUEST", message:"Input is malformed", logs:result.error.flatten() } });
 }
 const query = result.data;
  const conditions = [];
  if (currentUser.role === "EMPLOYEE") {
    conditions.push(eq(expenses.ownerId, String(currentUser.id)));
  } else if (currentUser.role === "MANAGER") {
    conditions.push(eq(expenses.department, currentUser.department));
  } // FINANCE can view all expenses across all departments
  if (query.status) {
    conditions.push(eq(expenses.status, query.status));
  }
  if (query.category) {
    conditions.push(eq(expenses.category, query.category));
  }
  if (query.department && currentUser.role === "FINANCE") {
    conditions.push(eq(expenses.department, query.department));
  }
  if (query.search) {
    conditions.push(
      sql`(${expenses.vendor} ILIKE ${`%${query.search}%`} OR ${expenses.description} ILIKE ${`%${query.search}%`})`
    );
  }
  if (query.currency) {
    conditions.push(eq(expenses.currency, query.currency));
  }
  if (query.dateFrom) {
    conditions.push(sql`${expenses.expenseDate} >= ${query.dateFrom}`);
  }
  if (query.dateTo) {
    conditions.push(sql`${expenses.expenseDate} <= ${query.dateTo}`);
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const sortColumn = expenses[query.sortBy];
  const orderFn = query.sortOrder === "asc" ? asc : desc;
  const offset = (query.page - 1) * query.limit;
  const [items, totalCountResult, kpisResult] = await Promise.all([
    db
      .select()
      .from(expenses)
      .where(whereClause)
      .orderBy(orderFn(sortColumn))
      .limit(query.limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(expenses)
      .where(whereClause),
    db
      .select({
        totalAmountCents: sql<number>`COALESCE(sum(${expenses.usdEquivalentCents}), 0)`,
        count: sql<number>`count(*)`,
        status: expenses.status,
      })
      .from(expenses)
      .where(whereClause)
      .groupBy(expenses.status),
  ]);
  const total = Number(totalCountResult[0]?.count ?? 0);
  return NextResponse.json({
    data: items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
    kpis: {
      byStatus: kpisResult,
    },
    currentUser: {
    id: currentUser.id,
    role: currentUser.role,
    department: currentUser.department,
   }
  });
}