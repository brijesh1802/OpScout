const API_BASE = "https://catalog.redhat.com/api/containers/v1";

export const PACKAGE_PAGE_SIZE = 100;
export const BUNDLE_PAGE_SIZE = 100;
const BUNDLE_CONCURRENCY = 4;
const MAX_PAGES = 500;

const BUNDLE_FIELDS = [
  "package",
  "channel_name",
  "csv_display_name",
  "csv_name",
  "csv_metadata_description",
  "version",
  "version_original",
  "ocp_version",
  "is_default_channel",
  "latest_in_channel",
  "provider",
  "organization",
  "replaces",
  "skip_range",
  "skips",
];

// Pyxis only honors include paths prefixed with the response envelope.
const BUNDLE_INCLUDE = BUNDLE_FIELDS.map((field) => `data.${field}`).join(",");

function rsqlToken(value) {
  const text = String(value);
  if (/^[A-Za-z0-9_.:@/-]+$/.test(text)) return text;
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

async function getJson(url, signal) {
  let response;
  try {
    response = await fetch(url, { signal });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new Error("The catalog could not be reached. Check your connection and try again.");
  }

  if (!response.ok) {
    let detail = response.statusText || "Unexpected response";
    try {
      const body = await response.json();
      if (typeof body?.detail === "string" && body.detail.trim()) {
        detail = body.detail.trim();
      } else if (typeof body?.title === "string" && body.title.trim()) {
        detail = body.title.trim();
      }
    } catch {
      // The error body is not JSON.
    }
    if (detail.length > 280) detail = `${detail.slice(0, 277)}...`;
    throw new Error(`Catalog request failed (${response.status}): ${detail}`);
  }

  return response.json();
}

function packagesUrl(source, page) {
  const url = new URL(`${API_BASE}/operators/packages`);
  url.searchParams.set("filter", `source==${rsqlToken(source)}`);
  url.searchParams.set("page_size", String(PACKAGE_PAGE_SIZE));
  url.searchParams.set("page", String(page));
  url.searchParams.set("sort_by", "package_name[asc]");
  return url;
}

function bundlesUrl(packageName, source, page, { pageSize, include }) {
  const url = new URL(`${API_BASE}/operators/bundles`);
  // organization matches the selected catalog so packages that share a name
  // across sources do not mix their channels.
  url.searchParams.set(
    "filter",
    `package==${rsqlToken(packageName)} and organization==${rsqlToken(source)}`,
  );
  url.searchParams.set("page_size", String(pageSize));
  url.searchParams.set("page", String(page));
  if (include) url.searchParams.set("include", BUNDLE_INCLUDE);
  return url;
}

export function catalogSearchUrl(packageName) {
  const url = new URL("https://catalog.redhat.com/en/search");
  url.searchParams.set("q", packageName);
  url.searchParams.set("searchType", "software");
  url.searchParams.set("deployed_as", "Operator");
  return url.toString();
}

export async function fetchAllPackages(source, { signal, onProgress } = {}) {
  const collected = [];
  let total = null;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const json = await getJson(packagesUrl(source, page), signal);
    const batch = Array.isArray(json.data) ? json.data : [];
    if (typeof json.total === "number") total = json.total;
    collected.push(...batch);
    onProgress?.({ loaded: collected.length, total });

    if (batch.length < PACKAGE_PAGE_SIZE) break;
    if (total != null && collected.length >= total) break;
  }

  const unique = new Map();
  for (const item of collected) {
    if (item?.package_name) unique.set(item.package_name, item);
  }

  return [...unique.values()].sort((a, b) => a.package_name.localeCompare(b.package_name));
}

async function mapPages(pageCount, concurrency, loadPage) {
  const results = new Array(pageCount);
  let nextPage = 0;
  let failure = null;

  async function worker() {
    while (!failure) {
      const page = nextPage;
      if (page >= pageCount) return;
      nextPage += 1;
      try {
        results[page] = await loadPage(page);
      } catch (error) {
        if (!failure) failure = error;
        return;
      }
    }
  }

  const workers = Math.max(1, Math.min(concurrency, pageCount));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  if (failure) throw failure;
  return results.flat();
}

export async function fetchAllBundles(packageName, source, { signal, onProgress } = {}) {
  // A one-row probe keeps pagination metadata. Field filtering omits `total`.
  const probe = await getJson(bundlesUrl(packageName, source, 0, { pageSize: 1, include: false }), signal);
  const total = typeof probe.total === "number" ? probe.total : null;
  onProgress?.({ loaded: 0, total });

  if (total === 0) return [];

  const pageCount = total == null ? null : Math.ceil(total / BUNDLE_PAGE_SIZE);
  if (pageCount != null && pageCount > MAX_PAGES) {
    throw new Error("This package has more catalog pages than the explorer will load.");
  }

  if (pageCount != null) {
    let loaded = 0;
    return mapPages(pageCount, BUNDLE_CONCURRENCY, async (page) => {
      const json = await getJson(
        bundlesUrl(packageName, source, page, { pageSize: BUNDLE_PAGE_SIZE, include: true }),
        signal,
      );
      const batch = Array.isArray(json.data) ? json.data : [];
      loaded += batch.length;
      onProgress?.({ loaded, total });
      return batch;
    });
  }

  const collected = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const json = await getJson(
      bundlesUrl(packageName, source, page, { pageSize: BUNDLE_PAGE_SIZE, include: true }),
      signal,
    );
    const batch = Array.isArray(json.data) ? json.data : [];
    collected.push(...batch);
    onProgress?.({ loaded: collected.length, total: null });
    if (batch.length < BUNDLE_PAGE_SIZE) break;
  }
  return collected;
}
