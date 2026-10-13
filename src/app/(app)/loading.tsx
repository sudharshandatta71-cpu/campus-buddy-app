/** Shown instantly while a page's server work finishes, so navigation never feels stuck. */
export default function AppLoading() {
  return (
    <div className="mx-auto max-w-[1380px] animate-pulse px-4 py-6 sm:px-8 sm:py-8 lg:px-12" aria-busy="true" aria-label="Loading">
      <div className="flex items-center gap-4">
        <div className="size-14 rounded-[20px] bg-maroon-900/10" />
        <div className="space-y-2">
          <div className="h-6 w-56 rounded-lg bg-maroon-900/10" />
          <div className="h-4 w-80 max-w-[60vw] rounded-lg bg-maroon-900/[0.07]" />
        </div>
      </div>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-44 rounded-[28px] bg-maroon-900/[0.06]" />
        ))}
      </div>
      <div className="mt-5 h-72 rounded-[28px] bg-maroon-900/[0.05]" />
    </div>
  );
}
