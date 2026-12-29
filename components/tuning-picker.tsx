"use client";

import { useEffect } from "react";
import { useStudio } from "@/components/studio-context";
import { pitchNames } from "@/lib/music/fretboard";
import { TUNINGS, resolveTuning } from "@/lib/music/tunings";

export function TuningPicker({ onClose }: { onClose: () => void }) {
  const { studio, update } = useStudio();
  const current = resolveTuning(studio.tuningId, studio.customTunings);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  function choose(id: string) {
    update({ tuningId: id, lockedString: null });
    onClose();
  }

  return (
    <div className="scrim fixed inset-0 z-50 flex items-end justify-center sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tuning-picker-title"
        className="sheet-in pb-safe max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-raised px-4 pt-3 shadow-[var(--elev)] sm:rounded-[28px] sm:pb-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/20" />
        <div className="flex items-center justify-between gap-3">
          <h2 id="tuning-picker-title" className="font-display text-3xl leading-none">
            Tuning
          </h2>
          <button type="button" onClick={onClose} aria-label="Close tuning picker" className="glass flex min-h-11 min-w-11 items-center justify-center rounded-full">
            ×
          </button>
        </div>
        <ul className="mt-4 grid gap-2">
          {TUNINGS.map((tuning) => (
            <TuningRow
              key={tuning.id}
              name={tuning.name}
              notes={pitchNames(tuning.midi, tuning.flats).join(" ")}
              selected={current.id === tuning.id}
              onChoose={() => choose(tuning.id)}
            />
          ))}
          {studio.customTunings.map((tuning) => (
            <TuningRow
              key={tuning.id}
              name={tuning.name}
              notes={pitchNames(tuning.midi, false).join(" ")}
              selected={current.id === `custom:${tuning.id}`}
              onChoose={() => choose(`custom:${tuning.id}`)}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}

function TuningRow({
  name,
  notes,
  selected,
  onChoose,
}: {
  name: string;
  notes: string;
  selected: boolean;
  onChoose: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onChoose}
        aria-pressed={selected}
        className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-4 text-left ${
          selected ? "bg-amber/15 ring-1 ring-amber/40" : "bg-bg"
        }`}
      >
        <span className="min-w-0">
          <span className="block text-base font-semibold">{name}</span>
          <span className="block truncate text-xs text-muted">{notes}</span>
        </span>
        {selected ? <span className="shrink-0 text-sm font-semibold text-amber">In use</span> : null}
      </button>
    </li>
  );
}
