export const DEFAULT_SOURCE = "redhat-operators";

export const SOURCES = [
  { id: "redhat-operators", hint: "Red Hat" },
  { id: "certified-operators", hint: "Certified partners" },
  { id: "community-operators", hint: "Community" },
  { id: "redhat-marketplace", hint: "Marketplace" },
];

export function isKnownSource(source) {
  return SOURCES.some((item) => item.id === source);
}
