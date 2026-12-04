import { SOURCES } from "../lib/sources.js";

export default function SourceSelector({ value, onChange }) {
  return (
    <div role="group" aria-label="Operator catalog source" className="flex flex-wrap gap-2">
      {SOURCES.map((source) => {
        const selected = source.id === value;
        return (
          <button
            key={source.id}
            type="button"
            aria-pressed={selected}
            title={source.hint}
            onClick={() => onChange(source.id)}
            className={
              selected
                ? "rounded-full bg-solid px-3 py-1.5 font-mono text-xs text-solid-ink sm:text-sm"
                : "rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink hover:border-ink sm:text-sm"
            }
          >
            {source.id}
          </button>
        );
      })}
    </div>
  );
}
