"use client";

import { KEY_WHEEL } from "@/lib/music/pitch";

/** All twelve keys on screen at once: two rows of six big buttons. */
export function KeyPicker({
  value,
  onChange,
  label = "Song key",
}: {
  value: number;
  onChange: (pc: number) => void;
  label?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-1.5">
      {KEY_WHEEL.map((key) => {
        const selected = key.pc === value;
        const [sharp, flat] = key.label.split("/");
        return (
          <button
            key={key.pc}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={key.label.replace("/", " or ")}
            onClick={() => onChange(key.pc)}
            className={`flex min-h-12 flex-col items-center justify-center rounded-2xl leading-none transition-colors ${
              selected ? "bg-amber font-semibold text-onfill shadow-[var(--elev)]" : "bg-raised text-ink"
            }`}
          >
            <span className="text-base font-semibold">{sharp}</span>
            {flat ? <span className={`mt-0.5 text-[10px] ${selected ? "text-onfill/80" : "text-muted"}`}>{flat}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
