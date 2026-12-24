"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import type { ActionResult } from "@/lib/admin/guard";
import { csrfToken } from "./csrf-client";

export interface FieldSpec {
  name: string; label: string;
  type: "text" | "number" | "textarea" | "select" | "checkbox" | "date" | "image" | "password" | "multiselect";
  options?: { value: string; label: string }[];
  required?: boolean; help?: string; step?: string; placeholder?: string;
}
export interface EntityRow {
  id: string;
  cells: Record<string, string>;
  values: Record<string, unknown>;
  searchText: string;
}
type SaveAction = (csrf: string, id: string | null, values: Record<string, unknown>) => Promise<ActionResult>;
type RowAction = (csrf: string, id: string) => Promise<ActionResult>;
type MoveAction = (csrf: string, id: string, dir: number) => Promise<ActionResult>;

const inputCls = "w-full border border-charcoal/25 bg-ivory px-3 py-2.5 text-sm outline-none focus:border-gold";
const labelCls = "mb-1.5 block text-[11px] uppercase tracking-[.18em] text-charcoal/60";

function schemaFor(fields: FieldSpec[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    if (f.type === "checkbox") shape[f.name] = z.boolean().default(false);
    else if (f.type === "number") shape[f.name] = f.required
      ? z.coerce.number({ message: `${f.label} must be a number` })
      : z.union([z.literal(""), z.coerce.number()]).optional().transform((v) => (v === "" ? undefined : v));
    else if (f.type === "multiselect") shape[f.name] = z.array(z.string()).default([]);
    else shape[f.name] = f.required
      ? z.string().trim().min(1, `${f.label} is required`)
      : z.string().optional().default("");
  }
  return z.object(shape);
}

export function useToast() {
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const show = (kind: "ok" | "error", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 4500);
  };
  const node = toast ? (
    <div role="status" className={`fixed bottom-5 left-1/2 z-[80] w-[min(92vw,480px)] -translate-x-1/2 px-5 py-3.5 text-sm shadow-lg ${toast.kind === "ok" ? "bg-olive text-ivory" : "bg-[#7a2e22] text-ivory"}`}>
      {toast.text}
    </div>
  ) : null;
  return { show, node };
}

async function uploadImage(file: File): Promise<string> {
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/avif"];
  if (!allowed.includes(file.type)) throw new Error("Use a JPG, PNG, WebP or AVIF image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be 5 MB or smaller.");
  const sigRes = await fetch("/api/admin/upload-signature", {
    method: "POST", headers: { "x-csrf-token": csrfToken() },
  });
  const sig = await sigRes.json().catch(() => ({}));
  if (!sigRes.ok) throw new Error(sig.message ?? "Upload is not configured. Paste an image URL instead.");
  const body = new FormData();
  body.append("file", file);
  body.append("api_key", sig.apiKey);
  body.append("timestamp", String(sig.timestamp));
  body.append("folder", sig.folder);
  body.append("signature", sig.signature);
  const up = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: "POST", body });
  const json = await up.json().catch(() => ({}));
  if (!up.ok || !json.secure_url) throw new Error(json?.error?.message ?? "Cloudinary upload failed.");
  return json.secure_url as string;
}

