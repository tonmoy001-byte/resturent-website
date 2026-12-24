"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveSettings } from "@/lib/admin/actions-content";
import { settingsSchema } from "@/lib/admin/validation";
import { csrfToken } from "./csrf-client";
import { useToast, type FieldSpec } from "./entity-manager";

const inputCls = "w-full border border-charcoal/25 bg-ivory px-3 py-2.5 text-sm outline-none focus:border-gold";
const labelCls = "mb-1.5 block text-[11px] uppercase tracking-[.18em] text-charcoal/60";

export function SettingsForm({ fields, values, title }: {
  fields: FieldSpec[]; values: Record<string, unknown>; title: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  // Partial form: only this section's fields are edited, but the server
  // schema expects the full settings object — merge over current values.
  const form = useForm({ resolver: zodResolver(settingsSchema) as never, defaultValues: values });
  const submit = form.handleSubmit(async (formValues) => {
    setBusy(true);
    const result = await saveSettings(csrfToken(), { ...values, ...(formValues as object) });
    setBusy(false);
    if (result.ok) { toast.show("ok", result.message); router.refresh(); }
    else toast.show("error", result.error);
  }, (errors) => {
    const first = Object.values(errors)[0] as { message?: string } | undefined;
    toast.show("error", first?.message ?? "Check the form and try again.");
  });
  return (
    <form onSubmit={submit} className="mb-10 border border-charcoal/15 bg-ivory p-5 sm:p-6">
      <h2 className="display mb-5 text-2xl">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
            {f.type === "checkbox" ? (
              <label className="flex cursor-pointer items-center gap-3 py-2 text-sm">
                <input type="checkbox" {...form.register(f.name as never)} className="h-4 w-4 accent-[#303d2f]" />
                {f.label}
                {f.help && <span className="text-xs text-charcoal/50">{f.help}</span>}
              </label>
            ) : (
              <>
                <label className={labelCls} htmlFor={`s-${f.name}`}>{f.label}</label>
                {f.type === "textarea" ? (
                  <textarea id={`s-${f.name}`} rows={4} {...form.register(f.name as never)} className={inputCls} placeholder={f.placeholder} />
                ) : (
                  <input id={`s-${f.name}`} type={f.type === "number" ? "number" : "text"} step="any"
                    {...form.register(f.name as never)} className={inputCls} placeholder={f.placeholder} />
                )}
                {f.help && <p className="mt-1 text-xs text-charcoal/50">{f.help}</p>}
              </>
            )}
          </div>
        ))}
      </div>
      <button type="submit" disabled={busy} className="btn btn-dark mt-6 disabled:opacity-50">
        {busy ? "Saving…" : "Save settings"}
      </button>
      {toast.node}
    </form>
  );
}
