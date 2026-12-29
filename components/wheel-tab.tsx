"use client";

import { useState } from "react";
import { ChordDetail } from "@/components/chord-sheet";
import { CustomTuningPanel } from "@/components/custom-tuning";
import { DrumWheel } from "@/components/drum-wheel";
import { PracticePanel } from "@/components/practice-panel";
import { ReverseChord } from "@/components/reverse-chord";
import { VibeFilterBar } from "@/components/vibe-filter";
import { useStudio } from "@/components/studio-context";
import {
  activeShapePlan,
  diatonicPalette,
  familiesFor,
  performanceLine,
  recommendCapo,
  type ShapeId,
} from "@/lib/music/capo";
import { KEY_WHEEL, preferFlats, tonicName } from "@/lib/music/pitch";
import { pitchNames } from "@/lib/music/fretboard";
import { resolveTuning, uniformOffset, type Tuning } from "@/lib/music/tunings";
import type { DotLabel } from "@/lib/studio";
import type { PaletteChord } from "@/lib/music/capo";

export function WheelTab() {
  const { studio, update } = useStudio();
  const tuning = resolveTuning(studio.tuningId, studio.customTunings);
  const uniform = uniformOffset(tuning);
  const offset = uniform ?? 0;
  const families = familiesFor(studio.mode);
  const plan = activeShapePlan(studio.songPc, studio.mode, studio.shapeId, studio.capoStyle, offset);
  const shapePc = families.find((family) => family.id === plan.shapeId)?.pc ?? 0;
  const palette = diatonicPalette({
    songPc: studio.songPc,
    mode: studio.mode,
    shapePc,
    capo: plan.capo,
    tuningOffset: offset,
    sevenths: studio.sevenths,
  });
  const mainChords = palette.filter((chord) => !chord.roman.includes("/")).slice(0, 6);
  const others = recommendCapo(studio.songPc, studio.mode, studio.capoStyle, offset, plan.capo)
    .filter((option) => option.shapeId !== plan.shapeId)
    .slice(0, 3);
  const flats = tuning.flats || preferFlats(studio.mode, studio.songPc);
  const [open, setOpen] = useState<{ symbol: string; roman: string } | null>(null);
  const [more, setMore] = useState(false);
  const line = performanceLine(tonicName(studio.mode, studio.songPc), plan.label, plan.capo);

  return (
    <div className="px-5 pb-8">
      <h2 className="font-display text-[2rem] leading-none">What key is the song in?</h2>
      <div className="mt-4 flex rounded-full bg-raised p-1" role="radiogroup" aria-label="Major or minor">
        {(["major", "minor"] as const).map((mode) => {
          const selected = studio.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                const nextFamilies = familiesFor(mode);
                const shapeId =
                  studio.shapeId === "auto" || nextFamilies.some((family) => family.id === studio.shapeId)
                    ? studio.shapeId
                    : "auto";
                update({ mode, shapeId });
              }}
              className={`min-h-11 flex-1 rounded-full text-sm font-semibold capitalize ${
                selected ? "bg-ink text-bg" : "text-muted"
              }`}
            >
              {mode}
            </button>
          );
        })}
      </div>

      <div className="mx-auto mt-4 max-w-xs">
        <DrumWheel
          label="Song key"
          items={KEY_WHEEL.map((key) => ({ id: String(key.pc), label: key.label }))}
          value={String(studio.songPc)}
          onChange={(id) => update({ songPc: Number(id), shapeId: "auto" })}
          compact
        />
      </div>

      <section className="mt-8">
        <p className="font-display text-4xl leading-none">{plan.capo === 0 ? "No capo." : `Capo on fret ${plan.capo}.`}</p>
        <p className="mt-3 text-lg">Play these.</p>
        <div className="mt-4 grid grid-cols-3 gap-3" data-vibe={studio.vibe}>
          {mainChords.map((chord) => (
            <button
              key={chord.roman}
              type="button"
              data-palette-card
              data-roman={chord.roman}
              data-symbol={chord.played}
              onClick={() => setOpen({ symbol: chord.played, roman: chord.roman })}
              className="min-h-[5.25rem] rounded-2xl bg-raised px-3 py-3 text-left"
            >
              <span className="chord-name block">{chord.played}</span>
              <span className="mt-2 block text-[11px] leading-4 text-muted">sounds like {chord.sounding}</span>
            </button>
          ))}
        </div>
      </section>

      {others.length > 0 ? (
        <section className="mt-8">
          <h3 className="text-sm font-semibold">Or try</h3>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {others.map((option) => (
              <button
                key={option.shapeId}
                type="button"
                onClick={() => update({ shapeId: option.shapeId })}
                className="min-h-[4.5rem] rounded-2xl border border-ink/10 px-3 py-3 text-left"
              >
                <span className="block text-sm font-semibold">{option.capo === 0 ? "No capo" : `Fret ${option.capo}`}</span>
                <span className="mt-1 block text-xs text-muted">{option.label}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore((value) => !value)}
        className="mt-8 flex min-h-12 w-full items-center justify-between text-left"
      >
        <span className="text-sm font-semibold">More options</span>
        <span className="text-muted" aria-hidden>
          {more ? "▾" : "▸"}
        </span>
      </button>
      {more ? (
        <MoreOptions
          families={families}
          activeShape={plan.shapeId}
          tuning={tuning}
          chords={mainChords.map((chord) => chord.played)}
          line={line}
          onShape={(id) => update({ shapeId: id })}
        />
      ) : null}

      <section className="mt-10 border-t border-ink/10 pt-8">
        <ReverseChord
          tuning={tuning}
          capo={plan.capo}
          flats={flats}
          mode={studio.mode}
          tonic={studio.songPc}
          dotLabel={studio.dotLabel}
        />
      </section>

      {open ? (
        <ChordDetail
          symbol={open.symbol}
          roman={open.roman}
          tuning={tuning}
          capo={plan.capo}
          mode={studio.mode}
          spellingTonic={studio.songPc}
          vibe={studio.vibe}
          onVibe={(vibe) => update({ vibe })}
          preferStandardShapes
          flats={flats}
          ringOpen={studio.ringStrings}
          dotLabel={studio.dotLabel}
          voicingGoal={studio.voicingGoal}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}

function MoreOptions({
  families,
  activeShape,
  tuning,
  chords,
  line,
  onShape,
}: {
  families: ReturnType<typeof familiesFor>;
  activeShape: ShapeId;
  tuning: Tuning;
  chords: string[];
  line: string;
  onShape: (id: ShapeId | "auto") => void;
}) {
  const { studio, update } = useStudio();
  return (
    <div className="mt-2 space-y-5">
      <p className="text-sm leading-6 text-muted">{line}</p>
      <div>
        <p className="text-sm font-semibold">Play style</p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Play style">
          {(
            [
              ["beginner", "Beginner"],
              ["open", "Max open"],
              ["movement", "Minimal move"],
              ["jazzy", "Jazzy"],
              ["nocapo", "No capo"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={studio.capoStyle === id}
              onClick={() => update({ capoStyle: id, shapeId: "auto" })}
              className={`min-h-11 rounded-full px-3 text-xs font-semibold ${
                studio.capoStyle === id ? "bg-ink text-bg" : "border border-ink/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        aria-pressed={studio.sevenths}
        onClick={() => update({ sevenths: !studio.sevenths })}
        className={`min-h-11 rounded-full px-4 text-xs font-semibold ${studio.sevenths ? "bg-ink text-bg" : "border border-ink/10"}`}
      >
        {studio.sevenths ? "Sevenths on" : "Add sevenths"}
      </button>
      <VibeFilterBar value={studio.vibe} onChange={(vibe) => update({ vibe })} />
      <RingRow tuning={tuning} />
      <div>
        <p className="text-sm font-semibold">Diagram dots</p>
        <p className="mt-1 text-xs leading-5 text-muted">Fingers, note names, or scale degrees.</p>
        <div className="mt-2">
          <DotRow />
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Shape family</p>
        <DrumWheel
          label="Shape family"
          items={[...families.map((family) => ({ id: family.id, label: family.label })), { id: "auto", label: "Recommended" }]}
          value={studio.shapeId === "auto" ? "auto" : activeShape}
          onChange={(id) => onShape(id as ShapeId | "auto")}
        />
      </div>
      <CustomTuningPanel />
      <PracticePanel chords={chords} />
    </div>
  );
}

function RingRow({ tuning }: { tuning: Tuning }) {
  const { studio, update } = useStudio();
  const names = pitchNames(tuning.midi, tuning.flats);
  return (
    <div>
      <p className="text-sm font-semibold">Open strings that must ring</p>
      <div className="mt-2 grid grid-cols-6 gap-1">
        {names.map((name, index) => {
          const on = studio.ringStrings.includes(index);
          return (
            <button
              key={`${name}-${index}`}
              type="button"
              aria-pressed={on}
              onClick={() => {
                const ringStrings = on
                  ? studio.ringStrings.filter((item) => item !== index)
                  : [...studio.ringStrings, index].sort((a, b) => a - b);
                update({ ringStrings });
              }}
              className={`min-h-11 rounded-xl text-xs font-semibold ${on ? "bg-ink text-bg" : "border border-ink/10"}`}
            >
              {name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DotRow() {
  const { studio, update } = useStudio();
  const options: Array<{ id: DotLabel; label: string }> = [
    { id: "fingers", label: "Fingers" },
    { id: "notes", label: "Notes" },
    { id: "intervals", label: "Degrees" },
  ];
  return (
    <div className="flex rounded-full bg-raised p-1" role="radiogroup" aria-label="Diagram labels">
      {options.map((option) => {
        const selected = studio.dotLabel === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => update({ dotLabel: option.id })}
            className={`min-h-11 flex-1 rounded-full text-xs font-semibold ${selected ? "bg-ink text-bg" : "text-muted"}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
