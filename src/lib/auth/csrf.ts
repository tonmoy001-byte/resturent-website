// Pure CSRF helpers (unit-tested). Mutations require BOTH:
//  1. Origin/Referer host matching the request host (or configured site URL)
//  2. Double-submit token: cookie value echoed by the client, timing-safe.
// SameSite=Lax session cookie is the third layer.
import { randomBytes, timingSafeEqual } from "node:crypto";

export const CSRF_COOKIE = "foodpark_csrf";
export const generateCsrfToken = () => randomBytes(32).toString("base64url");

export function csrfTokensMatch(cookieToken: string | null | undefined, submitted: string | null | undefined): boolean {
  if (!cookieToken || !submitted || cookieToken.length < 32) return false;
  const a = Buffer.from(cookieToken);
  const b = Buffer.from(submitted);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function originAllowed(input: {
  origin: string | null;
  referer: string | null;
  host: string | null;
  siteUrl?: string | null;
}): boolean {
  const candidate = input.origin ?? input.referer;
  if (!candidate) return false; // browsers always send Origin on POST actions
  let candidateHost: string;
  try {
    candidateHost = new URL(candidate).host;
  } catch {
    return false;
  }
  if (input.host && candidateHost === input.host) return true;
  if (input.siteUrl) {
    try {
      return candidateHost === new URL(input.siteUrl).host;
    } catch {
      return false;
    }
  }
  return false;
}
