export default function Header() {
  return (
    <div>
      <p className="font-mono text-xs font-medium tracking-wide text-brand uppercase">OpenShift</p>
      <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">OpScout</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted sm:text-base">
        Browse operator packages, channels, and the OpenShift versions each release supports.
        Built for OpenShift consultants.
      </p>
    </div>
  );
}
