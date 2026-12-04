import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { catalogSearchUrl } from "../api/catalog.js";
import { useDialog } from "../hooks/useDialog.js";
import { usePackageBundles } from "../hooks/usePackageBundles.js";
import { channelIsDefaultFor, channelReleaseVersion, csvFor, installTarget, versionSupports } from "../lib/installTarget.js";
import { compressVersions, formatRanges, sameRelease } from "../lib/ocpRanges.js";
import { subscriptionFields, subscriptionManifest } from "../lib/subscription.js";
import { buildPageUrl } from "../lib/urlState.js";
import { compareVersions } from "../lib/versions.js";
import ClusterVersionSelect from "./ClusterVersionSelect.jsx";
import CopyButton from "./CopyButton.jsx";
import ErrorState from "./ErrorState.jsx";

function plural(count, noun) {
  return `${count.toLocaleString()} ${count === 1 ? noun : `${noun}s`}`;
}

function newestHead(channel) {
  if (!channel?.latestRanges?.length) return null;
  return channel.latestRanges.reduce((best, range) => (compareVersions(range.to, best.to) > 0 ? range : best));
}

function hasUpgrade(version) {
  return Boolean(version?.replaces?.length || version?.skipRanges?.length || version?.skips?.length);
}

function latestOnRelease(version, release) {
  if (!release) return version.latest;
  return version.ocpVersions.some((item) => sameRelease(item.version, release) && item.latest);
}

function pickChannelName(detail, release) {
  const target = installTarget(detail, release);
  if (target.channel) return target.channel.name;
  if (release && target.channels[0]) return target.channels[0].name;
  return detail?.channels?.[0]?.name || null;
}

function shareUrl({ source, query, packageName, channel, ocp }) {
  const path = buildPageUrl(
    { source, query, packageName, channel, ocp },
    window.location.pathname,
  );
  return new URL(path, window.location.origin).toString();
}

