import { useEffect, useState } from "react";
import { fetchAllPackages } from "../api/catalog.js";
import { deletePackages, readPackages, writePackages } from "../lib/browserCache.js";

const memoryPackages = new Map();

function loadingState() {
  return {
    status: "loading",
    packages: [],
    error: null,
    progress: { loaded: 0, total: null },
  };
}

function readyState(packages) {
  return {
    status: "ready",
    packages,
    error: null,
    progress: { loaded: packages.length, total: packages.length },
  };
}

function cachedPackages(source) {
  if (memoryPackages.has(source)) return memoryPackages.get(source);
  const stored = readPackages(source);
  if (!stored) return null;
  memoryPackages.set(source, stored);
  return stored;
}

export function useCatalog(source) {
  const [reloadKey, setReloadKey] = useState(0);
  const [trackedSource, setTrackedSource] = useState(source);
  const [state, setState] = useState(() => {
    const cached = cachedPackages(source);
    return cached ? readyState(cached) : loadingState();
  });

  if (trackedSource !== source) {
    setTrackedSource(source);
    const cached = cachedPackages(source);
    setState(cached ? readyState(cached) : loadingState());
  }

  useEffect(() => {
    const cached = cachedPackages(source);
    if (!cached) setState(loadingState());

    const controller = new AbortController();
    let active = true;

    fetchAllPackages(source, {
      signal: controller.signal,
      onProgress: (progress) => {
        if (!active) return;
        setState((current) => {
          if (current.status === "ready" && current.packages.length > 0) return current;
          return { ...current, status: "loading", progress };
        });
      },
    })
      .then((packages) => {
        if (!active) return;
        memoryPackages.set(source, packages);
        writePackages(source, packages);
        setState(readyState(packages));
      })
      .catch((error) => {
        if (!active || error?.name === "AbortError") return;
        const still = cachedPackages(source);
        if (still) {
          setState(readyState(still));
          return;
        }
        setState({
          status: "error",
          packages: [],
          error,
          progress: { loaded: 0, total: null },
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [source, reloadKey]);

  function retry() {
    memoryPackages.delete(source);
    deletePackages(source);
    setState(loadingState());
    setReloadKey((value) => value + 1);
  }

  return { ...state, retry };
}
