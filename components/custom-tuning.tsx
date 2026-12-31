"use client";

import { useMemo, useState } from "react";
import { useStudio } from "@/components/studio-context";
import { createId } from "@/lib/id";
import { capoEffectLine } from "@/lib/music/fretboard";
import { noteName } from "@/lib/music/pitch";
import { resolveTuning } from "@/lib/music/tunings";

const REGISTER = ["", "lowest", "low", "middle", "high", "highest"] as const;

const CHOICES = Array.from({ length: 49 }, (_, index) => {
  const midi = 28 + index;
  const octave = Math.floor(midi / 12) - 1;
  return { midi, label: `${noteName(midi, false)} · ${REGISTER[octave] ?? "note"}` };
});

const OPEN_D = [38, 45, 50, 54, 57, 62];

export function CustomTuningPanel() {
  const { studio, update } = useStudio();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("DADF#AD");
  const [midi, setMidi] = useState<number[]>(OPEN_D);
  const active = useMemo(
    () => resolveTuning(studio.tuningId, studio.customTunings),
    [studio.tuningId, studio.customTunings],
  );

  function save() {
    const trimmed = name.trim().slice(0, 40);
    if (!trimmed) return;
    const id = createId();
    update({
      customTunings: [{ id, name: trimmed, midi }, ...studio.customTunings],
      tuningId: `custom:${id}`,
    });
    setOpen(true);
  }

  return (
    <section className="mb-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="glass flex min-h-14 w-full items-center justify-between rounded-2xl px-4 text-left"
      >
        <span>
          <span className="block text-sm font-semibold">Custom tuning</span>
          <span className="block text-xs text-muted">
            {active.custom ? active.name : "Any six notes, saved on this phone"}
          </span>
        </span>
        <span className="text-muted" aria-hidden>
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open ? (
        <div className="mt-3">
          {active.custom ? (
            <p className="mb-3 text-sm leading-6 text-ink">{capoEffectLine(active.name, active.midi, 0, false)}</p>
          ) : null}
          {studio.customTunings.length > 0 ? (
            <ul className="mb-3 grid gap-2">
              {studio.customTunings.map((tuning) => {
                const selected = studio.tuningId === `custom:${tuning.id}`;
                return (
                  <li key={tuning.id} className="glass flex items-center gap-2 rounded-2xl px-3 py-2">
                    <button
                      type="button"
                      onClick={() => update({ tuningId: `custom:${tuning.id}`, lockedString: null })}
                      className="min-h-11 min-w-0 flex-1 text-left"
                    >
                      <span className="block text-sm font-semibold">{tuning.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {capoEffectLine(tuning.name, tuning.midi, 0, false).split(" · ")[1]}
                      </span>
                    </button>
                    <span className="text-xs font-semibold text-amber">{selected ? "In use" : "Use"}</span>
                    <button
                      type="button"
                      aria-label={`Delete ${tuning.name}`}
                      onClick={() => {
                        const customTunings = studio.customTunings.filter((item) => item.id !== tuning.id);
                        update({
                          customTunings,
                          tuningId: selected ? "standard" : studio.tuningId,
                        });
                      }}
                      className="min-h-11 min-w-11 rounded-xl text-sm text-danger"
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <form
            className="glass rounded-[1.75rem] p-4"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <label className="block text-xs text-muted">
              Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value.slice(0, 40))}
                className="mt-1 min-h-12 w-full rounded-2xl bg-bg px-3 text-base text-ink"
              />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {midi.map((note, index) => (
                <label key={index} className="text-xs text-muted">
                  String {6 - index}
                  <select
                    aria-label={`String ${6 - index}`}
                    value={note}
                    onChange={(event) => {
                      const next = [...midi];
                      next[index] = Number(event.target.value);
                      setMidi(next);
                    }}
                    className="mt-1 min-h-12 w-full rounded-2xl bg-bg px-2 text-sm text-ink"
                  >
                    {CHOICES.map((choice) => (
                      <option key={choice.midi} value={choice.midi}>
                        {choice.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <button type="submit" className="mt-3 min-h-12 w-full rounded-2xl bg-amber text-sm font-semibold text-onfill">
              Save tuning
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
