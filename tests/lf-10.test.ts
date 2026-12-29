import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { expenses, users } from "@/db/schema";
import { POST as submit } from "@/app/api/expenses/[id]/submit/route";
import { POST as approve } from "@/app/api/expenses/[id]/approve/route";

const state = vi.hoisted(() => ({
    user: { id: 1, role: "MANAGER" },
    expense: { id: 10, ownerId: "1", status: "DRAFT", usdEquivalentCents: 2000 },
    auditLogs: [] as { action: string }[],
}));

vi.mock("next/headers", () => ({
    cookies: async () => ({ get: () => ({ value: "test-token" }) }),
}));

vi.mock("@/session", () => ({
    SESSION_COOKIE: "session",
    verifySessionToken: () => String(state.user.id),
}));

vi.mock("@/db", () => ({
    db: {
        select: () => ({
            from: (table: unknown) => ({
                where: async () => {
                    if (table === users) return [{ ...state.user }];
                    if (table === expenses) return [{ ...state.expense }];
                    throw new Error("Unexpected table");
                },
            }),
        }),
        update: () => ({
            set: (values: { status: string }) => ({
                where: () => ({
                    returning: async () => {
                        Object.assign(state.expense, values);
                        return [{ ...state.expense }];
                    },
                }),
            }),
        }),
        insert: () => ({
            values: async (log: { action: string }) => {
                state.auditLogs.push(log);
            },
        }),
    },
}));

function call(handler: typeof approve, action: string) {
    const req = new NextRequest(`http://localhost/api/expenses/10/${action}`, { method: "POST" });
    return handler(req, { params: Promise.resolve({ id: "10" }) });
}

describe("Self-approval attempt", () => {
    beforeEach(() => {
        state.expense.status = "DRAFT";
        state.auditLogs.length = 0;
    });
    it("forbids a manager from approving their own expense", async () => {
        await call(submit, "submit");
        const approveRes = await call(approve, "approve");
        const body = await approveRes.json();
        expect(body.error.code).toBe("FORBIDDEN");
        expect(state.expense.status).toBe("SUBMITTED");
    });
});