function highlightName(name, query) {
  const term = query.trim();
  if (!term) return name;
  const index = name.toLowerCase().indexOf(term.toLowerCase());
  if (index < 0) return name;
  return (
    <>
      {name.slice(0, index)}
      <mark className="rounded-sm bg-brand/30 text-ink">{name.slice(index, index + term.length)}</mark>
      {name.slice(index + term.length)}
    </>
  );
}

export default function PackageCard({ pkg, query, onSelect }) {
  return (
    <li className="h-full">
      <button
        type="button"
        onClick={() => onSelect(pkg.package_name)}
        className="group flex h-full w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-left hover:border-ink"
      >
        <span className="font-mono text-[15px] leading-6 font-medium break-words text-ink">
          {highlightName(pkg.package_name, query)}
        </span>
        <span aria-hidden="true" className="shrink-0 text-muted group-hover:text-brand">
          →
        </span>
      </button>
    </li>
  );
}
