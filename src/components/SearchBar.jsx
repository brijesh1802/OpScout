export default function SearchBar({ value, onChange, statusText }) {
  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-1">
      <div className="flex items-end justify-between gap-3">
        <label htmlFor="package-search" className="text-sm font-medium text-ink">
          Search packages
        </label>
        <p className="text-sm text-muted" aria-live="polite">
          {statusText}
        </p>
      </div>
      <div className="relative">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          id="package-search"
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Filter by package name"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-md border border-line bg-paper py-2.5 pr-24 pl-10 font-mono text-sm text-ink placeholder:font-sans placeholder:text-muted"
        />
        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-2">
          {value ? (
            <button
              type="button"
              onClick={() => onChange("")}
              className="rounded px-2 py-1 text-xs font-medium text-ink hover:bg-raised"
            >
              Clear
            </button>
          ) : (
            <kbd className="hidden rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-muted sm:inline">
              /
            </kbd>
          )}
        </div>
      </div>
    </form>
  );
}
