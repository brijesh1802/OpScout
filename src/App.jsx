import { useCallback, useEffect, useMemo, useState } from "react";
import ClusterVersionSelect from "./components/ClusterVersionSelect.jsx";
import Footer from "./components/Footer.jsx";
import Header from "./components/Header.jsx";
import PackageDetailModal from "./components/PackageDetailModal.jsx";
import PackageList from "./components/PackageList.jsx";
import SearchBar from "./components/SearchBar.jsx";
import SourceSelector from "./components/SourceSelector.jsx";
import { useCatalog } from "./hooks/useCatalog.js";
import { normalizeClusterVersion } from "./lib/clusterVersions.js";
import { buildPageUrl, readViewState } from "./lib/urlState.js";

function statusText({ status, progress, query, matchCount, totalCount }) {
  if (status === "loading") {
    const loaded = progress.loaded ?? 0;
    if (progress.total != null) {
      return `Loading packages… ${loaded.toLocaleString()} of ${progress.total.toLocaleString()}`;
    }
    return `Loading packages… ${loaded.toLocaleString()}`;
  }

  if (status !== "ready") return "";
  if (query.trim()) {
    return `${matchCount.toLocaleString()} of ${totalCount.toLocaleString()} packages`;
  }
  return `${totalCount.toLocaleString()} packages`;
}

export default function App() {
  const initial = readViewState(window.location.search);
  const [source, setSource] = useState(initial.source);
  const [query, setQuery] = useState(initial.query);
  const [selectedName, setSelectedName] = useState(initial.packageName);
  const [channel, setChannel] = useState(initial.channel);
  const [ocp, setOcp] = useState(initial.ocp);
  const { status, packages, error, progress, retry } = useCatalog(source);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return packages;
    return packages.filter((pkg) => pkg.package_name.toLowerCase().includes(term));
  }, [packages, query]);

  const pageUrl = buildPageUrl(
    { source, query: query.trim(), packageName: selectedName, channel, ocp },
    window.location.pathname,
  );

  useEffect(() => {
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== pageUrl) window.history.replaceState(null, "", pageUrl);
  }, [pageUrl]);

  const closeDetail = useCallback(() => {
    setSelectedName(null);
    setChannel(null);
  }, []);

  const handleChannelChange = useCallback((next) => {
    setChannel(next || null);
  }, []);

  function handleSourceChange(nextSource) {
    setSource(nextSource);
    setSelectedName(null);
    setChannel(null);
  }

  function openPackage(name) {
    setSelectedName(name);
    setChannel(null);
  }

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (selectedName) return;
      event.preventDefault();
      document.getElementById("package-search")?.focus();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selectedName]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden" inert={selectedName ? true : undefined}>
      <a
        href="#catalog"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-solid focus:px-3 focus:py-2 focus:text-solid-ink"
      >
        Skip to packages
      </a>
      <div className="h-1 bg-brand" />
      <header className="mx-auto w-full max-w-6xl shrink-0 px-4 pt-4 sm:px-6">
        <Header />
      </header>
      <div className="z-30 mt-4 shrink-0 border-y border-line bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SourceSelector value={source} onChange={handleSourceChange} />
            <ClusterVersionSelect
              id="cluster-version"
              value={ocp}
              onChange={(value) => setOcp(normalizeClusterVersion(value))}
            />
          </div>
          <SearchBar
            value={query}
            onChange={setQuery}
            statusText={statusText({
              status,
              progress,
              query,
              matchCount: filtered.length,
              totalCount: packages.length,
            })}
          />
        </div>
      </div>

      <main id="catalog" className="mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-y-auto px-4 py-3 sm:px-6">
        <PackageList
          source={source}
          status={status}
          packages={filtered}
          totalCount={packages.length}
          query={query}
          error={error}
          onRetry={retry}
          onSelect={openPackage}
        />
      </main>

      <Footer />

      {selectedName ? (
        <PackageDetailModal
          source={source}
          packageName={selectedName}
          initialChannel={channel}
          query={query.trim()}
          ocp={ocp}
          onOcpChange={(value) => setOcp(normalizeClusterVersion(value))}
          onChannelChange={handleChannelChange}
          onClose={closeDetail}
        />
      ) : null}
    </div>
  );
}
