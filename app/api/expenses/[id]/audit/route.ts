import { sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { expenseAuditLogs, expenses, receipts, users } from "@/db/schema";
import { SESSION_COOKIE, verifySessionToken } from "@/session";

type Viewer = { id: number; role: "EMPLOYEE" | "MANAGER" | "FINANCE"; department: string };

async function getViewer(request: NextRequest): Promise<Viewer | null> {
  const userId = Number(verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value));
  if (!Number.isInteger(userId) || userId <= 0) return null;
  const [user] = await db
    .select({ id: users.id, role: users.role, department: users.department })
    .from(users)
    .where(sql`${users.id} = ${userId}`)
    .limit(1);
  return user ?? null;
}

function canViewAudit(viewer: Viewer, expense: { ownerId: string; department: string }) {
  if (viewer.role === "FINANCE") return true;
  if (Number(expense.ownerId) === Number(viewer.id)) return true;
  return viewer.role === "MANAGER" && expense.department === viewer.department;
}

function fail(status: number, message: string) {
  return NextResponse.json({ error: { message } }, { status });
}

export async function GET(request: NextRequest,context: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer(request);
  if (!viewer) return fail(401, "You are not logged in.");
  const id = Number((await context.params).id);
  const [expense] = await db
    .select({ ownerId: expenses.ownerId, department: expenses.department })
    .from(expenses)
    .where(sql`${expenses.id} = ${id}`)
    .limit(1);
  if (!expense) return fail(404, "Expense not found.");
  if (!canViewAudit(viewer, expense)) return fail(403, "You can't view this expense's history.");
  const auditLogs = await db
    .select({
      id: expenseAuditLogs.id,
      actorId: expenseAuditLogs.actorId,
      actorName: users.name,
      action: expenseAuditLogs.action,
      fromStatus: expenseAuditLogs.fromStatus,
      toStatus: expenseAuditLogs.toStatus,
      note: expenseAuditLogs.note,
      createdAt: expenseAuditLogs.createdAt,
    })
    .from(expenseAuditLogs)
    .leftJoin(users, sql`CAST(${expenseAuditLogs.actorId} AS INTEGER) = ${users.id}`)
    .where(sql`CAST(${expenseAuditLogs.expenseId} AS INTEGER) = ${id}`)
    .orderBy(expenseAuditLogs.createdAt, expenseAuditLogs.id);
  const [receipt] = await db
    .select({
      originalName: receipts.originalName,
      mimeType: receipts.mimeType,
      sizeBytes: receipts.sizeBytes,
      uploadedAt: receipts.uploadedAt,
    })
    .from(receipts)
    .where(sql`CAST(${receipts.expenseId} AS INTEGER) = ${id}`)
    .limit(1);
  return NextResponse.json({ data: { auditLogs, receipt: receipt ?? null } });
}
