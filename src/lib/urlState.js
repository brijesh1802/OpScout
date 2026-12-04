import { normalizeClusterVersion } from "./clusterVersions.js";
import { DEFAULT_SOURCE, isKnownSource } from "./sources.js";

export function readViewState(search = "") {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const source = params.get("source");
  return {
    source: isKnownSource(source) ? source : DEFAULT_SOURCE,
    query: params.get("q") ?? "",
    packageName: params.get("package") || null,
    channel: params.get("channel") || null,
    ocp: normalizeClusterVersion(params.get("ocp")),
  };
}

export function buildPageUrl({ source, query, packageName, channel, ocp }, pathname = "/") {
  const params = new URLSearchParams();
  const customSource = source && source !== DEFAULT_SOURCE;
  if (customSource || query || packageName || ocp) {
    if (source) params.set("source", source);
  }
  if (query) params.set("q", query);
  if (packageName) params.set("package", packageName);
  if (packageName && channel) params.set("channel", channel);
  if (ocp) params.set("ocp", ocp);
  const search = params.toString();
  return search ? `${pathname}?${search}` : pathname;
}
