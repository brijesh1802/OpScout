import { useEffect, useState } from "react";
import { copyText } from "../lib/copyText.js";

export default function CopyButton({ label, text }) {
  const [notice, setNotice] = useState("");
  const empty = !text;

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 1600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <button
      type="button"
      disabled={empty}
      onClick={async () => {
        try {
          await copyText(text);
          setNotice("Copied");
        } catch {
          setNotice("Copy failed");
        }
      }}
      className="rounded-lg border border-line bg-raised px-3 py-1.5 text-xs font-medium text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-50"
    >
      {notice || label}
    </button>
  );
}
