import ErrorState from "./ErrorState.jsx";
import PackageCard from "./PackageCard.jsx";

function SkeletonGrid() {
  return (
    <ul aria-hidden="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 9 }, (_, index) => (
        <li key={index} className="h-24 animate-pulse rounded-lg border border-line bg-surface" />
      ))}
    </ul>
  );
}

export default function PackageList({
  source,
  status,
  packages,
  totalCount,
  query,
  error,
  onRetry,
  onSelect,
}) {
  if (status === "error") {
    return (
      <ErrorState
        title="The catalog could not be loaded"
        message={error?.message || `Packages for ${source} could not be loaded.`}
        onRetry={onRetry}
      />
    );
  }

  if (status === "loading" && packages.length === 0) {
    return (
      <div role="status">
        <span className="sr-only">Loading packages from {source}</span>
        <SkeletonGrid />
      </div>
    );
  }

  if (status === "ready" && totalCount === 0) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-surface px-4 py-10 text-center">
        <h2 className="font-display text-lg font-semibold">No packages in this catalog</h2>
        <p className="mt-1 text-sm text-muted">{source} did not return any operator packages.</p>
      </div>
    );
  }

  if (status === "ready" && packages.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-surface px-4 py-10 text-center">
        <h2 className="font-display text-lg font-semibold">No matching packages</h2>
        <p className="mt-1 text-sm text-muted">
          Nothing in {source} has a name containing “{query.trim()}”.
        </p>
      </div>
    );
  }

  return (
    <ul aria-label="Operator packages" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {packages.map((pkg) => (
        <PackageCard key={pkg.package_name} pkg={pkg} query={query} onSelect={onSelect} />
      ))}
    </ul>
  );
}
