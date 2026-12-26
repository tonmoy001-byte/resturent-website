"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginAction } from "@/lib/auth/actions";
import { loginSchema, type LoginInput } from "@/lib/admin/validation";
import type { ActionResult } from "@/lib/admin/guard";
import { csrfToken } from "./csrf-client";
import { useToast } from "./entity-manager";

const inputCls = "w-full border border-charcoal/25 bg-ivory px-3 py-2.5 text-sm outline-none focus:border-gold";
const labelCls = "mb-1.5 block text-[11px] uppercase tracking-[.18em] text-charcoal/60";

export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });
  const submit = form.handleSubmit(async (values) => {
    setBusy(true); setError("");
    const result = await loginAction(values).catch(() => null);
    // Success redirects server-side; reaching here means failure.
    setBusy(false);
    if (result && !result.ok) setError(result.error);
  });
  return (
    <form onSubmit={submit} className="w-full max-w-md border border-charcoal/15 bg-ivory p-6 sm:p-8" noValidate>
      <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park · Admin</p>
      <h1 className="display mt-4 text-4xl">Sign in</h1>
      <div className="mt-6 space-y-4">
        <div>
          <label className={labelCls} htmlFor="login-email">Email</label>
          <input id="login-email" type="email" autoComplete="username" {...form.register("email")} className={inputCls} />
          {form.formState.errors.email && <p className="mt-1 text-xs text-[#7a2e22]">{form.formState.errors.email.message}</p>}
        </div>
        <div>
          <label className={labelCls} htmlFor="login-password">Password</label>
          <input id="login-password" type="password" autoComplete="current-password" {...form.register("password")} className={inputCls} />
          {form.formState.errors.password && <p className="mt-1 text-xs text-[#7a2e22]">{form.formState.errors.password.message}</p>}
        </div>
      </div>
      {error && <p role="alert" className="mt-4 border border-[#7a2e22]/40 bg-[#7a2e22]/5 px-4 py-3 text-sm text-[#7a2e22]">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-dark mt-6 w-full disabled:opacity-50">
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <p className="mt-4 text-xs leading-5 text-charcoal/55">
        Admin and staff accounts only. First admin is created from the server
        with <code>npm run admin:create</code> — there is no default password.
      </p>
    </form>
  );
}

/** Status transition buttons with optional reason prompt (cancel/reject/refund). */
export function StatusActions({
  id, options, action,
}: {
  id: string;
  options: { value: string; label: string; needsReason?: boolean; danger?: boolean }[];
  action: (csrf: string, id: string, next: string, reason: string) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState<{ value: string; label: string } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!options.length) return <span className="text-xs text-charcoal/45">Final</span>;
  const run = async (value: string, why: string) => {
    setBusy(true);
    const result = await action(csrfToken(), id, value, why);
    setBusy(false); setPending(null); setReason("");
    if (result.ok) { toast.show("ok", result.message); router.refresh(); }
    else toast.show("error", result.error);
  };
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.value} disabled={busy}
          onClick={() => (o.needsReason ? setPending(o) : run(o.value, ""))}
          className={`border px-2.5 py-1.5 text-[11px] uppercase tracking-[.12em] disabled:opacity-50 ${o.danger ? "border-[#7a2e22]/50 text-[#7a2e22] hover:bg-[#7a2e22] hover:text-ivory" : "border-olive/50 text-olive hover:bg-olive hover:text-ivory"}`}>
          {o.label}
        </button>
      ))}
      {pending && (
        <span className="fixed inset-0 z-[70] flex items-center justify-center bg-charcoal/60 p-5" role="alertdialog" aria-modal="true">
          <span className="block w-full max-w-md bg-ivory p-6 text-left">
            <span className="display block text-2xl">{pending.label} — reason</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3}
              placeholder="Required — kept in the audit log" className={`${inputCls} mt-4`} />
            <span className="mt-5 flex gap-3">
              <button disabled={busy || !reason.trim()} onClick={() => run(pending.value, reason)}
                className="btn bg-[#7a2e22] text-ivory disabled:opacity-50">Confirm</button>
              <button onClick={() => setPending(null)} className="btn border border-charcoal/30">Back</button>
            </span>
          </span>
        </span>
      )}
      {toast.node}
    </span>
  );
}

/** One-click row action (approve, mark read, revoke, toggle availability…). */
export function RowButton({
  label, action, danger = false,
}: {
  label: string;
  action: (csrf: string) => Promise<ActionResult>;
  danger?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button disabled={busy}
        onClick={async () => {
          setBusy(true);
          const result = await action(csrfToken());
          setBusy(false);
          if (result.ok) { toast.show("ok", result.message); router.refresh(); }
          else toast.show("error", result.error);
        }}
        className={`border px-2.5 py-1.5 text-[11px] uppercase tracking-[.12em] disabled:opacity-50 ${danger ? "border-[#7a2e22]/50 text-[#7a2e22] hover:bg-[#7a2e22] hover:text-ivory" : "border-olive/50 text-olive hover:bg-olive hover:text-ivory"}`}>
        {busy ? "…" : label}
      </button>
      {toast.node}
    </>
  );
}

export function Pagination({ base, page, pages, params }: {
  base: string; page: number; pages: number; params: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    qs.set("page", String(p));
    return `${base}?${qs}`;
  };
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      {page > 1 ? <Link href={href(page - 1)} className="hover:text-olive">← Previous</Link> : <span className="opacity-40">← Previous</span>}
      <span className="text-charcoal/55">Page {page} of {pages}</span>
      {page < pages ? <Link href={href(page + 1)} className="hover:text-olive">Next →</Link> : <span className="opacity-40">Next →</span>}
    </div>
  );
}

export function FilterForm({ children }: { children: React.ReactNode }) {
  return (
    <form method="get" className="mb-5 flex flex-wrap items-end gap-3 border border-charcoal/15 bg-ivory px-4 py-3.5">
      {children}
      <button type="submit" className="btn btn-dark !px-4 !py-2.5 !text-[11px]">Filter</button>
    </form>
  );
}
export function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      {children}
    </label>
  );
}
