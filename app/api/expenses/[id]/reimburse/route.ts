import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import { db } from "@/db";
import { expenses,users,expenseAuditLogs } from "@/db/schema";
import {eq} from "drizzle-orm";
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
    let body;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({
                error: {
                    code: "BAD_REQUEST",
                    message: "Request body must contain valid JSON"
                }
            }
        );
    }
    if(!body.payment_ref){
        return NextResponse.json({error: {code: "BAD_REQUEST",message: "Input must have payment_ref"}})
    }
    if (currentUser.role!=="FINANCE"){
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"You are not authorized to reimburse an expense" } });
    }
    if(["DRAFT", "REJECTED", "REIMBURSED","SUBMITTED"].includes(existing.status)){
        return NextResponse.json({ error: { code: "CONFLICT", message:"This expense cannot be reimbursed", currentState:{status: existing.status}}});
    }
    const [updated] = await db
        .update(expenses)
        .set({
          status:"REIMBURSED",
          paymentRef:body.payment_ref
        })
        .where(eq(expenses.id, existing.id))
        .returning();
    await db.insert(expenseAuditLogs).values({
        expenseId: String(existing.id),
        actorId: String(currentUser.id),
        action: "reimburse expense",
        fromStatus: existing.status,
        toStatus: updated.status
    });
    return NextResponse.json(updated);
}