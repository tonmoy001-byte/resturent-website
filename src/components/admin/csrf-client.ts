"use client";
/** Read the double-submit CSRF cookie to echo on admin mutations. */
export function csrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)foodpark_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}
