export default function Footer() {
  return (
    <footer className="shrink-0 border-t border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-muted">
          Data comes from the{" "}
          <a
            className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-brand"
            href="https://catalog.redhat.com"
            target="_blank"
            rel="noreferrer"
          >
            Red Hat Ecosystem Catalog
          </a>
          .
        </p>
        <p className="text-ink">
          Brijesh Poojary
          <span className="mx-2 text-muted" aria-hidden="true">
            ·
          </span>
          <span className="text-muted">Made with ❤️ by grok</span>
        </p>
      </div>
    </footer>
  );
}
