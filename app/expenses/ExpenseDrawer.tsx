"use client";

import { useEffect, useRef, useState } from "react";
import {
  CATEGORIES,
  FX_RATES,
  SUPPORTED_CURRENCIES,
  createExpenseSchema,
} from "@/validation/create";

const receiptUrl = (id: number) => `/api/expenses/${id}/receipt`;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "application/pdf"];
const input ="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900";

export type DrawerExpense = {
  id: number;
  amountCents: number;
  currency: string;
  expenseDate: string;
  category: string;
  vendor: string;
  description: string;
};

function errorMessage(status: number, payload: any): string | null {
  const error = payload?.error;
  if (status < 300 && payload && !error) return null;
  const fields = error?.fieldErrors ?? error?.logs?.fieldErrors;
  const detail = fields ? Object.values(fields).flat().join(". ") : "";
  return detail || error?.message || `Request failed (${status})`;
}

function uploadReceipt(id: number, file: File, onProgress: (n: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", receiptUrl(id));
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      const message = errorMessage(xhr.status, xhr.response);
      if (message) reject(new Error(message));
      else resolve();
    };
    xhr.onerror = () => reject(new Error("Network error"));
    const body = new FormData();
    body.append("receipt", file);
    xhr.send(body);
  });
}

export default function ExpenseDrawer({
  expense,
  onClose,
  onSaved,
}: {
  expense: DrawerExpense | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const today = new Date().toISOString().slice(0, 10); 
  const [form, setForm] = useState(() => ({
    amount: expense ? (expense.amountCents / 100).toFixed(2) : "",
    currency: expense?.currency ?? "USD",
    expense_date: expense?.expenseDate ?? today,
    category: expense?.category ?? "TRAVEL",
    vendor: expense?.vendor ?? "",
    description: expense?.description ?? "",
  }));
  const [baseline, setBaseline] = useState(form);
  const [savedId, setSavedId] = useState(expense?.id ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = file !== null || JSON.stringify(form) !== JSON.stringify(baseline);
  const validAmount = /^\d+(\.\d{1,2})?$/.test(form.amount);
  const amountCents = validAmount ? Math.round(Number(form.amount) * 100) : 0;
  const rate = FX_RATES[form.currency as keyof typeof FX_RATES];
  const usdCents = Math.round(amountCents * rate);

  useEffect(() => {
    const node = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node?.showModal();
    return () => {
      document.body.style.overflow = overflow;
      node?.close();
    };
  }, []);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const requestClose = () => {
    if (saving) return;
    if (!dirty || window.confirm("Discard your unsaved changes?")) onClose();
  };

  const pickFile = (next: File | undefined) => {
    if (!next || saving) return;
    if (!TYPES.includes(next.type)) return setError("Use a PNG, JPEG or PDF file.");
    if (next.size > MAX_FILE_SIZE) return setError("The file is larger than 5 MB.");
    setError(null);
    setFile(next);
  };

  const set = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const { amount, ...rest } = form;
    const parsed = createExpenseSchema.safeParse({ ...rest, amount_cents: amountCents });
    if (!parsed.success) {
      return setError(parsed.error.issues.map((i) => i.message).join(". "));
    }
    setSaving(true);
    setError(null);
    let id = savedId;
    try {
      if (id === null || JSON.stringify(form) !== JSON.stringify(baseline)) {
        const response = await fetch(id === null ? "/api/expenses" : `/api/expenses/${id}`, {
          method: id === null ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        });
        const payload = await response.json().catch(() => null);
        const message = errorMessage(response.status, payload);
        if (message) throw new Error(message);
        id = id ?? (payload.data.id as number);
        setSavedId(id); 
        setBaseline(form);
        onSaved();
      }
      if (file) {
        setProgress(0);
        await uploadReceipt(id, file, setProgress);
        onSaved();
      }
      onClose();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Save failed";
      setError(id !== null && file ? `Expense details saved, but: ${message}` : message);
      setProgress(null);
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label={expense ? "Edit expense" : "New expense"}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          requestClose();
        }
      }}
      onClick={(e) => e.target === dialog.current && requestClose()}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white p-0 backdrop:bg-slate-900/40"
    >
      <form onSubmit={save} className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-900">{expense ? "Edit expense" : "New expense"}</h2>
          <button type="button" onClick={requestClose} aria-label="Close" className="px-2 text-slate-500">
            ✕
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs font-medium text-slate-600">
          <div className="flex gap-3">
            <label className="flex-1">
              Amount
              <input {...set("amount")} inputMode="decimal" placeholder="0.00" autoFocus className={input} />
            </label>
            <label>
              Currency
              <select {...set("currency")} className={input}>
                {SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <p aria-live="polite">USD equivalent: ${(usdCents / 100).toFixed(2)}</p>
          {usdCents >= 5000 && expense === null && !file && (
            <p className="rounded-lg bg-amber-50 p-3 text-amber-800">
              This is $50 or more, so a receipt is required before you can submit it.
            </p>
          )}
          {usdCents >= 5000 && expense !== null && (
            <p className="rounded-lg bg-amber-50 p-3 text-amber-800">
              This is $50 or more. Receipts cannot be attached while editing create a new expense with a receipt.
            </p>
          )}

          <label className="block">
            Date
            <input type="date" max={today} {...set("expense_date")} className={input} />
          </label>
          <label className="block">
            Category
            <select {...set("category")} className={input}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="block">
            Vendor
            <input {...set("vendor")} className={input} />
          </label>
          <label className="block">
            Description
            <textarea {...set("description")} rows={3} className={input} />
          </label>
          {expense === null && (
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pickFile(e.dataTransfer.files[0]);
              }}
              className="block cursor-pointer rounded-lg border border-dashed border-slate-300 p-4 text-center focus-within:border-slate-900"
            >
              Drop a receipt here or click to choose (PNG, JPEG or PDF, up to 5 MB)
              <input
                type="file"
                accept={TYPES.join(",")}
                disabled={saving}
                onChange={(e) => {
                  pickFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
                className="sr-only"
              />
            </label>
          )}
          {file && preview && (
            <div className="space-y-2">
              {file.type === "application/pdf" ? (
                <a href={preview} target="_blank" rel="noreferrer" className="underline">Preview {file.name}</a>
              ) : (
                <img src={preview} alt={file.name} className="max-h-40 rounded-lg" />
              )}
              <button type="button" disabled={saving} onClick={() => setFile(null)} className="block text-red-600">
                Remove file
              </button>
            </div>
          )}
          {progress !== null && <progress value={progress} max={100} className="w-full" aria-label="Upload progress" />}
          {error && <p role="alert" className="text-red-600">{error}</p>}
        </div>
        <div className="border-t border-slate-200 px-5 py-3 text-right">
          <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            {saving ? "Saving…" : "Save draft"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
