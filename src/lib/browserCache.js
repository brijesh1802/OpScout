const PREFIX = "opscout.v2";
const DETAIL_INDEX = `${PREFIX}.detail-index`;
const MAX_DETAILS = 12;

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readJson(key) {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readPackages(source) {
  const stored = readJson(`${PREFIX}.packages.${source}`);
  return Array.isArray(stored?.packages) ? stored.packages : null;
}

export function writePackages(source, packages) {
  writeJson(`${PREFIX}.packages.${source}`, { savedAt: Date.now(), packages });
}

export function deletePackages(source) {
  storage()?.removeItem(`${PREFIX}.packages.${source}`);
}

export function readDetail(key) {
  const index = readJson(DETAIL_INDEX);
  if (!Array.isArray(index) || !index.includes(key)) return null;
  const detail = readJson(`${PREFIX}.detail.${key}`);
  return detail?.channels ? detail : null;
}

export function writeDetail(key, detail) {
  const store = storage();
  if (!store) return;

  const index = (readJson(DETAIL_INDEX) || []).filter((item) => item !== key);
  index.unshift(key);
  const removed = index.splice(MAX_DETAILS);

  let saved = writeJson(`${PREFIX}.detail.${key}`, detail);
  if (!saved) {
    for (const old of index.slice(1)) store.removeItem(`${PREFIX}.detail.${old}`);
    saved = writeJson(`${PREFIX}.detail.${key}`, detail);
  }
  if (!saved) return;
  for (const old of removed) store.removeItem(`${PREFIX}.detail.${old}`);
  writeJson(DETAIL_INDEX, index.slice(0, MAX_DETAILS));
}

export function deleteDetail(key) {
  const store = storage();
  if (!store) return;
  store.removeItem(`${PREFIX}.detail.${key}`);
  const index = (readJson(DETAIL_INDEX) || []).filter((item) => item !== key);
  writeJson(DETAIL_INDEX, index);
}
