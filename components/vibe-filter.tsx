"use client";

import type { VibeFilter } from "@/lib/studio";

const OPTIONS: Array<{ id: VibeFilter; label: string }> = [
  { id: "open", label: "Open & Ambient" },
  { id: "jazzy", label: "Rich & Jazzy" },
  { id: "all", label: "All" },
];

export function VibeFilterBar({
  value,
  onChange,
}: {
  value: VibeFilter;
  onChange: (value: VibeFilter) => void;
}) {
  return (
    <div className="glass flex rounded-full p-1" role="radiogroup" aria-label="Vibe filter">
      {OPTIONS.map((option) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.id)}
            className={`min-h-11 flex-1 rounded-full px-1.5 text-[11px] leading-tight font-semibold ${
              selected ? "bg-amber text-onfill" : "text-muted"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
