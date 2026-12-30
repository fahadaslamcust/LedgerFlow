import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import { db } from "@/db";
import { expenses,users,expenseAuditLogs } from "@/db/schema";
import {eq} from "drizzle-orm";
import { reasonSchema } from "@/validation/reject";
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
    const body=await req.json();
    const check=reasonSchema.safeParse(body);
    if(!check.success){
    return NextResponse.json({ error: { code:"VALIDATION_ERROR", message:"Reason is invalid", fieldErrors:check.error.flatten().fieldErrors } });
    }
    if (currentUser.role!=="MANAGER") {
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"You are not authorized to reject a submitted expense" } });
    }
    if (existing.ownerId === String(currentUser.id)){
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"A manager is not allowed to reject their own submitted expense" } });
    }
    if(["DRAFT", "APPROVED", "REIMBURSED","REJECTED"].includes(existing.status)){
        return NextResponse.json({ error: { code: "CONFLICT", message:"This expense cannot be rejected", currentState:{status: existing.status}}});
    }
    const [updated] = await db
        .update(expenses)
        .set({
          status:"REJECTED",
          rejectionReason:check.data.reason
        })
        .where(eq(expenses.id, existing.id))
        .returning();
    await db.insert(expenseAuditLogs).values({
            expenseId: String(existing.id),
            actorId: String(currentUser.id),
            action: "reject expense",
            fromStatus: existing.status,
            toStatus: updated.status
        });
    return NextResponse.json(updated);
}