function FieldInput({ field, form }: { field: FieldSpec; form: ReturnType<typeof useForm> }) {
  const { register, setValue, watch, formState: { errors } } = form;
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const err = errors[field.name]?.message as string | undefined;
  if (field.type === "checkbox") {
    return (
      <label className="flex cursor-pointer items-center gap-3 py-2 text-sm">
        <input type="checkbox" {...register(field.name)} className="h-4 w-4 accent-[#303d2f]" />
        {field.label}
        {field.help && <span className="text-xs text-charcoal/50">{field.help}</span>}
      </label>
    );
  }
  return (
    <div>
      <label className={labelCls} htmlFor={`f-${field.name}`}>{field.label}{field.required ? " *" : ""}</label>
      {field.type === "textarea" ? (
        <textarea id={`f-${field.name}`} rows={4} {...register(field.name)} placeholder={field.placeholder} className={inputCls} />
      ) : field.type === "select" ? (
        <select id={`f-${field.name}`} {...register(field.name)} className={inputCls}>
          {field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : field.type === "multiselect" ? (
        <div className="max-h-44 space-y-1.5 overflow-y-auto border border-charcoal/25 bg-ivory p-3">
          {field.options?.length ? field.options.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" value={o.value} {...register(field.name)} className="h-4 w-4 accent-[#303d2f]" />
              {o.label}
            </label>
          )) : <p className="text-sm text-charcoal/55">Nothing to attach yet.</p>}
        </div>
      ) : field.type === "image" ? (
        <div className="space-y-2">
          <input id={`f-${field.name}`} {...register(field.name)} placeholder="https://… or /images/…" className={inputCls} />
          <label className="inline-flex cursor-pointer items-center gap-2 border border-charcoal/30 px-3 py-2 text-xs uppercase tracking-[.14em] hover:border-gold">
            <Upload size={14} /> {uploading ? "Uploading…" : "Upload (Cloudinary)"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true); setUploadError("");
                try {
                  const url = await uploadImage(file);
                  setValue(field.name, url, { shouldValidate: true });
                } catch (err) {
                  setUploadError(err instanceof Error ? err.message : "Upload failed.");
                } finally { setUploading(false); e.target.value = ""; }
              }} />
          </label>
          {watch(field.name) ? <p className="break-all text-xs text-olive">{String(watch(field.name))}</p> : null}
          {uploadError && <p className="text-xs text-[#7a2e22]">{uploadError}</p>}
        </div>
      ) : (
        <input id={`f-${field.name}`}
          type={field.type === "number" ? "number" : field.type}
          step={field.step ?? (field.type === "number" ? "any" : undefined)}
          {...register(field.name)} placeholder={field.placeholder} className={inputCls} />
      )}
      {field.help && <p className="mt-1 text-xs text-charcoal/50">{field.help}</p>}
      {err && <p className="mt-1 text-xs text-[#7a2e22]">{err}</p>}
    </div>
  );
}

