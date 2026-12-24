// Server-safe admin UI bits (no "use client"): usable from server pages.
export const filterInputCls =
  "border border-charcoal/25 bg-ivory px-3 py-2.5 text-sm outline-none focus:border-gold";

export function Badge({ text, tone = "grey" }: {
  text: string; tone?: "olive" | "gold" | "red" | "grey";
}) {
  return (
    <span className={`inline-block px-2 py-0.5 text-[11px] uppercase tracking-[.12em] ${
      tone === "olive" ? "bg-olive text-ivory" : tone === "gold" ? "bg-gold text-charcoal"
      : tone === "red" ? "bg-[#7a2e22] text-ivory" : "bg-cream text-charcoal/70"}`}>{text}</span>
  );
}
export const badge = (text: string, tone: "olive" | "gold" | "red" | "grey" = "grey") => (
  <Badge text={text} tone={tone} />
);
