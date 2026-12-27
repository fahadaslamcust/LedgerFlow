"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

type Receipt = {
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string | null;
};

type AuditLog = {
  id: number;
  actorId: string;
  actorName?: string | null;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  createdAt: string | null;
};

export type ExpenseSummary = {
  id: number;
  ownerId: string;
  department: string;
  expenseDate: string;
  vendor: string;
  category: string;
  description: string;
  amountCents: number;
  currency: string;
  usdEquivalentCents: number;
  status: string;
  rejectionReason: string | null;
  paymentRef: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  version?: number;
};

type Detail = ExpenseSummary & {
  ownerName?: string | null;
  receipt?: Receipt | null;
  auditLogs?: AuditLog[];
};

function money(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}

function dateTime(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function words(value: string) {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-900">{value}</dd>
    </div>
  );
}

export default function ExpenseDetailDrawer({
  expense,
  onClose
}: {
  expense: ExpenseSummary;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    fetch(`/api/expenses/${expense.id}/audit`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload) {
          throw new Error(payload?.error?.message ?? `Request failed (${response.status})`);
        }
        setDetail({ ...expense, ...payload.data });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Could not load details.");
      });
    return () => controller.abort();
  }, [expense, attempt]);
  const data: Detail = detail ?? expense;
  const logs = detail?.auditLogs
    ? [...detail.auditLogs].sort(
        (a, b) =>
          Date.parse(a.createdAt ?? "") - Date.parse(b.createdAt ?? "") || a.id - b.id
      ): null;
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-lg bg-white p-0 shadow-xl backdrop:bg-slate-900/30"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              {data.vendor}
            </h2>
            <p className="text-sm tabular-nums text-slate-500">
              Amount: {money(data.amountCents, data.currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Close
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Details</h3>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label="Status" value={words(data.status)} />
            <Field label="Category" value={words(data.category)} />
            <Field label="Expense date" value={data.expenseDate} />
            <Field label="Department" value={data.department} />
            <Field label="USD equivalent" value={money(data.usdEquivalentCents, "USD")} />
            <Field label="Created" value={dateTime(data.createdAt)} />
            <Field label="Last updated" value={dateTime(data.updatedAt)} />
            <Field label="Version" value={data.version ?? "—"} />
            <Field label="Payment reference" value={data.paymentRef || "—"} />
            <div className="col-span-2">
              <Field label="Description" value={data.description} />
            </div>
            {data.rejectionReason ? (
              <div className="col-span-2">
                <Field label="Rejection reason" value={data.rejectionReason} />
              </div>
            ) : null}
            {detail?.receipt ? (
              <div className="col-span-2">
                <Field
                  label="Receipt"
                  value={
                    <a
                      href={`/api/expenses/${data.id}/receipt`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {detail.receipt.originalName} (
                      {Math.ceil(detail.receipt.sizeBytes / 1024)} KB)
                    </a>
                  }
                />
              </div>
            ) : null}
          </dl>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">Audit timeline</h3>
          {error ? (
            <div role="alert" className="mt-3 text-sm text-red-600">
              <p>{error}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-1 underline">
                Try again
              </button>
            </div>
          ) : !detail ? (
            <p className="mt-3 text-sm text-slate-500">Loading history…</p>
          ) : !logs ? (
            <p className="mt-3 text-sm text-amber-700">The server didn&apos;t return audit history.</p>
          ) : logs.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No audit events recorded.</p>
          ) : (
            <ol className="ml-1 mt-3 border-l border-slate-200">
              {logs.map((log) => (
                <li key={log.id} className="relative pb-5 pl-4 last:pb-0">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-slate-400"
                  />
                  <p className="text-sm font-medium text-slate-900">{words(log.action)}</p>
                  <p className="text-xs text-slate-500">
                    {log.actorName ?? `User #${log.actorId}`}, {dateTime(log.createdAt)}
                  </p>
                  {log.fromStatus || log.toStatus ? (
                    <p className="text-xs text-slate-600">
                      {log.fromStatus ? words(log.fromStatus) : "New"} to{" "}
                      {log.toStatus ? words(log.toStatus) : "removed"}
                    </p>
                  ) : null}
                  {log.note ? <p className="mt-1 text-sm text-slate-700">{log.note}</p> : null}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </dialog>
  );
}