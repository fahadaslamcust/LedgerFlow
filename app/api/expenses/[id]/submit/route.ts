import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import { db } from "@/db";
import { expenses,users,expenseAuditLogs } from "@/db/schema";
import {eq} from "drizzle-orm";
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
    if (existing.ownerId !== String(currentUser.id)) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"You can only submit your own draft" } });
    }
    if(["SUBMITTED", "APPROVED", "REIMBURSED"].includes(existing.status)){
        return NextResponse.json({ error: { code: "CONFLICT", message:"The status of expense is not in draft", currentState:{status: existing.status}}});
    }
    if(existing.usdEquivalentCents>= 5000){
        return NextResponse.json({ error:
            { code: "RECEIPT_REQUIRED",
               message:"Any expense with $50 or more cannot be submitted without an attached valid receipt " 
            }},
            { status: 422 })
    }
    const [updated] = await db
        .update(expenses)
        .set({
          status:"SUBMITTED"
        })
        .where(eq(expenses.id, existing.id))
        .returning();
    await db.insert(expenseAuditLogs).values({
        expenseId: String(existing.id),
        actorId: String(currentUser.id),
        action: "submit expense",
        fromStatus: existing.status,
        toStatus: updated.status
    });
      return NextResponse.json(updated);
}