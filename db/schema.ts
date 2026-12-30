import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
export const ROLES = ["EMPLOYEE", "MANAGER", "FINANCE"] as const;
const timestamp = (name: string) => integer(name, { mode: "timestamp" }).notNull().default(sql`(unixepoch())`);

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    role: text("role", { enum: ROLES }).notNull(),
    department: text("department").notNull(),
  }
);

export const expenses = sqliteTable(
  "expenses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ownerId: text("owner_id").notNull().references(() => users.id),
    department: text("department").notNull(),
    expenseDate: text("expense_date").notNull(), 
    vendor: text("vendor").notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull(),
    usdEquivalentCents: integer("usd_equivalent_cents").notNull(),
    status: text("status").notNull(),
    rejectionReason: text("rejection_reason"),
    paymentRef: text("payment_ref"),
    version: integer("version").notNull().default(1).$onUpdateFn(() => sql`version + 1`),
    createdAt: timestamp("created_at"),
    updatedAt: timestamp("updated_at").$onUpdateFn(() => new Date())
  }
);

export const receipts = sqliteTable("receipts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  expenseId: text("expense_id").notNull().unique().references(() => expenses.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull().$defaultFn(() => crypto.randomUUID()),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  uploadedAt: timestamp("uploaded_at"),
});

export const expenseAuditLogs = sqliteTable(
  "expense_audit_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    expenseId: text("expense_id").notNull().references(() => expenses.id,{ onDelete: "cascade" }),
    actorId: text("actor_id").notNull(),
    action: text("action").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    note: text("note"),
    createdAt: timestamp("created_at"),
  }
);