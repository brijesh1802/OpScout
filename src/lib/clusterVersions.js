export const CLUSTER_VERSIONS = [
  ...Array.from({ length: 12 }, (_, index) => `4.${12 + index}`),
  "5.0",
  "5.1",
  "5.2",
];

export function normalizeClusterVersion(value) {
  const text = String(value ?? "").trim();
  return CLUSTER_VERSIONS.includes(text) ? text : "";
}
