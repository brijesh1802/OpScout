import { compareVersions } from "./versions.js";

function clean(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

function asBool(value) {
  return value === true || value === "true";
}

function versionLabel(bundle) {
  return clean(bundle.version_original) || clean(bundle.version) || clean(bundle.csv_name) || "unknown";
}

function cleanItems(value) {
  const collected = [];
  const source = typeof value === "string" ? [value] : Array.isArray(value) ? value : [];
  for (const item of source) {
    if (typeof item === "string" && item.trim()) {
      collected.push(item.trim());
    } else if (item && typeof item === "object") {
      const text = clean(item.name) || clean(item.version) || clean(item.csvName) || clean(item.csv);
      if (text) collected.push(text);
    }
  }
  return collected;
}

function ocpKey(value) {
  const match = String(value).match(/^(\d+)\.(\d+)/);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]) };
}

/**
 * Collapse per-release "latest" flags into ranges such as 4.12–4.16 → 3.0.0.
 * A range stays together only when the OpenShift minors are consecutive and
 * they resolve to the same operator version.
 */
function rangesAreContiguous(last, ocp) {
  const previous = last ? ocpKey(last.to) : null;
  const current = ocpKey(ocp);
  return Boolean(
    previous &&
      current &&
      previous.major === current.major &&
      current.minor === previous.minor + 1,
  );
}

function compressOcps(ocpVersions) {
  const ranges = [];
  const sorted = [...ocpVersions].sort((a, b) => compareVersions(a, b));

  for (const ocp of sorted) {
    const last = ranges[ranges.length - 1];
    if (last && rangesAreContiguous(last, ocp)) {
      last.to = ocp;
    } else {
      ranges.push({ from: ocp, to: ocp });
    }
  }

  return ranges;
}

function rangeCovers(range, ocp) {
  return compareVersions(range.from, ocp) <= 0 && compareVersions(ocp, range.to) <= 0;
}

function latestRangesFor(versions) {
  const byOcp = new Map();

  for (const version of versions) {
    for (const ocp of version.ocpVersions) {
      if (!ocp.latest) continue;
      const current = byOcp.get(ocp.version);
      if (!current || compareVersions(version.version, current) > 0) {
        byOcp.set(ocp.version, version.version);
      }
    }
  }

  const ranges = [];
  const pairs = [...byOcp.entries()].sort((a, b) => compareVersions(a[0], b[0]));

  for (const [ocp, version] of pairs) {
    const last = ranges[ranges.length - 1];
    if (last && last.version === version && rangesAreContiguous(last, ocp)) {
      last.to = ocp;
    } else {
      ranges.push({ from: ocp, to: ocp, version });
    }
  }

  return ranges;
}

function pickDisplayMeta(bundles) {
  const ranked = bundles
    .filter((bundle) => clean(bundle.csv_display_name) || clean(bundle.csv_metadata_description))
    .sort((a, b) => {
      const aDefault = asBool(a.is_default_channel);
      const bDefault = asBool(b.is_default_channel);
      if (aDefault !== bDefault) return aDefault ? -1 : 1;
      return compareVersions(versionLabel(b), versionLabel(a));
    });

  const named = ranked.find((bundle) => clean(bundle.csv_display_name));
  const described = ranked.find((bundle) => clean(bundle.csv_metadata_description));

  return {
    displayName: named ? clean(named.csv_display_name) : "",
    description: described ? clean(described.csv_metadata_description) : "",
  };
}

/**
 * Collapse Pyxis bundles into channels and versions.
 * Each API row is one bundle for a channel on one OpenShift release.
 */
