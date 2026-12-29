import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import { db } from "@/db";
import { expenses,users,expenseAuditLogs } from "@/db/schema";
import {eq,and,sql} from "drizzle-orm";
import { z } from "zod";
const bodySchema = z.object({ version: z.number().int().positive().optional() });
// req is not used in the function but it is passed because next js expects this function to have 2 arguments
export async function POST(req: NextRequest,{ params }: { params: Promise<{ id: string }> }) {
    const cookieJar = await cookies();
    const userId = verifySessionToken(cookieJar.get(SESSION_COOKIE)?.value);
    if (!userId) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message:"User lacks authentication credentials" } });
    }
    const [currentUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, Number(userId)))
    const idResult = (await params).id;
    const [existing] = await db
        .select()
        .from(expenses)
        .where(eq(expenses.id, Number(idResult)))
    if (currentUser.role!=="MANAGER") {
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"You are not authorized to approve a submitted expense" } });
    }
    if (existing.ownerId === String(currentUser.id)){
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"A manager is not allowed to approve their own submitted expense" } });
    }
    if(["DRAFT", "APPROVED", "REIMBURSED","REJECTED"].includes(existing.status)){
        return NextResponse.json({ error: { code: "CONFLICT", message:"This expense cannot be approved", currentState:{status: existing.status}}});
    }
    const body = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!body.success)
        return NextResponse.json({ error: { code: "VALIDATION_ERROR", message:"Invalid version" } })
    const version = body.data.version ?? existing.version;
    const stillPending = and(
        eq(expenses.id, Number(idResult)),
        eq(expenses.version, version),
        eq(expenses.status, "SUBMITTED"),
    );
    const [, updatedRows] = await db.batch([
    db.run(sql`
      INSERT INTO ${expenseAuditLogs} (expense_id, actor_id, action, from_status, to_status)
      SELECT ${String(idResult)}, ${String(currentUser.id)}, 'approve expense', 'SUBMITTED', 'APPROVED'
      FROM ${expenses} WHERE ${stillPending}
    `),
    db.update(expenses).set({ status: "APPROVED" }).where(stillPending).returning(),
  ]);

  if (updatedRows.length === 0) {
    return NextResponse.json({ error: { code: "CONFLICT", message:"This expense was changed by another request"}},{status:409});
  }
  return NextResponse.json(updatedRows[0]);
}