function yamlScalar(value) {
  const text = String(value ?? "");
  if (!text || /[:#\n{}[\],&*!|>'"%@`]|^\s|\s$/.test(text)) return JSON.stringify(text);
  return text;
}

export function subscriptionFields({ packageName, channel, csv, source }) {
  return [
    `package: ${packageName}`,
    `channel: ${channel}`,
    `startingCSV: ${csv || ""}`,
    `source: ${source}`,
  ].join("\n");
}

export function subscriptionManifest({ packageName, channel, csv, source, namespace = "openshift-operators" }) {
  return [
    "apiVersion: operators.coreos.com/v1alpha1",
    "kind: Subscription",
    "metadata:",
    `  name: ${yamlScalar(packageName)}`,
    `  namespace: ${yamlScalar(namespace)}`,
    "spec:",
    `  channel: ${yamlScalar(channel)}`,
    "  installPlanApproval: Manual",
    `  name: ${yamlScalar(packageName)}`,
    `  source: ${yamlScalar(source)}`,
    "  sourceNamespace: openshift-marketplace",
    `  startingCSV: ${yamlScalar(csv || "")}`,
    "",
  ].join("\n");
}
