import Link from "next/link";
export function PhasePlaceholder({ title, phase, body }: { title: string; phase: string; body: string }) {
  return (
    <section className="mx-auto flex min-h-[82vh] max-w-4xl flex-col items-start justify-center px-5 pb-24 pt-36 md:px-10">
      <p className="text-xs uppercase tracking-[.35em] text-gold-deep">{phase}</p>
      <h1 className="display mt-6 text-6xl leading-none md:text-7xl">{title}</h1>
      <div className="rule my-9 w-24" />
      <p className="max-w-xl leading-8 text-charcoal/70">{body}</p>
      <Link href="/" className="btn btn-dark mt-10">Return Home</Link>
    </section>
  );
}
