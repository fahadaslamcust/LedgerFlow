import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  createSessionToken,
} from "@/session";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: "malformed_json", message: "Input is not valid JSON" } });//400
  }
  const email = (body as { email?: unknown })?.email;
  if (typeof email !== "string" || email.length === 0) {
    return NextResponse.json({ error: { code: "malformed_json", message: "Input is not valid JSON" } });
  }
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (!user) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "User not found" } }); //404
  }
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return NextResponse.json({ id: user.id, role: user.role, name: user.name, department: user.department });
}