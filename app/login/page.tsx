"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type DemoAccount = {
  label: string;
  email: string;
  role: "EMPLOYEE" | "MANAGER" | "FINANCE";
};

// Keep these in sync with your seed script.
const DEMO_ACCOUNTS: DemoAccount[] = [
  { label: "Ali Khan", email: "ali.employee@acme.io", role: "EMPLOYEE" },
  { label: "Sara Haider", email: "sara.employee@acme.io", role: "EMPLOYEE" },
  { label: "Omar Saleem", email: "omar.manager@acme.io", role: "MANAGER" },
  { label: "Nadia Adeel", email: "nadia.finance@acme.io", role: "FINANCE" }
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STEPS = ["Validate", "Sign in", "Redirect"] as const;

type Status = "idle" | "signing-in" | "redirecting";

export default function LoginPage() {
  const router = useRouter();
  const emailId = useId();
  const hintId = useId();
  const errorId = useId();

  const inputRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");

  const pending = status !== "idle";
  const stepIndex = status === "idle" ? 0 : status === "signing-in" ? 1 : 2;

  function validate(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return "Enter your work email.";
    if (!EMAIL_PATTERN.test(trimmed)) return "That doesn't look like a valid email address.";
    return null;
  }

  async function signIn(value: string) {
    const problem = validate(value);
    if (problem) {
      setFieldError(problem);
      setServerError(null);
      inputRef.current?.focus();
      return;
    }

    setFieldError(null);
    setServerError(null);
    setStatus("signing-in");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value.trim() }),
      });
      const payload = (await res.json().catch(() => null)) as
        | { error?: { code?: string; message?: string } }
        | null;

      if (!res.ok) {
        setServerError(
          payload?.error?.code === "NOT_FOUND"
            ? "No account matches that email."
            : payload?.error?.message ?? "Sign-in failed. Please try again."
        );
        setStatus("idle");
        return;
      }

      setStatus("redirecting");
      router.replace("/expenses");
      router.refresh();
    } catch {
      setServerError("Network error — check your connection and try again.");
      setStatus("idle");
    }
  }

  function quickLogin(account: DemoAccount) {
    if (pending) return;
    setEmail(account.email);
    void signIn(account.email);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <header className="mb-6">
            <h1 className="text-xl font-semibold text-slate-900 text-center">LedgerFlow</h1>
          </header>

          <form
            noValidate
            aria-busy={pending}
            onSubmit={(event) => {
              event.preventDefault();
              void signIn(email);
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor={emailId} className="block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                ref={inputRef}
                id={emailId}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                disabled={pending}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={fieldError ? `${hintId} ${errorId}` : hintId}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldError) setFieldError(null);
                }}
                className={`mt-1 block h-11 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                  fieldError
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : "border-slate-300 focus:border-slate-900 focus:ring-slate-200"
                }`}
              />
              <p id={hintId} className="mt-1 text-xs text-slate-500">
                Use this to look up your seeded account.
              </p>
              {/* Reserved space: the error never shifts the layout. */}
              <div className="min-h-5">
                {fieldError ? (
                  <p id={errorId} role="alert" className="text-xs font-medium text-red-600">
                    {fieldError}
                  </p>
                ) : null}
              </div>
            </div>

            <button
              type="submit"
              disabled={pending}
              className="flex h-11 w-full items-center justify-center rounded-lg bg-slate-900 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:bg-slate-700"
            >
              {pending ? (
                <span
                  aria-hidden="true"
                  className="h-4 w-24 animate-pulse rounded bg-white/40 motion-reduce:animate-none"
                />
              ) : (
                "Sign in"
              )}
            </button>

            {/* Inline progress stepper, fixed height so nothing jumps. */}
            <div className="min-h-6" aria-live="polite">
              {pending ? (
                <ol className="flex items-center gap-2 text-xs text-slate-500">
                  {STEPS.map((step, index) => (
                    <li key={step} className="flex items-center gap-2">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold ${
                          index <= stepIndex
                            ? "bg-slate-900 text-white"
                            : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {index < stepIndex ? "✓" : index + 1}
                      </span>
                      <span className={index === stepIndex ? "font-medium text-slate-900" : ""}>
                        {step}
                      </span>
                      {index < STEPS.length - 1 ? (
                        <span aria-hidden="true" className="h-px w-4 bg-slate-200" />
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>

            <div className="min-h-5" aria-live="assertive">
              {serverError ? (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {serverError}
                </p>
              ) : null}
            </div>
          </form>

          <section className="mt-6 border-t border-slate-200 pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Demo accounts
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => quickLogin(account)}
                  disabled={pending}
                  className="flex flex-col items-start rounded-lg border border-slate-200 px-3 py-2 text-left transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="text-sm font-medium text-slate-900">{account.label}</span>
                  <span className="text-[11px] uppercase tracking-wide text-slate-500">
                    {account.role}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

