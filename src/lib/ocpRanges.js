import { compareVersions } from "./versions.js";

function minorParts(value) {
  const match = String(value).match(/^(\d+)\.(\d+)/);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]) };
}

/** Collapse consecutive OpenShift minors, such as 4.11, 4.12, 4.13, into 4.11–4.13. */
export function compressVersions(values) {
  const sorted = [...values].sort(compareVersions);
  const ranges = [];

  for (const value of sorted) {
    const last = ranges[ranges.length - 1];
    const previous = last ? minorParts(last.to) : null;
    const current = minorParts(value);
    const contiguous =
      previous &&
      current &&
      previous.major === current.major &&
      current.minor === previous.minor + 1;

    if (last && contiguous) last.to = value;
    else ranges.push({ from: value, to: value });
  }

  return ranges;
}

export function formatRanges(ranges) {
  if (!ranges?.length) return "";
  return ranges.map((range) => (range.from === range.to ? range.from : `${range.from}–${range.to}`)).join(", ");
}

export function sameRelease(left, right) {
  const a = minorParts(left);
  const b = minorParts(right);
  if (!a || !b) return String(left) === String(right);
  return a.major === b.major && a.minor === b.minor;
}

export function rangeCoversRelease(range, release) {
  if (!range || !release) return false;
  return compareVersions(range.from, release) <= 0 && compareVersions(release, range.to) <= 0;
}