function UpgradePath({ version }) {
  if (!hasUpgrade(version)) {
    return (
      <p className="text-sm text-muted">
        No replaces, skip range, or skipped version is listed for this build.
      </p>
    );
  }

  const rows = [
    ["Replaces", version.replaces],
    ["Skip range", version.skipRanges],
    ["Skips", version.skips],
  ].filter(([, values]) => values?.length);

  return (
    <dl className="grid gap-2">
      {rows.map(([label, values]) => (
        <div key={label}>
          <dt className="text-[11px] font-medium tracking-wide text-muted uppercase">{label}</dt>
          <dd className="mt-0.5 font-mono text-xs break-words text-ink">{values.join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}

function InstallCard({
  packageName,
  source,
  channel,
  version,
  ocp,
  defaultChannelName,
  onOpenDefault,
}) {
  const csv = csvFor(version, ocp);
  const manifest = csv
    ? subscriptionManifest({ packageName, channel: channel.name, csv, source })
    : "";
  const fields = csv
    ? subscriptionFields({ packageName, channel: channel.name, csv, source })
    : "";
  const isDefault = channelIsDefaultFor(channel, ocp);

  return (
    <section className="mt-3 rounded-xl border border-line bg-raised px-3 py-3">
      <p className="text-[11px] font-medium tracking-wide text-muted uppercase">Install on OpenShift {ocp}</p>
      {version ? (
        <p className="mt-1 text-sm leading-6 text-ink">
          Channel <span className="font-mono">{channel.name}</span>
          {isDefault ? " is the default for this release" : ""}
          {" · "}
          <span className="font-mono">{version.version}</span>
        </p>
      ) : (
        <p className="mt-1 text-sm leading-6 text-ink">
          {channel.name} does not list a version for OpenShift {ocp}.
        </p>
      )}
      {version && !isDefault && defaultChannelName ? (
        <button type="button" onClick={onOpenDefault} className="mt-1 text-sm font-medium text-brand hover:underline">
          Open the default channel ({defaultChannelName})
        </button>
      ) : null}
      {version && !isDefault && !defaultChannelName ? (
        <p className="mt-1 text-sm text-muted">No channel is marked default for OpenShift {ocp}.</p>
      ) : null}
      <p className="mt-1 font-mono text-xs break-words text-muted">
        {csv || "No starting CSV is listed for this release."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton label="Copy manifest" text={manifest} />
        <CopyButton label="Copy fields" text={fields} />
      </div>
      {version ? (
        <div className="mt-3">
          <UpgradePath version={version} />
        </div>
      ) : null}
      {manifest ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium text-ink">Preview manifest</summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-paper p-3 font-mono text-xs leading-5 text-ink">{manifest}</pre>
          <p className="mt-2 text-xs leading-5 text-muted">
            Namespace is openshift-operators. Change it before you apply this. Approval is Manual because startingCSV pins the version.
          </p>
        </details>
      ) : null}
    </section>
  );
}

function ChannelNav({ channels, selectedName, query, onQuery, onSelect, release }) {
  const term = query.trim().toLowerCase();
  const visible = term ? channels.filter((channel) => channel.name.toLowerCase().includes(term)) : channels;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-line px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-ink">Channels</p>
          <span className="text-xs text-muted">{channels.length}</span>
        </div>
        {release ? <p className="mt-1 text-xs text-muted">OpenShift {release}</p> : null}
        {channels.length > 6 ? (
          <input
            type="search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Find a channel"
            aria-label="Find a channel"
            className="mt-2 w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 font-mono text-xs text-ink placeholder:font-sans placeholder:text-muted"
          />
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2" role="listbox" aria-label="Channels">
        {visible.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted">No channel matches “{query.trim()}”.</p>
        ) : (
          visible.map((channel) => {
            const selected = channel.name === selectedName;
            const count = release
              ? channel.versions.filter((version) => versionSupports(version, release)).length
              : channel.versions.length;
            const showDefault = release ? channelIsDefaultFor(channel, release) : channel.currentDefault;
            return (
              <button
                key={channel.name}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onSelect(channel.name)}
                className={
                  selected
                    ? "mb-1 flex w-full flex-col rounded-lg border border-solid bg-solid px-3 py-2 text-left text-solid-ink"
                    : "mb-1 flex w-full flex-col rounded-lg border border-transparent px-3 py-2 text-left text-ink hover:bg-raised"
                }
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs leading-5 break-words">{channel.name}</span>
                  {showDefault ? (
                    <span
                      className={
                        selected
                          ? "shrink-0 rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-solid-ink uppercase"
                          : "shrink-0 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-white uppercase"
                      }
                    >
                      Default
                    </span>
                  ) : null}
                </span>
                <span className={selected ? "mt-0.5 text-[11px] text-solid-ink/70" : "mt-0.5 text-[11px] text-muted"}>
                  {plural(count, "version")}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

function VersionRow({ version, open, onToggle, release, install, packageName, source, channelName }) {
  const support = formatRanges(compressVersions(version.ocpVersions.map((item) => item.version)));
  const latestOn = formatRanges(
    compressVersions(version.ocpVersions.filter((item) => item.latest).map((item) => item.version)),
  );
  const csv = csvFor(version, release);
  const csvLabel = csv || (version.csvNames.length > 1 ? `${version.csvNames.length} CSV names` : "");
  const manifest = csv ? subscriptionManifest({ packageName, channel: channelName, csv, source }) : "";
  const fields = csv ? subscriptionFields({ packageName, channel: channelName, csv, source }) : "";

  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="grid w-full grid-cols-1 gap-1 px-4 py-3 text-left hover:bg-raised md:grid-cols-[minmax(8rem,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-4"
      >
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-medium text-ink">{version.version}</span>
            {install ? (
              <span className="rounded-full bg-solid px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-solid-ink uppercase">
                Install
              </span>
            ) : null}
          </span>
          {csvLabel ? (
            <span className="mt-0.5 block truncate font-mono text-[11px] text-muted" title={version.csvNames.join(", ")}>
              {csvLabel}
            </span>
          ) : null}
        </span>
        <span className="min-w-0 text-sm text-ink">
          <span className="text-muted md:hidden">OpenShift </span>
          {support || "Not listed"}
        </span>
        <span className="min-w-0 text-sm text-ink">
          <span className="text-muted md:hidden">Latest on </span>
          {latestOn || "—"}
        </span>
      </button>
      {open ? (
        <div className="border-t border-dashed border-line bg-paper px-4 py-3">
          {version.csvNames.length > 1 ? (
            <p className="mb-2 font-mono text-xs break-words text-muted">{version.csvNames.join(", ")}</p>
          ) : null}
          {version.ocpVersions.length === 0 ? (
            <p className="text-sm text-muted">No OpenShift release is listed for this version.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {version.ocpVersions.map((item) => {
                const cluster = release && sameRelease(item.version, release);
                return (
                  <li key={item.version}>
                    <span
                      className={
                        item.latest
                          ? "inline-flex items-center gap-1 rounded-md bg-solid px-2 py-1 font-mono text-xs text-solid-ink"
                          : "inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 font-mono text-xs text-ink"
                      }
                    >
                      {item.version}
                      {item.latest ? <span className="font-sans text-[10px] tracking-wide uppercase">Latest</span> : null}
                      {cluster ? <span className="font-sans text-[10px] tracking-wide uppercase">Cluster</span> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-3">
            <UpgradePath version={version} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton label="Copy manifest" text={manifest} />
            <CopyButton label="Copy fields" text={fields} />
          </div>
          {manifest ? (
            <p className="mt-2 text-xs leading-5 text-muted">
              Namespace is openshift-operators. Change it before you apply this.
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function ChannelDetail({
  channel,
  mode,
  onMode,
  openVersion,
  onOpenVersion,
  release,
  filterToRelease,
  packageName,
  source,
  defaultChannelName,
  onOpenDefault,
}) {
  const head = newestHead(channel);
  const headLabel = head ? formatRanges([head]) : "";
  const releaseVersion = release ? channelReleaseVersion(channel, release) : null;
  const showDefault = release ? channelIsDefaultFor(channel, release) : channel.currentDefault;
  let versions = channel.versions;
  if (filterToRelease) versions = versions.filter((version) => versionSupports(version, release));
  if (mode === "latest") versions = versions.filter((version) => latestOnRelease(version, release));
  const emptyMessage =
    mode === "latest"
      ? release
        ? `No version in this channel is flagged as latest for OpenShift ${release}.`
        : "No version in this channel is flagged as latest for an OpenShift release."
      : release
        ? `No version in this channel lists OpenShift ${release}.`
        : "This channel has no versions.";
  const supportingCount = filterToRelease
    ? channel.versions.filter((version) => versionSupports(version, release)).length
    : channel.versions.length;
  const countLabel =
    mode === "latest"
      ? `${versions.length.toLocaleString()} of ${supportingCount.toLocaleString()} versions`
      : filterToRelease
        ? `${versions.length.toLocaleString()} of ${channel.versions.length.toLocaleString()} versions`
        : plural(versions.length, "version");

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="border-b border-line px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-mono text-base font-medium break-words text-ink">{channel.name}</h3>
          {showDefault ? (
            <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-medium text-white">
              Default channel
            </span>
          ) : null}
        </div>
        {channel.defaultRanges.length > 0 && !(showDefault && channel.defaultForAllSupported && !release) ? (
          <p className="mt-1 text-sm text-muted">
            {showDefault ? "Default" : "Default channel"} for OpenShift {formatRanges(channel.defaultRanges)}.
          </p>
        ) : null}
        {release ? (
          <InstallCard
            packageName={packageName}
            source={source}
            channel={channel}
            version={releaseVersion}
            ocp={release}
            defaultChannelName={defaultChannelName}
            onOpenDefault={onOpenDefault}
          />
        ) : head ? (
          <p className="mt-3 rounded-xl bg-raised px-3 py-2.5 text-sm leading-6 text-ink">
            Current head: OpenShift {headLabel} uses <span className="font-mono">{head.version}</span>.
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">No version is flagged as latest in this channel.</p>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-line p-0.5" role="group" aria-label="Version filter">
            {[
              ["all", "All versions"],
              ["latest", "Latest only"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => onMode(value)}
                className={
                  mode === value
                    ? "rounded-md bg-solid px-3 py-1.5 text-xs font-medium text-solid-ink"
                    : "rounded-md px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
                }
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">{countLabel}</p>
        </div>
      </div>

      <div>
        <div className="sticky top-0 z-10 hidden border-b border-line bg-surface px-4 py-2 text-[11px] font-medium tracking-wide text-muted uppercase md:grid md:grid-cols-[minmax(8rem,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-4 sm:px-5">
          <span>Version</span>
          <span>OpenShift</span>
          <span>Latest on</span>
        </div>

        {versions.length === 0 ? (
          <p className="px-4 py-8 text-sm text-muted sm:px-5">{emptyMessage}</p>
        ) : (
          <ul>
            {versions.map((version) => (
              <VersionRow
                key={version.version}
                version={version}
                open={openVersion === version.version}
                onToggle={() => onOpenVersion(openVersion === version.version ? null : version.version)}
                release={release}
                install={Boolean(releaseVersion && version.version === releaseVersion.version)}
                packageName={packageName}
                source={source}
                channelName={channel.name}
              />
            ))}
          </ul>
        )}
        <p className="px-4 py-3 text-xs leading-5 text-muted sm:px-5">
          Open a version to see each OpenShift release, the upgrade path, and a subscription you can copy. A filled release is where this version is the latest in the channel.
        </p>
      </div>
    </div>
  );
}

function LoadingBlock({ packageName, progress }) {
  const loaded = progress.loaded ?? 0;
  const total = progress.total;
  const percent = total ? Math.min(100, Math.round((loaded / total) * 100)) : null;

  return (
    <div role="status" className="px-5 py-8" aria-live="polite">
      <p className="font-medium text-ink">Loading {packageName}</p>
      <p className="mt-1 text-sm text-muted">
        {total != null
          ? `${loaded.toLocaleString()} of ${total.toLocaleString()} bundles`
          : `${loaded.toLocaleString()} bundles loaded`}
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper">
        <div
          className="h-full rounded-full bg-brand transition-[width]"
          style={{ width: percent == null ? "35%" : `${Math.max(percent, 4)}%` }}
        />
      </div>
    </div>
  );
}

export default function PackageDetailModal({
  source,
  packageName,
  initialChannel,
  query,
  ocp,
  onOcpChange,
  onChannelChange,
  onClose,
}) {
  const containerRef = useDialog(onClose);
  const { status, detail, error, progress, retry } = usePackageBundles(source, packageName);
  const viewKey = `${source}::${packageName}`;
  const [trackedKey, setTrackedKey] = useState(viewKey);
  const [trackedOcp, setTrackedOcp] = useState(ocp);
  const [channelName, setChannelName] = useState(initialChannel || null);
  const [preferInstall, setPreferInstall] = useState(!initialChannel && Boolean(ocp));
  const [channelQuery, setChannelQuery] = useState("");
  const [mode, setMode] = useState("all");
  const [openVersion, setOpenVersion] = useState(null);

  if (trackedKey !== viewKey) {
    setTrackedKey(viewKey);
    setTrackedOcp(ocp);
    setChannelName(initialChannel || null);
    setPreferInstall(!initialChannel && Boolean(ocp));
    setChannelQuery("");
    setMode("all");
    setOpenVersion(null);
  } else if (trackedOcp !== ocp) {
    setTrackedOcp(ocp);
    setPreferInstall(Boolean(ocp));
    setMode("all");
    setOpenVersion(null);
  }

  if (status === "ready" && detail) {
    const names = new Set(detail.channels.map((channel) => channel.name));
    if (preferInstall) {
      const next = pickChannelName(detail, ocp);
      setPreferInstall(false);
      if (next !== channelName) setChannelName(next);
    } else if (!channelName || !names.has(channelName)) {
      const next = pickChannelName(detail, ocp);
      if (next !== channelName) setChannelName(next);
    }
  }

  const channels = detail?.channels ?? [];
  const selected = channels.find((channel) => channel.name === channelName) ?? null;
  const target = installTarget(detail, ocp);
  const restricted = Boolean(ocp && target.channels.length > 0);
  const navChannels = restricted
    ? channels.filter((channel) => target.channels.some((item) => item.name === channel.name) || channel.name === selected?.name)
    : channels;

  useEffect(() => {
    if (!selected?.name) return;
    onChannelChange(selected.name);
  }, [selected?.name, onChannelChange]);

  function selectChannel(name) {
    setPreferInstall(false);
    setChannelName(name);
    setMode("all");
    setOpenVersion(null);
  }

  const title = detail?.displayName || packageName;
  const showPackageName = title !== packageName;
  const provider = detail?.providers?.length ? detail.providers.join(", ") : status === "ready" ? "Provider not listed" : "";
  const link = shareUrl({
    source,
    query,
    packageName,
    channel: selected?.name || initialChannel,
    ocp,
  });

  return createPortal(
    <div ref={containerRef} className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="package-detail-title"
        className="absolute inset-0 flex flex-col overflow-hidden bg-surface md:inset-y-3 md:right-3 md:left-auto md:w-[min(1080px,calc(100%-1.5rem))] md:rounded-2xl md:border md:border-line md:shadow-2xl"
      >
        <header className="shrink-0 border-b border-line px-4 py-4 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] tracking-wide text-muted uppercase">{source}</p>
              <h2 id="package-detail-title" className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                {title}
              </h2>
              {showPackageName ? (
                <p className="mt-0.5 font-mono text-sm break-words text-muted">{packageName}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:border-ink"
            >
              Close
            </button>
          </div>
          {status === "ready" && detail.bundleCount > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="text-ink">{provider}</span>
              <span aria-hidden="true">·</span>
              <span>{plural(detail.channels.length, "channel")}</span>
              <span aria-hidden="true">·</span>
              <span>{plural(detail.bundleCount, "bundle")}</span>
              <a
                className="font-medium text-brand underline-offset-2 hover:underline"
                href={catalogSearchUrl(packageName)}
                target="_blank"
                rel="noreferrer"
              >
                Search on catalog.redhat.com
              </a>
            </div>
          ) : null}
          {detail?.description ? (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink">{detail.description}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <ClusterVersionSelect id="cluster-version-drawer" value={ocp} onChange={onOcpChange} />
            <CopyButton label="Copy link" text={link} />
          </div>
        </header>

        {status === "loading" ? <LoadingBlock packageName={packageName} progress={progress} /> : null}

        {status === "error" ? (
          <div className="px-4 py-5 sm:px-5">
            <ErrorState
              title="Bundle details could not be loaded"
              message={error?.message || `Bundles for ${packageName} could not be loaded.`}
              onRetry={retry}
            />
          </div>
        ) : null}

        {status === "ready" && detail.bundleCount === 0 ? (
          <div className="px-4 py-10 text-center sm:px-5">
            <h3 className="font-display text-lg font-semibold">No bundles in this catalog</h3>
            <p className="mt-1 text-sm text-muted">
              {source} has no published bundles for {packageName}.
            </p>
          </div>
        ) : null}

        {status === "ready" && detail.bundleCount > 0 ? (
          <div className="flex min-h-0 flex-1 flex-col">
            {ocp && target.channels.length === 0 ? (
              <p className="shrink-0 border-b border-line px-4 py-2 text-sm text-muted sm:px-5">
                No channel lists OpenShift {ocp}. Showing every channel.
              </p>
            ) : null}
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <div className="border-b border-line px-4 py-3 md:hidden">
              <label htmlFor="channel-select" className="text-xs font-medium tracking-wide text-muted uppercase">
                Channel
              </label>
              <select
                id="channel-select"
                value={selected?.name ?? ""}
                onChange={(event) => selectChannel(event.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-sm text-ink"
              >
                {navChannels.map((channel) => (
                  <option key={channel.name} value={channel.name}>
                    {channel.name}
                    {(ocp ? channelIsDefaultFor(channel, ocp) : channel.currentDefault) ? " (default)" : ""} ·{" "}
                    {plural(
                      ocp ? channel.versions.filter((version) => versionSupports(version, ocp)).length : channel.versions.length,
                      "version",
                    )}
                  </option>
                ))}
              </select>
            </div>
            <aside className="hidden h-full min-h-0 w-72 shrink-0 overflow-hidden border-r border-line md:block">
              <ChannelNav
                channels={navChannels}
                selectedName={selected?.name}
                query={channelQuery}
                onQuery={setChannelQuery}
                onSelect={selectChannel}
                release={restricted ? ocp : ""}
              />
            </aside>
            <div className="flex min-h-0 flex-1 flex-col">
              {selected ? (
                <ChannelDetail
                  channel={selected}
                  mode={mode}
                  onMode={(next) => {
                    setMode(next);
                    setOpenVersion(null);
                  }}
                  openVersion={openVersion}
                  onOpenVersion={setOpenVersion}
                  release={ocp}
                  filterToRelease={restricted}
                  packageName={packageName}
                  source={source}
                  defaultChannelName={target.channel && target.channel.name !== selected.name ? target.channel.name : ""}
                  onOpenDefault={() => {
                    if (target.channel) selectChannel(target.channel.name);
                  }}
                />
              ) : null}
            </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
