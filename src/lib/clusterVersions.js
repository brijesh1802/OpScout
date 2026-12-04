export const CLUSTER_VERSIONS = [
  "5.2",
  "5.1",
  "5.0",
  ...Array.from({ length: 12 }, (_, index) => `4.${23 - index}`),
];

export function normalizeClusterVersion(value) {
  const text = String(value ?? "").trim();
  return CLUSTER_VERSIONS.includes(text) ? text : "";
}
