"use client";
import { useState } from "react";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true); setMessage(null); setError(null);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { setMessage(data.message ?? "Thank you — you are subscribed."); setEmail(""); }
      else setError(data.error ?? "We could not subscribe you. Please try again.");
    } catch { setError("Network error. Please try again."); }
    finally { setSubmitting(false); }
  };

  return (
    <form onSubmit={submit} className="mt-6 max-w-sm">
      <label htmlFor="newsletter-email" className="text-sm text-ivory/70">
        Seasonal menus and evenings, occasionally.
      </label>
      <div className="mt-3 flex">
        <input id="newsletter-email" type="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
          className="min-w-0 flex-1 border border-ivory/25 bg-transparent px-4 py-3 text-sm text-ivory placeholder:text-ivory/40 focus:border-gold focus:outline-none" />
        <button type="submit" disabled={submitting}
          className="btn btn-gold shrink-0 !px-5 !py-3 disabled:opacity-45">
          {submitting ? "Joining…" : "Subscribe"}
        </button>
      </div>
      <div className="hidden" aria-hidden="true">
        <label>Website<input tabIndex={-1} autoComplete="off" value={website}
          onChange={(e) => setWebsite(e.target.value)} /></label>
      </div>
      {message && <p role="status" className="mt-3 text-sm text-gold">{message}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
    </form>
  );
}
