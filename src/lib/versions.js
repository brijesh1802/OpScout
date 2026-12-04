function tokenize(value) {
  return String(value ?? "")
    .split(/[^0-9A-Za-z]+/)
    .filter(Boolean)
    .map((part) => (/^\d+$/.test(part) ? Number(part) : part.toLowerCase()));
}

/**
 * Compare catalog versions. Numeric segments compare as numbers, so 1.10.0
 * sorts after 1.9.0. A trailing rebuild number such as 1.0.0-9 sorts after
 * 1.0.0, which matches how OpenShift operator rebuilds are published.
 */
export function compareVersions(left, right) {
  const a = tokenize(left);
  const b = tokenize(right);
  const length = Math.max(a.length, b.length);

  for (let index = 0; index < length; index += 1) {
    const aPart = a[index] ?? 0;
    const bPart = b[index] ?? 0;
    if (aPart === bPart) continue;
    if (typeof aPart === "number" && typeof bPart === "number") {
      return aPart - bPart;
    }
    return String(aPart).localeCompare(String(bPart));
  }

  return 0;
}
