"use client";

import { useEffect, useId, useRef, useState } from "react";

const IMPORT_URL = "/api/expenses/import";
const MAX_FILE_BYTES = 1024 * 1024;
const TEMPLATE_CSV = [
  "expense_date,vendor,category,amount,currency,description",
  "2026-12-01,Example Airlines,TRAVEL,24500,USD,Flight to client site",
  '2026-12-03,Example Cafe,MEALS,4550,EUR,"Team lunch, project kickoff"',
  "",
].join("\r\n");
const TEMPLATE_HREF = `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE_CSV)}`;

type ImportResult = {
  totalRows: number;
  importedCount: number;
  failedCount: number;
  errors: { row: number; field: string; message: string }[];
};

export default function BulkImportModal({
  onClose,
  onImported
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  const close = () => dialogRef.current?.close();
  const pickFile = (next: File | undefined) => {
    if (!next || uploading) return;
    setFile(null);
    if (!next.name.toLowerCase().endsWith(".csv")) {
      setError("That isn't a .csv file. Save your sheet as CSV and try again.");
    } else if (next.size > MAX_FILE_BYTES) {
      setError("File must not exceed 1 MB.");
    } else {
      setError(null);
      setFile(next);
    }
  };
  const upload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(IMPORT_URL, { method: "POST", body });
      const payload = await response.json().catch(() => null);
      if (payload?.error) {
        setError(payload.error.message);
        return;
      }
      if (!response.ok || typeof payload?.importedCount !== "number") {
        setError(
          `Import failed (${response.status}). Check the expenses list before retrying to avoid duplicates.`
        );
        return;
      }
      setResult(payload as ImportResult);
      if (payload.importedCount > 0) onImported();
    } catch {
      setError(
        "Network error. Some rows may have been saved, so check the expenses list before retrying."
      );
    } finally {
      setUploading(false);
    }
  };
  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
  };
  const secondary =
    "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
  const primary =
    "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50";
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (uploading) event.preventDefault();
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => event.preventDefault()}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-0 text-left shadow-xl backdrop:bg-slate-900/40"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              Import expenses from CSV
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Valid rows are saved as drafts. Invalid rows are skipped.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={uploading}
            aria-label="Close"
            className="rounded-md px-2 text-xl leading-7 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            &times;
          </button>
        </div>
        {result ? (
          <>
            <div
              role="status"
              className={`mt-4 rounded-lg border px-4 py-3 ${
                result.failedCount === 0 && result.importedCount > 0
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <p className="text-sm font-semibold tabular-nums">
                {result.importedCount} imported, {result.failedCount} skipped
              </p>
              {result.totalRows === 0 ? (
                <p className="mt-1 text-sm">The file has no data rows.</p>
              ) : result.failedCount > 0 ? (
                <p className="mt-1 text-sm">
                  Fix the rows below and upload only those rows. Uploading the whole
                  file again duplicates the imported ones.
                </p>
              ) : null}
            </div>
            {result.errors.length > 0 ? (
              <div
                tabIndex={0}
                role="region"
                aria-label="Skipped rows"
                className="mt-3 max-h-64 overflow-auto rounded-lg border border-slate-200"
              >
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">Row</th>
                      <th scope="col" className="px-3 py-2 font-medium">Field</th>
                      <th scope="col" className="px-3 py-2 font-medium">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.errors.map((item, index) => (
                      <tr key={index} className="align-top">
                        <td className="px-3 py-2 tabular-nums text-slate-900">{item.row}</td>
                        <td className="px-3 py-2 text-slate-600">{item.field}</td>
                        <td className="px-3 py-2 text-slate-600">{item.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={reset} className={secondary}>
                Import another file
              </button>
              <button type="button" onClick={close} className={primary}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <label
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                  setDragging(false);
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                pickFile(event.dataTransfer.files[0]);
              }}
              className={`mt-4 flex cursor-pointer flex-col items-center rounded-lg border-2 border-dashed px-4 py-10 text-center focus-within:border-slate-900 focus-within:ring-2 focus-within:ring-slate-200 ${
                dragging
                  ? "border-slate-900 bg-slate-100"
                  : "border-slate-300 bg-slate-50 hover:border-slate-400"
              }`}
            >
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={uploading}
                className="sr-only"
                onChange={(event) => {
                  pickFile(event.target.files?.[0]);
                  event.target.value = ""; // lets the same file be picked again
                }}
              />
              <span className="break-all text-sm font-medium text-slate-900">
                {file ? file.name : "Drop a CSV here, or click to choose"}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                {file
                  ? `${Math.max(1, Math.round(file.size / 1024))} KB. Click to change.`
                  : "Up to 200 rows and 1 MB"}
              </span>
            </label>
            {error ? (
              <p role="alert" className="mt-2 text-sm text-red-600">
                {error}
              </p>
            ) : null}
            <p className="mt-3 text-xs text-slate-500">
              <a
                href={TEMPLATE_HREF}
                download="expense-import-template.csv"
                className="font-medium text-slate-900 underline underline-offset-2"
              >
                Download sample template
              </a>
              . Enter amounts in cents (4550 = 45.50) and replace the example rows.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={close} disabled={uploading} className={secondary}>
                Cancel
              </button>
              <button type="button" onClick={upload} disabled={!file || uploading} className={primary}>
                {uploading ? "Importing…" : "Import expenses"}
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}