export function groupBundles(bundles) {
  const rows = Array.isArray(bundles) ? bundles.filter(Boolean) : [];
  const channelMap = new Map();
  const providers = new Set();
  let organization = "";

  for (const bundle of rows) {
    const provider = clean(bundle.provider);
    if (provider) providers.add(provider);
    if (!organization) organization = clean(bundle.organization);

    const channelName = clean(bundle.channel_name) || "unknown";
    if (!channelMap.has(channelName)) {
      channelMap.set(channelName, {
        name: channelName,
        defaultOcps: new Set(),
        defaultWithoutOcp: false,
        versions: new Map(),
      });
    }

    const channel = channelMap.get(channelName);
    const label = versionLabel(bundle);
    if (!channel.versions.has(label)) {
      channel.versions.set(label, {
        version: label,
        csvNames: new Set(),
        ocpVersions: new Map(),
        latestWithoutOcp: false,
        replaces: new Set(),
        skipRanges: new Set(),
        skips: new Set(),
      });
    }

    const entry = channel.versions.get(label);
    const csvName = clean(bundle.csv_name);
    if (csvName) entry.csvNames.add(csvName);
    const replaces = clean(bundle.replaces);
    if (replaces) entry.replaces.add(replaces);
    const skipRange = clean(bundle.skip_range);
    if (skipRange) entry.skipRanges.add(skipRange);
    for (const skipped of cleanItems(bundle.skips)) entry.skips.add(skipped);

    const ocp = clean(bundle.ocp_version);
    const latest = asBool(bundle.latest_in_channel);
    const isDefault = asBool(bundle.is_default_channel);
    if (ocp) {
      const previous = entry.ocpVersions.get(ocp);
      const csvFromLatest = Boolean((previous?.csvFromLatest && previous.csvName) || (latest && csvName));
      let nextCsv = previous?.csvName || "";
      if (latest && csvName) nextCsv = csvName;
      else if (!nextCsv && csvName) nextCsv = csvName;
      entry.ocpVersions.set(ocp, {
        version: ocp,
        latest: Boolean(previous?.latest || latest),
        csvName: nextCsv,
        csvFromLatest,
      });
      if (isDefault) channel.defaultOcps.add(ocp);
    } else if (latest) {
      entry.latestWithoutOcp = true;
    }
    if (isDefault && !ocp) channel.defaultWithoutOcp = true;
  }

  const channels = [...channelMap.values()]
    .map((channel) => {
      const versions = [...channel.versions.values()]
        .map((entry) => {
          const ocpVersions = [...entry.ocpVersions.values()]
            .map(({ version, latest, csvName }) => ({ version, latest, csvName: csvName || "" }))
            .sort((a, b) => compareVersions(a.version, b.version));
          const byText = (left, right) => left.localeCompare(right);
          return {
            version: entry.version,
            csvNames: [...entry.csvNames].sort(byText),
            ocpVersions,
            latest: entry.latestWithoutOcp || ocpVersions.some((item) => item.latest),
            replaces: [...entry.replaces].sort(byText),
            skipRanges: [...entry.skipRanges].sort(byText),
            skips: [...entry.skips].sort(byText),
          };
        })
        .sort((a, b) => compareVersions(b.version, a.version));

      const supportedOcps = new Set(versions.flatMap((version) => version.ocpVersions.map((ocp) => ocp.version)));
      const defaultRanges = compressOcps(channel.defaultOcps);
      const defaultForAllSupported =
        supportedOcps.size === 0
          ? channel.defaultWithoutOcp
          : [...supportedOcps].every((ocp) => channel.defaultOcps.has(ocp));

      return {
        name: channel.name,
        isDefault: channel.defaultWithoutOcp || channel.defaultOcps.size > 0,
        defaultForAllSupported,
        defaultRanges,
        latestRanges: latestRangesFor(versions),
        versions,
      };
    });

  const newestDefaultOcp = channels.reduce((best, channel) => {
    for (const range of channel.defaultRanges) {
      if (!best || compareVersions(range.to, best) > 0) best = range.to;
    }
    return best;
  }, null);

  for (const channel of channels) {
    channel.currentDefault = Boolean(
      newestDefaultOcp && channel.defaultRanges.some((range) => rangeCovers(range, newestDefaultOcp)),
    );
  }

  channels.sort((a, b) => {
    const rank = (channel) => {
      if (channel.currentDefault) return 0;
      if (channel.isDefault) return 1;
      return 2;
    };
    return rank(a) - rank(b) || a.name.localeCompare(b.name);
  });

  const meta = pickDisplayMeta(rows);

  return {
    displayName: meta.displayName,
    description: meta.description,
    providers: [...providers].sort((a, b) => a.localeCompare(b)),
    organization,
    bundleCount: rows.length,
    hasDefaultChannel: channels.some((channel) => channel.isDefault),
    channels,
  };
}
