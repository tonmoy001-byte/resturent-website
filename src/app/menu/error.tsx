"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="pt-20">
      <section className="mx-auto max-w-3xl px-5 py-28 text-center">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Our Menu</p>
        <h1 className="display mt-6 text-5xl">The menu could not be loaded.</h1>
        <p className="mx-auto mt-5 max-w-md leading-8 text-charcoal/65">Please try again in a moment. If it keeps happening, the restaurant can help by phone once contact details are published.</p>
        <button onClick={reset} className="btn btn-dark mt-10">Try again</button>
      </section>
    </div>
  );
}
