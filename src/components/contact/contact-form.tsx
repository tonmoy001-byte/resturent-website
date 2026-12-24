"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { normalizeBdPhone } from "@/lib/orders/validation";

const formSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80),
  email: z.string().trim().email("Enter a valid email").max(254),
  phone: z.union([z.literal(""), z.string().trim().refine((v) => normalizeBdPhone(v) !== null, "Enter a valid Bangladeshi mobile number (01…)")]),
  subject: z.string().trim().min(3, "Please add a subject").max(120),
  message: z.string().trim().min(10, "Please write a little more").max(2000),
  website: z.string().max(200),
});
type FormValues = z.infer<typeof formSchema>;
const inputCls = "w-full border border-charcoal/25 bg-transparent px-4 py-3 focus:border-gold focus:outline-none aria-[invalid=true]:border-red-700";
const labelCls = "mb-2 block text-xs uppercase tracking-[.2em] text-charcoal/60";
const errCls = "mt-2 text-sm text-red-800";

export function ContactForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", email: "", phone: "", subject: "", message: "", website: "" },
  });
  const { register, handleSubmit, setError, formState: { errors } } = form;

  const onSubmit = async (values: FormValues) => {
    if (submitting) return;
    setSubmitting(true); setServerError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { setSent(data.message ?? "Thank you — your message has been received."); return; }
      if (Array.isArray(data.issues))
        for (const issue of data.issues)
          if (issue.path in values) setError(issue.path as keyof FormValues, { message: issue.message });
      setServerError(data.error ?? "We could not send your message. Please try again.");
    } catch { setServerError("Network error. Your message may not have been sent."); }
    finally { setSubmitting(false); }
  };

  if (sent)
    return (
      <div className="border border-olive/40 bg-cream px-7 py-10 text-center">
        <CheckCircle2 className="mx-auto text-olive" size={40} strokeWidth={1.1} />
        <p className="display mt-5 text-3xl">Message received.</p>
        <p className="mt-3 text-sm text-charcoal/65">{sent}</p>
      </div>
    );

  const field = (name: keyof FormValues, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      <input id={name} className={inputCls} aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined} {...props} {...register(name)} />
      {errors[name] && <p id={`${name}-error`} role="alert" className={errCls}>{errors[name]?.message}</p>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        {field("name", "Your name", { autoComplete: "name", placeholder: "Your name" })}
        {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
        {field("phone", "Mobile number (optional)", { inputMode: "tel", autoComplete: "tel", placeholder: "01XXXXXXXXX" })}
        {field("subject", "Subject", { placeholder: "How can we help?" })}
      </div>
      <div>
        <label htmlFor="message" className={labelCls}>Message</label>
        <textarea id="message" rows={6} maxLength={2000} className={inputCls}
          aria-invalid={Boolean(errors.message)}
          placeholder="Private dining, events, feedback — tell us everything."
          {...register("message")} />
        {errors.message && <p role="alert" className={errCls}>{errors.message.message}</p>}
      </div>
      <div className="hidden" aria-hidden="true">
        <label>Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label>
      </div>
      {serverError && <p role="alert" className="border border-red-800/40 bg-red-50 px-5 py-4 text-sm text-red-900">{serverError}</p>}
      <button type="submit" disabled={submitting} className="btn btn-dark w-full disabled:opacity-45 sm:w-auto">
        {submitting ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
