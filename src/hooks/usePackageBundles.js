import { useEffect, useState } from "react";
import { fetchAllBundles } from "../api/catalog.js";
import { deleteDetail, readDetail, writeDetail } from "../lib/browserCache.js";
import { groupBundles } from "../lib/groupBundles.js";

const detailCache = new Map();

function loadingState() {
  return {
    status: "loading",
    detail: null,
    error: null,
    progress: { loaded: 0, total: null },
  };
}

function readyState(detail) {
  return {
    status: "ready",
    detail,
    error: null,
    progress: { loaded: detail.bundleCount, total: detail.bundleCount },
  };
}

function cacheKeyFor(source, packageName) {
  return `${source}::${packageName}`;
}

function cachedDetail(key) {
  if (detailCache.has(key)) return detailCache.get(key);
  const stored = readDetail(key);
  if (!stored) return null;
  detailCache.set(key, stored);
  return stored;
}

export function usePackageBundles(source, packageName) {
  const cacheKey = cacheKeyFor(source, packageName);
  const [reloadKey, setReloadKey] = useState(0);
  const [trackedKey, setTrackedKey] = useState(cacheKey);
  const [state, setState] = useState(() => {
    const cached = packageName ? cachedDetail(cacheKey) : null;
    return cached ? readyState(cached) : loadingState();
  });

  if (packageName && trackedKey !== cacheKey) {
    setTrackedKey(cacheKey);
    const cached = cachedDetail(cacheKey);
    setState(cached ? readyState(cached) : loadingState());
  }

  useEffect(() => {
    if (!packageName) return undefined;

    const key = cacheKeyFor(source, packageName);
    if (!cachedDetail(key)) setState(loadingState());

    const controller = new AbortController();
    let active = true;

    fetchAllBundles(packageName, source, {
      signal: controller.signal,
      onProgress: (progress) => {
        if (!active) return;
        setState((current) => {
          if (current.status === "ready" && current.detail) return current;
          return { ...current, status: "loading", progress };
        });
      },
    })
      .then((bundles) => {
        if (!active) return;
        const detail = groupBundles(bundles);
        detailCache.set(key, detail);
        writeDetail(key, detail);
        setState(readyState(detail));
      })
      .catch((error) => {
        if (!active || error?.name === "AbortError") return;
        const still = cachedDetail(key);
        if (still) {
          setState(readyState(still));
          return;
        }
        setState({
          status: "error",
          detail: null,
          error,
          progress: { loaded: 0, total: null },
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [source, packageName, reloadKey]);

  function retry() {
    detailCache.delete(cacheKey);
    deleteDetail(cacheKey);
    setState(loadingState());
    setReloadKey((value) => value + 1);
  }

  return { ...state, retry };
}
