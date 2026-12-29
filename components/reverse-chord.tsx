"use client";

import { useMemo, useState } from "react";
import { ChordDiagram } from "@/components/chord-diagram";
import { hearVoicing } from "@/components/chord-sheet";
import { identifyFrets, layFingers, pitchNames } from "@/lib/music/fretboard";
import type { Mode } from "@/lib/music/pitch";
import type { Tuning } from "@/lib/music/tunings";
import type { DotLabel } from "@/lib/studio";
import type { Voicing } from "@/lib/music/voicing";

export function ReverseChord({
  tuning,
  capo,
  flats,
  mode,
  tonic,
  dotLabel,
}: {
  tuning: Tuning;
  capo: number;
  flats: boolean;
  mode: Mode;
  tonic: number;
  dotLabel: DotLabel;
}) {
  const [frets, setFrets] = useState<number[]>([-1, -1, -1, -1, -1, -1]);
  const names = useMemo(
    () => identifyFrets(tuning.midi, frets, capo, mode, tonic),
    [tuning.midi, frets, capo, mode, tonic],
  );
  const laid = layFingers(frets);
  const symbol = names[0]?.symbol ?? "Shape";
  const voicing: Voicing = {
    id: "reverse",
    symbol,
    frets,
    fingers: laid.fingers,
    barre: laid.barre,
    vibes: [],
    hint: "",
  };
  const labels = pitchNames(tuning.midi, flats);

  function step(index: number, direction: -1 | 1) {
    setFrets((current) => {
      const next = [...current];
      const value = current[index] ?? -1;
      next[index] = Math.max(-1, Math.min(12, value + direction));
      return next;
    });
  }

  return (
    <div>
      <p className="eyebrow">Reverse lookup</p>
      <h2 className="font-display mt-2 text-3xl leading-none">Name a chord</h2>
      <p className="mt-1 text-xs leading-5 text-muted">
        Tap the frets you are holding. The name is what those pitches are in {tuning.name}
        {capo > 0 ? ` with capo ${capo}` : ""}.
      </p>
      <div className="mt-3 grid grid-cols-6 gap-1">
        {labels.map((label, index) => (
          <div key={label + index} className="min-w-0 text-center">
            <p className="text-[10px] font-semibold text-muted">{label}</p>
            <button
              type="button"
              aria-label={`${label} string up a fret`}
              onClick={() => step(index, 1)}
              className="mt-1 flex min-h-11 w-full items-center justify-center rounded-xl border border-ink/10 text-base"
            >
              +
            </button>
            <p className="py-1 text-xs font-semibold tabular-nums">
              {frets[index]! < 0 ? "×" : frets[index] === 0 ? "0" : frets[index]}
            </p>
            <button
              type="button"
              aria-label={`${label} string down a fret`}
              onClick={() => step(index, -1)}
              className="flex min-h-11 w-full items-center justify-center rounded-xl border border-ink/10 text-base"
            >
              −
            </button>
          </div>
        ))}
      </div>
      {frets.some((fret) => fret >= 0) ? (
        <div className="mt-3">
          <p className="font-display text-4xl leading-none">{names[0]?.symbol ?? "Not a named chord"}</p>
          {names.length > 1 ? (
            <p className="mt-1 text-xs text-muted">Also {names.slice(1).map((item) => item.symbol).join(" · ")}</p>
          ) : null}
          <ChordDiagram
            voicing={voicing}
            openMidi={tuning.midi}
            capo={capo}
            flats={flats}
            rootPc={names[0]?.rootPc ?? 0}
            dotLabel={dotLabel}
          />
          {names[0] ? (
            <button
              type="button"
              onClick={() => hearVoicing(voicing, tuning, capo)}
              className="mt-2 min-h-12 w-full rounded-2xl bg-amber text-sm font-semibold text-onfill"
            >
              Hear it
            </button>
          ) : null}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Every string is muted. Raise one to start.</p>
      )}
    </div>
  );
}
