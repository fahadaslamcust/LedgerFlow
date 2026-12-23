import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/session";
import { db } from "@/db";
import { expenses, receipts, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const MAX_FILE_SIZE = 5 * 1024 * 1024; 

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "application/pdf"]);

type ReceiptFile = {
  mime: "image/png" | "image/jpeg" | "application/pdf";
  ext: "png" | "jpg" | "pdf";
}

function detectMimeTypeByMagicNumber(buffer: Buffer): ReceiptFile | null {
  if (buffer.length < 4) {
    return null;
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: "image/png", ext: "png" };
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return { mime: "application/pdf", ext: "pdf" };
  }
  return null;
}

function sanitizeOriginalName(name: string): string {
  return name
    .split(/[\\/]/)
    .pop()!
    .replace(/\.\./g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 200) || "receipt";
}

const RECEIPT_STORAGE_DIR = join(
  process.env.RECEIPT_STORAGE_DIR ?? process.cwd(),
  "uploads",
  "receipts"
);

export async function POST(req: NextRequest,{ params }: { params: Promise<{ id: string }> }) {
  const cookieJar = await cookies();
  const userId = verifySessionToken(cookieJar.get(SESSION_COOKIE)?.value);
  if (!userId) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "User lacks authentication credentials" } });
  }
  const [currentUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, Number(userId)))
    .limit(1);
  if (!currentUser) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "User not found" } });
  }
  const idResult = (await params).id;
  const [existing] = await db
    .select()
    .from(expenses)
    .where(eq(expenses.id, Number(idResult)));
  if (!existing) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Expense not found" } });
  }
  if (existing.ownerId !== String(currentUser.id)) {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "You can only attach a receipt to your own expense" } }
    );
  }
  const formData = await req.formData();
  const file = formData.get("receipt");
  if (!file || file === "" || !(file instanceof File)) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "No receipt file provided" } });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: { code: "PAYLOAD_TOO_LARGE", message: "File exceeds 5 MB maximum size" } });// 413
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectMimeTypeByMagicNumber(buffer);
  if (!detected || !ALLOWED_MIME_TYPES.has(detected.mime)) {
    return NextResponse.json({ error: { code: "INVALID_FILE_SIGNATURE", message: "Unsupported file type. Allowed: PNG, JPEG, PDF" } });
  }
  const originalName = sanitizeOriginalName(file.name);
  const storageKey = `${randomUUID()}.${detected.ext}`;
  await fs.mkdir(RECEIPT_STORAGE_DIR, { recursive: true });
  await fs.writeFile(join(RECEIPT_STORAGE_DIR, storageKey), buffer);
  const [receipt] = await db
    .insert(receipts)
    .values({
      expenseId: String(existing.id),
      storageKey,
      originalName,
      mimeType: detected.mime,
      sizeBytes: buffer.length
    })
    .returning();
  return NextResponse.json(receipt);
}
