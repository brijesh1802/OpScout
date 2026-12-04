import { rangeCoversRelease, sameRelease } from "./ocpRanges.js";

export function versionSupports(version, release) {
  return version.ocpVersions.some((item) => sameRelease(item.version, release));
}

export function channelSupports(channel, release) {
  return channel.versions.some((version) => versionSupports(version, release));
}

export function channelIsDefaultFor(channel, release) {
  return channel.defaultRanges.some((range) => rangeCoversRelease(range, release));
}

export function csvFor(version, release) {
  if (!version) return "";
  if (release) {
    const match = version.ocpVersions.find((item) => sameRelease(item.version, release) && item.csvName);
    if (match?.csvName) return match.csvName;
  }
  return version.csvNames?.[0] || "";
}

/** Latest version in one channel for one OpenShift release, or the newest that supports it. */
export function channelReleaseVersion(channel, release) {
  const candidates = (channel?.versions ?? []).filter((version) => versionSupports(version, release));
  return (
    candidates.find((item) => item.ocpVersions.some((ocp) => sameRelease(ocp.version, release) && ocp.latest)) ||
    candidates[0] ||
    null
  );
}

/**
 * The channel OLM would pick for a cluster release, and the version that is
 * latest in that channel on that release.
 */
export function installTarget(detail, release) {
  const channels = detail?.channels ?? [];
  if (!release) return { channels, channel: null, version: null, isDefault: false };

  const supporting = channels.filter((channel) => channelSupports(channel, release));
  const channel = supporting.find((item) => channelIsDefaultFor(item, release)) || null;
  const version = channel ? channelReleaseVersion(channel, release) : null;

  return {
    channels: supporting,
    channel,
    version,
    isDefault: Boolean(channel),
  };
}
