export default function Loading() {
  return (
    <div className="pt-20" aria-busy="true" aria-label="Loading menu">
      <div className="mx-auto max-w-7xl px-5 pb-28 pt-14 md:px-10 md:pt-20">
        <div className="h-3 w-40 animate-pulse bg-cream" />
        <div className="display mt-6 text-6xl text-charcoal/30 md:text-8xl">Our Menu</div>
        <div className="mt-14 grid gap-x-14 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex animate-pulse gap-5 border-b border-charcoal/10 py-6">
              <div className="h-28 w-28 shrink-0 bg-cream" />
              <div className="flex-1 space-y-3 py-1">
                <div className="h-3 w-24 bg-cream" /><div className="h-6 w-3/4 bg-cream" /><div className="h-3 w-full bg-cream" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
