import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import { db } from "@/db";
import { expenses,users } from "@/db/schema";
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
    if (existing.ownerId !== String(currentUser.id)){
    return NextResponse.json({ error: { code: "FORBIDDEN", message:"You cannot reopen someone else's expense" } });
    }
    if(["DRAFT", "APPROVED", "REIMBURSED","SUBMITTED"].includes(existing.status)){
        return NextResponse.json({ error: { code: "CONFLICT", message:"This expense cannot be reopened", currentState:{status: existing.status}}});
    }
    const [updated] = await db
        .update(expenses)
        .set({
          status:"DRAFT"
        })
        .where(eq(expenses.id, existing.id))
        .returning();
    return NextResponse.json(updated);
}