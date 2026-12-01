/**
 * What the design studio shows while it loads: the studio's own outline
 * (app bar, canvas, tool bar) with a spinner and a progress line, so a phone
 * user sees the editor arriving instead of a blank page with one sentence.
 * Kept free of studio imports: the router loads it before the studio code.
 */
function StudioLoading({ message = "Loading the design studio…" }) {
  return (
    <div className="flex h-dvh flex-col bg-ink-100" role="status" aria-live="polite">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-ink-100 bg-white px-3">
        <span className="size-8 rounded-lg bg-ink-100" />
        <span className="h-3 w-32 rounded-full bg-ink-100" />
        <span className="ml-auto h-8 w-24 rounded-lg bg-brand-500/30" />
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl bg-white px-6 py-8 text-center shadow-panel">
          <span
            className="size-10 animate-spin rounded-full border-4 border-ink-100 border-t-brand-500"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-ink-900">{message}</p>
          <span className="studio-loading-bar h-1.5 w-full overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
            <span className="block h-full w-1/3 rounded-full bg-brand-500" />
          </span>
          <p className="text-xs text-ink-500">Getting your canvas, fonts and tools ready</p>
        </div>
      </div>
      <div className="flex h-16 shrink-0 items-center gap-2 border-t border-ink-100 bg-white px-3 lg:hidden">
        {Array.from({ length: 5 }).map((_, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={index} className="h-10 flex-1 rounded-lg bg-ink-100" />
        ))}
      </div>
    </div>
  );
}

export default StudioLoading;
