import { useEffect, useRef, useState } from "react";
import { CLUSTER_VERSIONS } from "../lib/clusterVersions.js";

const OPTIONS = [
  { value: "", label: "Any OpenShift version" },
  ...CLUSTER_VERSIONS.map((version) => ({ value: version, label: version })),
];

function optionId(id, value) {
  return `${id}-opt-${value || "any"}`;
}

export default function ClusterVersionSelect({ id, value, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const pendingFocus = useRef(null);
  const selected = OPTIONS.find((option) => option.value === value) ?? OPTIONS[0];

  useEffect(() => {
    if (!open) return undefined;

    function onPointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open || pendingFocus.current == null) return;
    const optionValue = pendingFocus.current;
    pendingFocus.current = null;
    document.getElementById(optionId(id, optionValue))?.focus();
  }, [open, id]);

  function openMenu(optionValue = value) {
    pendingFocus.current = optionValue;
    setOpen(true);
  }

  function closeMenu({ focusTrigger = false } = {}) {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }

  function choose(optionValue) {
    onChange(optionValue);
    closeMenu({ focusTrigger: true });
  }

  function onTriggerKeyDown(event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openMenu(event.key === "ArrowUp" ? OPTIONS[OPTIONS.length - 1].value : value);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
    }
  }

  function onOptionKeyDown(event, index) {
    const move = (next) => {
      event.preventDefault();
      document.getElementById(optionId(id, OPTIONS[next].value))?.focus();
    };
    if (event.key === "ArrowDown") move(Math.min(OPTIONS.length - 1, index + 1));
    else if (event.key === "ArrowUp") move(Math.max(0, index - 1));
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(OPTIONS.length - 1);
    else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu({ focusTrigger: true });
    }
  }

  return (
    <div ref={rootRef} className="relative z-20 flex items-center gap-2">
      <label id={`${id}-label`} htmlFor={id} className="shrink-0 text-sm font-medium text-ink">
        Cluster
      </label>
      <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={onTriggerKeyDown}
        className={
          open
            ? "flex min-w-[13.5rem] items-center justify-between gap-3 rounded-lg border border-ink bg-paper px-3 py-2 text-left font-mono text-sm text-ink"
            : "flex min-w-[13.5rem] items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3 py-2 text-left font-mono text-sm text-ink hover:border-ink"
        }
      >
        <span className="truncate">{selected.label}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={open ? "h-4 w-4 shrink-0 rotate-180 text-muted" : "h-4 w-4 shrink-0 text-muted"}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="absolute top-full right-0 z-30 mt-1 max-h-64 w-max min-w-full overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-2xl"
        >
          {OPTIONS.map((option, index) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value || "any"} role="presentation">
                <button
                  id={optionId(id, option.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => choose(option.value)}
                  onKeyDown={(event) => onOptionKeyDown(event, index)}
                  className={
                    isSelected
                      ? "flex w-full items-center justify-between gap-3 rounded-lg bg-solid px-2.5 py-1.5 text-left font-mono text-sm text-solid-ink"
                      : "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left font-mono text-sm text-ink hover:bg-raised focus:bg-raised"
                  }
                >
                  <span className="whitespace-nowrap">{option.label}</span>
                  {isSelected ? (
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M3.5 8.2 6.4 11 12.5 5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      </div>
    </div>
  );
}
