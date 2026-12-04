export default function ErrorState({ title, message, onRetry }) {
  return (
    <div role="alert" className="rounded-lg border border-red-900 bg-red-950/40 px-4 py-5">
      <h2 className="font-display text-lg font-semibold text-brand-dark">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-ink">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-md bg-solid px-3 py-2 text-sm font-medium text-solid-ink hover:bg-white"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}