export function EntityManager({
  title, fields, columns, rows, saveAction, deleteAction, moveAction,
  createLabel = "Add new", emptyText = "Nothing here yet.", readOnly = false,
  defaults = {},
}: {
  title: string;
  fields: FieldSpec[];
  columns: { key: string; label: string }[];
  rows: EntityRow[];
  saveAction: SaveAction;
  deleteAction?: RowAction;
  moveAction?: MoveAction;
  createLabel?: string;
  emptyText?: string;
  readOnly?: boolean;
  defaults?: Record<string, unknown>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<EntityRow | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<EntityRow | null>(null);
  const [busy, setBusy] = useState(false);
  const pageSize = 15;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.searchText.toLowerCase().includes(q)) : rows;
  }, [rows, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);

  const form = useForm({ resolver: zodResolver(schemaFor(fields)) as never });
  const openForm = (row: EntityRow | "new") => {
    setEditing(row);
    const values: Record<string, unknown> = {};
    for (const f of fields)
      values[f.name] = row === "new"
        ? defaults[f.name] ?? (f.type === "checkbox" ? false : f.type === "multiselect" ? [] : f.type === "select" ? f.options?.[0]?.value ?? "" : "")
        : row.values[f.name] ?? (f.type === "checkbox" ? false : "");
    form.reset(values);
  };
  const submit = form.handleSubmit(async (values) => {
    setBusy(true);
    const result = await saveAction(csrfToken(), editing === "new" || !editing ? null : editing.id, values as Record<string, unknown>);
    setBusy(false);
    if (result.ok) { toast.show("ok", result.message); setEditing(null); router.refresh(); }
    else toast.show("error", result.error);
  });
  const runRow = async (fn: () => Promise<ActionResult>) => {
    setBusy(true);
    const result = await fn();
    setBusy(false);
    if (result.ok) { toast.show("ok", result.message); router.refresh(); }
    else toast.show("error", result.error);
  };

  return (
    <section className="mb-10 border border-charcoal/15 bg-ivory">
      <div className="flex flex-wrap items-center gap-3 border-b border-charcoal/10 px-4 py-3.5 sm:px-5">
        <h2 className="display text-2xl">{title}</h2>
        <span className="text-xs text-charcoal/50">{filtered.length} item{filtered.length === 1 ? "" : "s"}</span>
        <div className="relative ml-auto">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-charcoal/40" />
          <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Search…" aria-label={`Search ${title}`}
            className="w-44 border border-charcoal/25 bg-ivory py-2 pl-9 pr-3 text-sm outline-none focus:border-gold sm:w-56" />
        </div>
        {!readOnly && (
          <button onClick={() => openForm("new")} className="btn btn-dark !px-4 !py-2.5 !text-[11px]">
            <Plus size={14} /> {createLabel}
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-charcoal/55">{query ? "No matches for that search." : emptyText}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-charcoal/10 text-[11px] uppercase tracking-[.16em] text-charcoal/55">
                {columns.map((c) => <th key={c.key} className="px-4 py-3 font-medium sm:px-5">{c.label}</th>)}
                {!readOnly && <th className="px-4 py-3 text-right font-medium sm:px-5">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className="border-b border-charcoal/5 hover:bg-cream/50">
                  {columns.map((c) => <td key={c.key} className="max-w-[280px] truncate px-4 py-3 sm:px-5">{row.cells[c.key] ?? "—"}</td>)}
                  {!readOnly && (
                    <td className="whitespace-nowrap px-4 py-3 text-right sm:px-5">
                      {moveAction && (
                        <>
                          <button aria-label="Move up" disabled={busy} onClick={() => runRow(() => moveAction(csrfToken(), row.id, -1))} className="p-1.5 text-charcoal/60 hover:text-olive"><ArrowUp size={15} /></button>
                          <button aria-label="Move down" disabled={busy} onClick={() => runRow(() => moveAction(csrfToken(), row.id, 1))} className="p-1.5 text-charcoal/60 hover:text-olive"><ArrowDown size={15} /></button>
                        </>
                      )}
                      <button aria-label="Edit" onClick={() => openForm(row)} className="p-1.5 text-charcoal/60 hover:text-olive"><Pencil size={15} /></button>
                      {deleteAction && (
                        <button aria-label="Delete" onClick={() => setConfirmDelete(row)} className="p-1.5 text-charcoal/60 hover:text-[#7a2e22]"><Trash2 size={15} /></button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between px-5 py-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">← Previous</button>
          <span className="text-charcoal/55">Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next →</button>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-charcoal/60 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true">
          <form onSubmit={submit} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto bg-ivory p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="display text-3xl">{editing === "new" ? createLabel : `Edit — ${title}`}</h3>
              <button type="button" aria-label="Close" onClick={() => setEditing(null)} className="p-2"><X size={20} /></button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map((f) => (
                <div key={f.name} className={f.type === "textarea" || f.type === "multiselect" || f.type === "image" ? "sm:col-span-2" : ""}>
                  <FieldInput field={f} form={form as never} />
                </div>
              ))}
            </div>
            <div className="mt-6 flex gap-3">
              <button type="submit" disabled={busy} className="btn btn-dark disabled:opacity-50">
                {busy ? "Saving…" : "Save"}
              </button>
              <button type="button" onClick={() => setEditing(null)} className="btn border border-charcoal/30">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {confirmDelete && deleteAction && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-charcoal/60 p-5" role="alertdialog" aria-modal="true">
          <div className="w-full max-w-md bg-ivory p-6">
            <h3 className="display text-2xl">Delete this item?</h3>
            <p className="mt-3 text-sm leading-6 text-charcoal/65">
              {confirmDelete.cells[columns[0].key]} — this cannot be undone. The deletion is audit-logged.
            </p>
            <div className="mt-6 flex gap-3">
              <button disabled={busy} className="btn bg-[#7a2e22] text-ivory disabled:opacity-50"
                onClick={async () => { await runRow(() => deleteAction(csrfToken(), confirmDelete.id)); setConfirmDelete(null); }}>
                {busy ? "Deleting…" : "Delete"}
              </button>
              <button onClick={() => setConfirmDelete(null)} className="btn border border-charcoal/30">Keep it</button>
            </div>
          </div>
        </div>
      )}
      {toast.node}
    </section>
  );
}
