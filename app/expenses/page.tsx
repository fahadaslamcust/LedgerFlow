"use client";

import {
  Fragment,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import BulkImportModal from "./BulkImportModal";
import ExpenseDrawer from "./ExpenseDrawer";
import ExpenseDetailDrawer from "./ExpenseDetailDrawer";

type ExpenseStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "REIMBURSED";

type Expense = {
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
  status: ExpenseStatus;
  rejectionReason: string | null;
  paymentRef: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

type CurrentUser = { id: number; role: "EMPLOYEE" | "MANAGER" | "FINANCE"; department: string };

type ListResponse = {
  data: Expense[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  kpis: { byStatus: { status: string; totalAmountCents: number; count: number }[] };
  currentUser: CurrentUser;
};

type ActionKind =
  | "submit"
  | "approve"
  | "reject"
  | "reimburse"
  | "reopen"
  | "delete";

type OpenForm = { id: number; kind: "reject" | "reimburse" } | null;

const STATUS_OPTIONS: { value: ExpenseStatus; label: string }[] = [
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Pending approval" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "REIMBURSED", label: "Reimbursed" },
];

const STATUS_VALUES = STATUS_OPTIONS.map((option) => option.value);

const CATEGORY_OPTIONS = [
  "TRAVEL",
  "MEALS",
  "SOFTWARE",
  "EQUIPMENT",
  "OFFICE",
  "OTHER",
];

const CURRENCY_OPTIONS = ["USD", "EUR", "GBP"];

const PAGE_SIZE = 4;

const ACTION_PATH: Record<ActionKind, string> = {
  submit: "/submit",
  approve: "/approve",
  reject: "/reject",
  reimburse: "/reimburse",
  reopen: "/reopen",
  delete: "",
};

const STATUS_STYLES: Record<ExpenseStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700 ring-slate-200",
  SUBMITTED: "bg-amber-50 text-amber-800 ring-amber-200",
  APPROVED: "bg-sky-50 text-sky-800 ring-sky-200",
  REJECTED: "bg-red-50 text-red-700 ring-red-200",
  REIMBURSED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
};

const STATUS_LABEL: Record<ExpenseStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Pending approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  REIMBURSED: "Reimbursed",
};

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

function formatUsd(cents: number) {
  return usdFormatter.format(cents / 100);
}

function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

function formatDate(value: string) {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? value : dateFormatter.format(parsed);
}

function titleCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function ActionButton({
  children,
  onClick,
  disabled,
  busy,
  tone = "default",
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  tone?: "default" | "primary" | "danger";
}) {
  const tones = {
    default: "text-slate-600 hover:bg-slate-100",
    primary: "text-slate-900 hover:bg-slate-100",
    danger: "text-red-600 hover:bg-red-50",
  } as const;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-w-14 rounded-md px-2 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]}`}
    >
      {busy ? (
        <span
          aria-hidden="true"
          className="inline-block h-3 w-10 animate-pulse rounded bg-slate-300 motion-reduce:animate-none"
        />
      ) : (
        children
      )}
    </button>
  );
}

function StatusBadge({ status }: { status: ExpenseStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

function CategoryBadge({ value }: { value: string }) {
  return (
    <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
      {titleCase(value)}
    </span>
  );
}

function KpiCard({
  label,
  value,
  hint,
  loading,
}: {
  label: string;
  value: string;
  hint?: string;
  loading: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 h-7 text-xl font-semibold tabular-nums text-slate-900">
        {loading ? (
          <span
            aria-hidden="true"
            className="inline-block h-5 w-24 animate-pulse rounded bg-slate-200 motion-reduce:animate-none"
          />
        ) : (
          value
        )}
      </p>
      <p className="mt-1 h-4 text-[11px] text-slate-400">{hint ?? ""}</p>
    </div>
  );
}

function SkeletonRow() {
  return (
    <tr className="h-14">
      {Array.from({ length: 7 }).map((_, index) => (
        <td key={index} className="px-4 py-3">
          <span
            aria-hidden="true"
            className="block h-3 w-full max-w-24 animate-pulse rounded bg-slate-100 motion-reduce:animate-none"
          />
        </td>
      ))}
    </tr>
  );
}

function DashboardSkeleton() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8">
      <div className="mb-6 h-7 w-56 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-3 w-28 animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
            <div className="mt-3 h-5 w-24 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
            <div className="mt-2 h-3 w-20 animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
        <div className="h-9 w-full animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
        <div className="mt-3 h-7 w-2/3 animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonRow key={index} />
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function EmptyState({
  filtersActive,
  onReset,
  onNew,
}: {
  filtersActive: boolean;
  onReset: () => void;
  onNew: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        {filtersActive ? (
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
            <path
              d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
            <path
              d="M6 3h9l4 4v14H6V3Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M9 12h7M9 16h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <h2 className="mt-4 text-sm font-semibold text-slate-900">
        {filtersActive ? "No expenses match your filters" : "No expenses yet"}
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        {filtersActive
          ? "Try widening the date range, clearing the search, or removing a status filter."
          : "Create your first expense to start tracking approvals and reimbursements."}
      </p>
      {filtersActive ? (
        <button
          type="button"
          onClick={onReset}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Reset filters
        </button>
      ) : (
        <button
          type="button"
          onClick={onNew}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          New expense
        </button>
      )}
    </div>
  );
}

function RowActions({
  row,
  busy,
  onAction,
  onOpenForm,
  onEdit,
  onView,
  currentUser
}: {
  onEdit: () => void;
  onView: () => void;
  row: Expense;
  busy: { id: number; kind: ActionKind } | null;
  onAction: (id: number, kind: ActionKind) => void;
  onOpenForm: (form: OpenForm) => void;
  currentUser: CurrentUser | null;
}) {
  const isManager = currentUser?.role === "MANAGER";
  const isFinance = currentUser?.role === "FINANCE";
  const isOwnExpense = currentUser != null && row.ownerId === String(currentUser.id);
  const canReopen = isOwnExpense;
  const canApprove = isManager && !isOwnExpense;
  const canReject = isManager && !isOwnExpense;
  const canReimburse = isFinance;
  const isBusy = busy?.id === row.id;
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <ActionButton onClick={onView}>View</ActionButton>
      {row.status === "DRAFT"  && isOwnExpense ? (
        <>
          <button
            type="button"
            onClick={onEdit}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            Edit
          </button>
          <ActionButton
            tone="primary"
            disabled={isBusy}
            busy={isBusy && busy?.kind === "submit"}
            onClick={() => onAction(row.id, "submit")}
          >
            Submit
          </ActionButton>
          <ActionButton
            tone="danger"
            disabled={isBusy}
            busy={isBusy && busy?.kind === "delete"}
            onClick={() => onAction(row.id, "delete")}
          >
            Delete
          </ActionButton>
        </>
      ) : null}
      {row.status === "SUBMITTED" && (canApprove || canReject) ? (
        <>
          {canApprove ?
          <ActionButton
            tone="primary"
            disabled={isBusy}
            busy={isBusy && busy?.kind === "approve"}
            onClick={() => onAction(row.id, "approve")}
          >
            Approve
          </ActionButton> : null}
          {canReject ? 
          <ActionButton
            tone="danger"
            disabled={isBusy}
            onClick={() => onOpenForm({ id: row.id, kind: "reject" })}
          >
            Reject
          </ActionButton> : null}
        </>
      ) : null}
      {row.status === "APPROVED" && canReimburse ? (
        <ActionButton
          tone="primary"
          disabled={isBusy}
          onClick={() => onOpenForm({ id: row.id, kind: "reimburse" })}
        >
          Reimburse
        </ActionButton>
      ) : null}
      {row.status === "REJECTED" && canReopen ? (
        <ActionButton
          disabled={isBusy}
          busy={isBusy && busy?.kind === "reopen"}
          onClick={() => onAction(row.id, "reopen")}
        >
          Reopen
        </ActionButton>
      ) : null}
    </div>
  );
}

function ExpensesDashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [drawer, setDrawer] = useState<{ expense: Expense | null } | null>(null);
  const [viewing, setViewing] = useState<Expense | null>(null);
  const [importing, setImporting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const logout = async () => {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok && response.status !== 401) {
        setLogoutError(`Couldn't log out (${response.status}). Try again.`);
        setLoggingOut(false);
        return;
      }
      window.location.replace("/login");
    } catch {
      setLogoutError("Network error. You are still logged in.");
      setLoggingOut(false);
    }
  };
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const categoryId = useId();
  const errorId = useId();
  const formFieldId = useId();
  const formErrorId = useId();
  const searchId = useId();
  const currencyId = useId();
  const dateFromId = useId();
  const dateToId = useId();

  const statusParam = searchParams.get("status") ?? "";
  const category = searchParams.get("category") ?? "";
  const search = searchParams.get("search") ?? "";
  const currency = searchParams.get("currency") ?? "";
  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);

  const statuses = useMemo(
    () =>
      statusParam
        .split(",")
        .filter((value): value is ExpenseStatus =>
          STATUS_VALUES.includes(value as ExpenseStatus)
        ),
    [statusParam]
  );

  const setParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      if (!("page" in updates)) next.delete("page");
      const queryString = next.toString();
      router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams]
  );

  const resetFilters = useCallback(() => {
    router.replace(pathname, { scroll: false });
  }, [pathname, router]);

  const toggleStatus = (value: ExpenseStatus) => {
    setParams({ status: statuses.includes(value) ? null : value });
  };

  const [rows, setRows] = useState<Expense[]>([]);
  const [pagination, setPagination] = useState<ListResponse["pagination"]>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [apiKpis, setApiKpis] = useState<ListResponse["kpis"]>({ byStatus: [] });
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const serverStatus = statuses.length === 1 ? statuses[0] : null;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
      sortBy: "expenseDate",
      sortOrder: "desc",
    });
    if (serverStatus) params.set("status", serverStatus);
    if (category) params.set("category", category);
    if (search) params.set("search", search);
    if (currency) params.set("currency", currency);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    setPhase("loading");
    setError(null);
    fetch(`/api/expenses?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            payload?.error?.message ?? `Request failed (${response.status})`
          );
        }
        return payload as ListResponse;
      })
      .then((payload) => {
        setCurrentUser(payload.currentUser ?? null);
        setRows(payload.data ?? []);
        setPagination(payload.pagination);
        setApiKpis(payload.kpis ?? { byStatus: [] });
        setPhase("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          cause instanceof Error ? cause.message : "Could not load expenses."
        );
        setPhase("error");
      });

    return () => controller.abort();
  }, [page, serverStatus, category, search, currency, dateFrom, dateTo, reloadKey]);

  const kpis = useMemo(() => {
    const byStatus = new Map(
      apiKpis.byStatus.map((item) => [item.status as ExpenseStatus, item])
    );
    const amountFor = (status: ExpenseStatus) =>
      Number(byStatus.get(status)?.totalAmountCents ?? 0);
    return {
      pending: amountFor("SUBMITTED"),
      approved: amountFor("APPROVED"),
      reimbursedThisMonth: amountFor("REIMBURSED"),
      drafts: Number(byStatus.get("DRAFT")?.count ?? 0),
    };
  }, [apiKpis]);

  const currentPage = pagination.page || page;
  const totalPages = Math.max(1, pagination.totalPages || 1);
  const pageRows = rows;
  const filtersActive =
    statuses.length > 0 ||
    Boolean(category) ||
    Boolean(search) ||
    Boolean(currency) ||
    Boolean(dateFrom) ||
    Boolean(dateTo);
  const [busy, setBusy] = useState<{ id: number; kind: ActionKind } | null>(null);
  const [actionError, setActionError] = useState<{ id: number; message: string } | null>(null);
  const [openForm, setOpenForm] = useState<OpenForm>(null);
  const [formValue, setFormValue] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const runAction = useCallback(
    async (id: number, kind: ActionKind, body?: unknown) => {
      setBusy({ id, kind });
      setActionError(null);
      try {
        const response = await fetch(`/api/expenses/${id}${ACTION_PATH[kind]}`, {
          method: kind === "delete" ? "DELETE" : "POST",
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          setActionError({
            id,
            message:
              payload?.error?.message ?? `Action failed (${response.status})`,
          });
          return;
        }
        setOpenForm(null);
        setFormValue("");
        setFormError(null);
        setReloadKey((key) => key + 1);
      } catch {
        setActionError({
          id,
          message: "Network error — the action was not applied.",
        });
      } finally {
        setBusy(null);
      }
    },
    []
  );

  const submitForm = (id: number, kind: "reject" | "reimburse") => {
    const value = formValue.trim();
    if (kind === "reject" && value.length < 10) {
      setFormError("Reason must be at least 10 characters.");
      return;
    }
    if (kind === "reimburse" && value.length === 0) {
      setFormError("Payment reference is required.");
      return;
    }
    setFormError(null);
    void runAction(
      id,
      kind,
      kind === "reject" ? { reason: value } : { payment_ref: value }
    );
  };

  const showSkeleton = phase === "loading" && rows.length === 0;
  const isRefreshing = phase === "loading" && rows.length > 0;
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-xs font-medium transition ${
      active
        ? "border-slate-900 bg-slate-900 text-white"
        : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
    }`;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Expenses</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track submissions, approvals, and reimbursements.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {logoutError ? (
            <p role="alert" className="text-xs text-red-600">
              {logoutError}
            </p>
          ) : null}
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loggingOut ? "Logging out…" : "Log out"}
          </button>
          <button
            type="button"
            onClick={() => setImporting(true)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => setDrawer({ expense: null })}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            New expense
          </button>
        </div>
      </div>
      <section
        aria-label="Key figures"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Total pending approval"
          value={formatUsd(kpis.pending)}
          hint="USD equivalent"
          loading={showSkeleton}
        />
        <KpiCard
          label="Approved, awaiting reimbursement"
          value={formatUsd(kpis.approved)}
          hint="USD equivalent"
          loading={showSkeleton}
        />
        <KpiCard
          label="Total reimbursed"
          value={formatUsd(kpis.reimbursedThisMonth)}
          hint="USD equivalent"
          loading={showSkeleton}
        />
        <KpiCard
          label="My drafts"
          value={String(kpis.drafts)}
          hint="Expenses not yet submitted"
          loading={showSkeleton}
        />
      </section>
      <section
        aria-label="Filters"
        className="mt-6 rounded-xl border border-slate-200 bg-white p-4"
      >
        <div className="flex flex-wrap items-end gap-3">
          {/* Search bar */}
          <div className="flex-1 min-w-[200px]">
            <label
              htmlFor={searchId}
              className="block text-xs font-medium text-slate-600"
            >
              Search vendor / description
            </label>
            <input
              id={searchId}
              value={search}
              onChange={(event) =>
                setParams({ search: event.target.value || null })
              }
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
              placeholder="Search vendor or description…"
            />
          </div>
          {/* Category dropdown */}
          <div>
            <label
              htmlFor={categoryId}
              className="block text-xs font-medium text-slate-600"
            >
              Category
            </label>
            <select
              id={categoryId}
              value={category}
              onChange={(event) =>
                setParams({ category: event.target.value || null })
              }
              className="mt-1 h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
            >
              <option value="">All categories</option>
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {titleCase(option)}
                </option>
              ))}
            </select>
          </div>
          {/* Currency dropdown */}
          <div>
            <label
              htmlFor={currencyId}
              className="block text-xs font-medium text-slate-600"
            >
              Currency
            </label>
            <select
              id={currencyId}
              value={currency}
              onChange={(event) =>
                setParams({ currency: event.target.value || null })
              }
              className="mt-1 h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
            >
              <option value="">All currencies</option>
              {CURRENCY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          {/* Date From */}
          <div>
            <label
              htmlFor={dateFromId}
              className="block text-xs font-medium text-slate-600"
            >
              Date from
            </label>
            <input
              id={dateFromId}
              type="date"
              value={dateFrom}
              onChange={(event) =>
                setParams({ dateFrom: event.target.value || null })
              }
              className="mt-1 h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
            />
          </div>
          {/* Date To */}
          <div>
            <label
              htmlFor={dateToId}
              className="block text-xs font-medium text-slate-600"
            >
              Date to
            </label>
            <input
              id={dateToId}
              type="date"
              value={dateTo}
              onChange={(event) =>
                setParams({ dateTo: event.target.value || null })
              }
              className="mt-1 h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
            />
          </div>
          {filtersActive ? (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset filters
            </button>
          ) : null}
        </div>
        <div
          role="group"
          aria-label="Filter by status"
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={statuses.length === 0}
            onClick={() => setParams({ status: null })}
            className={chip(statuses.length === 0)}
          >
            All
          </button>
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={statuses.includes(option.value)}
              onClick={() => toggleStatus(option.value)}
              className={chip(statuses.includes(option.value))}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>
      {phase === "error" ? (
        <div
          role="alert"
          id={errorId}
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <p className="text-sm font-medium text-red-800">
            Couldn&apos;t load expenses
          </p>
          <p className="mt-1 text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
          >
            Try again
          </button>
        </div>
      ) : null}
      <div
        className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white"
        aria-busy={phase === "loading"}
        aria-describedby={phase === "error" ? errorId : undefined}
      >
        {isRefreshing ? (
          <div className="h-0.5 w-full overflow-hidden bg-slate-100">
            <div className="h-full w-1/3 animate-pulse bg-slate-400 motion-reduce:animate-none" />
          </div>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <caption className="sr-only">
              Expenses matching the current filters
            </caption>
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Date
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Vendor
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Category
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Amount
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  USD equivalent
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {showSkeleton
                ? Array.from({ length: 6 }).map((_, index) => (
                    <SkeletonRow key={index} />
                  ))
                : pageRows.map((row) => (
                    <Fragment key={row.id}>
                      <tr className="h-14 hover:bg-slate-50/60">
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">
                          {formatDate(row.expenseDate)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="max-w-60 truncate font-medium text-slate-900">
                            {row.vendor}
                          </p>
                          <p className="max-w-60 truncate text-xs text-slate-500">
                            {row.description}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <CategoryBadge value={row.category} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700">
                          {formatMoney(row.amountCents, row.currency)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                          {formatUsd(row.usdEquivalentCents)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-4 py-3">
                          <RowActions
                            onView={() => setViewing(row)}
                            onEdit={() => setDrawer({ expense: row })}
                            row={row}
                            busy={busy}
                            currentUser={currentUser} 
                            onAction={(id, kind) => void runAction(id, kind)}
                            onOpenForm={(form) => {
                              setOpenForm(form);
                              setFormValue("");
                              setFormError(null);
                            }}
                          />
                        </td>
                      </tr>
                      {actionError?.id === row.id ? (
                        <tr>
                          <td colSpan={7} className="px-4 pb-3">
                            <p role="alert" className="text-xs text-red-600">
                              {actionError.message}
                            </p>
                          </td>
                        </tr>
                      ) : null}
                      {openForm?.id === row.id ? (
                        <tr className="bg-slate-50">
                          <td colSpan={7} className="px-4 py-3">
                            <form
                              onSubmit={(event) => {
                                event.preventDefault();
                                submitForm(row.id, openForm.kind);
                              }}
                              className="flex flex-col gap-2"
                            >
                              <div className="min-w-64 flex-1">
                                <label
                                  htmlFor={`${formFieldId}-${row.id}`}
                                  className="block text-xs font-medium text-slate-600"
                                >
                                  {openForm.kind === "reject"
                                    ? "Rejection reason (at least 10 characters)"
                                    : "Payment reference"}
                                </label>
                                <input
                                  id={`${formFieldId}-${row.id}`}
                                  value={formValue}
                                  onChange={(event) => {
                                    setFormValue(event.target.value);
                                    if (formError) setFormError(null);
                                  }}
                                  aria-invalid={formError ? true : undefined}
                                  aria-describedby={
                                    formError
                                      ? `${formErrorId}-${row.id}`
                                      : undefined
                                  }
                                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
                                />
                                <div className="min-h-4">
                                  {formError ? (
                                    <p
                                      id={`${formErrorId}-${row.id}`}
                                      role="alert"
                                      className="text-xs text-red-600"
                                    >
                                      {formError}
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="submit"
                                  disabled={busy?.id === row.id}
                                  className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                                >
                                  Confirm
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenForm(null);
                                    setFormValue("");
                                    setFormError(null);
                                  }}
                                  className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-white"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  ))}
              {phase === "ready" && pageRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16">
                    <EmptyState
                      filtersActive={filtersActive}
                      onReset={resetFilters}
                      onNew={() => setDrawer({ expense: null })}
                    />
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
          <p className="text-xs tabular-nums text-slate-500" aria-live="polite">
            {pagination.total === 0
              ? "No results"
              : `Showing ${(currentPage - 1) * pagination.limit + 1}–${
                  (currentPage - 1) * pagination.limit + pageRows.length
                } of ${pagination.total}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setParams({ page: String(currentPage - 1) })}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-xs tabular-nums text-slate-600">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setParams({ page: String(currentPage + 1) })}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
      {importing ? (
        <BulkImportModal
          onClose={() => setImporting(false)}
          onImported={() => setReloadKey((key) => key + 1)}
        />
      ) : null}
      {viewing ? (
        <ExpenseDetailDrawer
          key={viewing.id}
          expense={viewing}
          onClose={() => setViewing(null)}
        />
      ) : null}
      {drawer ? (
        <ExpenseDrawer
          expense={drawer.expense}
          onClose={() => setDrawer(null)}
          onSaved={() => setReloadKey((key) => key + 1)}
        />
      ) : null}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <ExpensesDashboard />
    </Suspense>
  );
}