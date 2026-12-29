"use client";

import { useRef, useState, type RefObject } from "react";
import { ChordDiagram } from "@/components/chord-diagram";
import { CustomTuningPanel } from "@/components/custom-tuning";
import { hearVoicing } from "@/components/chord-sheet";
import { DrumWheel } from "@/components/drum-wheel";
import { useStudio } from "@/components/studio-context";
import { parseChordSymbol, slashCaption } from "@/lib/music/chord";
import { KEY_WHEEL, keyName, midiLabel, preferFlats } from "@/lib/music/pitch";
import { plansForKey, type TuningKeyPlan } from "@/lib/music/tuning-key";
import { tuningById } from "@/lib/music/tunings";

export function TuningsTab() {
  const { studio, update } = useStudio();
  const plans = plansForKey(studio.songPc, studio.mode);
  const flats = preferFlats(studio.mode, studio.songPc);
  const [picked, setPicked] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const selected = plans.find((plan) => plan.tuningId === picked) ?? plans[0];

  function choose(id: string, chip: HTMLButtonElement) {
    setPicked(id);
    const row = chip.parentElement;
    if (row) {
      const left = chip.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2;
      row.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
    }
    const detail = detailRef.current;
    const picker = pickerRef.current;
    if (!detail || !picker) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scroller = scrollableAncestor(detail);
    const scrollerTop = scroller instanceof HTMLElement ? scroller.getBoundingClientRect().top : 0;
    const stickyTop = Number.parseFloat(getComputedStyle(picker).top) || 0;
    const desired = scrollerTop + stickyTop + picker.getBoundingClientRect().height + 12;
    const delta = detail.getBoundingClientRect().top - desired;
    if (Math.abs(delta) < 6) return;
    scroller.scrollBy({ top: delta, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <div className="px-4 pb-4">
      <CustomTuningPanel />
      <p className="mb-3 text-sm leading-6 text-muted">
        Spin to a key, then pick one tuning. Its capo and chords stay on this screen.
      </p>
      <div className="mb-3 flex rounded-full bg-raised p-1" role="radiogroup" aria-label="Song mode">
        {(["major", "minor"] as const).map((mode) => {
          const on = studio.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => update({ mode })}
              className={`min-h-11 flex-1 rounded-full text-sm font-semibold capitalize ${
                on ? "bg-ink text-bg" : "text-muted"
              }`}
            >
              {mode}
            </button>
          );
        })}
      </div>
      <div className="mx-auto max-w-xs">
        <DrumWheel
          label="Song key"
          items={KEY_WHEEL.map((key) => ({ id: String(key.pc), label: key.label }))}
          value={String(studio.songPc)}
          onChange={(id) => update({ songPc: Number(id) })}
        />
      </div>
      <p className="mt-3 text-center text-sm text-amber">{keyName(studio.mode, studio.songPc)}</p>

      <div
        ref={pickerRef}
        className="sticky z-20 -mx-4 mt-3 border-b border-ink/10 bg-bg/95 px-4 py-2 backdrop-blur-xl"
        style={{ top: "env(safe-area-inset-top)" }}
      >
        <div className="no-scrollbar flex gap-2 overflow-x-auto" role="tablist" aria-label="Tunings">
          {plans.map((plan, index) => {
            const on = plan.tuningId === selected?.tuningId;
            return (
              <button
                key={plan.tuningId}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={(event) => choose(plan.tuningId, event.currentTarget)}
                className={`min-h-11 shrink-0 rounded-full px-3 text-xs font-semibold ${
                  on ? "bg-ink text-bg" : index === 0 ? "bg-emerald/15 text-emerald" : "glass text-ink"
                }`}
              >
                {plan.name} · {plan.capo === 0 ? "open" : `capo ${plan.capo}`}
              </button>
            );
          })}
        </div>
      </div>

      {selected ? (
        <TuningPlanCard
          cardRef={detailRef}
          plan={selected}
          easiest={plans[0]?.tuningId === selected.tuningId}
          active={studio.tuningId === selected.tuningId}
          flats={flats || tuningById(selected.tuningId).flats}
          onTune={() => update({ tuningId: selected.tuningId, tab: "tuner", lockedString: null })}
        />
      ) : null}
    </div>
  );
}

function TuningPlanCard({
  plan,
  easiest,
  active,
  flats,
  onTune,
  cardRef,
}: {
  plan: TuningKeyPlan;
  easiest: boolean;
  active: boolean;
  flats: boolean;
  onTune: () => void;
  cardRef: RefObject<HTMLElement | null>;
}) {
  const tuning = tuningById(plan.tuningId);
  const degrees = plan.chords.filter((chord) => chord.roman !== "Color");
  const colors = plan.chords.filter((chord) => chord.roman === "Color");

  return (
    <section
      ref={cardRef}
      id={`tuning-${plan.tuningId}`}
      data-tuning={plan.tuningId}
      data-capo={plan.capo}
      className={`glass mt-4 rounded-3xl p-4 ${easiest ? "ring-1 ring-emerald/50" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-amber uppercase">{plan.badge}</p>
          <h2 className="font-display mt-1 text-3xl leading-none">{plan.name}</h2>
          {plan.alternate ? <p className="mt-1 text-xs text-muted">{plan.alternate}</p> : null}
        </div>
        {easiest ? (
          <span className="shrink-0 rounded-full bg-emerald/15 px-3 py-1 text-[11px] font-semibold text-emerald">Easiest</span>
        ) : active ? (
          <span className="shrink-0 rounded-full bg-ink/10 px-3 py-1 text-[11px] font-semibold">In use</span>
        ) : null}
      </div>
      <p className="mt-2 text-xs leading-5 text-muted">{tuning.character}</p>
      <p className="mt-2 text-xs text-ink">{tuning.midi.map((midi) => midiLabel(midi, tuning.flats)).join("  ")}</p>
      <button type="button" onClick={onTune} className="mt-3 min-h-12 w-full rounded-2xl bg-emerald font-semibold text-onfill">
        Open in Tuner
      </button>

      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
        {degrees.map((chord) => (
          <ChordTile key={chord.roman} plan={plan} chord={chord} flats={flats} />
        ))}
      </div>
      {colors.length > 0 ? (
        <>
          <h3 className="mt-4 text-xs font-semibold tracking-wide text-muted">Open-string color</h3>
          <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
            {colors.map((chord) => (
              <ChordTile key={chord.fingered} plan={plan} chord={chord} flats={flats} />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

function ChordTile({
  plan,
  chord,
  flats,
}: {
  plan: TuningKeyPlan;
  chord: TuningKeyPlan["chords"][number];
  flats: boolean;
}) {
  const tuning = tuningById(plan.tuningId);
  const slash = slashCaption(chord.fingered) ?? slashCaption(chord.sounding);
  const root = parseChordSymbol(chord.sounding)?.rootPc ?? 0;
  return (
    <article className="rounded-2xl bg-ink/5 p-2" data-fingered={chord.fingered} data-sounding={chord.sounding}>
      <div className="flex items-baseline justify-between gap-1 px-1">
        <span className="text-[11px] font-semibold text-amber">{chord.roman}</span>
        <span className="truncate text-[11px] text-muted">sounds {chord.sounding}</span>
      </div>
      <p className="truncate px-1 text-sm font-semibold">{chord.fingered}</p>
      {slash ? <p className="truncate px-1 text-[11px] text-copper">{slash}</p> : null}
      <ChordDiagram
        voicing={chord.voicing}
        openMidi={tuning.midi}
        capo={plan.capo}
        flats={flats}
        rootPc={root}
        caption=""
        onPlay={() => hearVoicing(chord.voicing, tuning, plan.capo)}
      />
      <button
        type="button"
        onClick={() => hearVoicing(chord.voicing, tuning, plan.capo)}
        className="mt-1 min-h-11 w-full rounded-xl bg-amber/15 text-xs font-semibold text-amber"
      >
        Hear it
      </button>
    </article>
  );
}

function scrollableAncestor(node: HTMLElement): HTMLElement | Window {
  let current = node.parentElement;
  while (current) {
    const overflow = getComputedStyle(current).overflowY;
    if (overflow === "auto" || overflow === "scroll") return current;
    current = current.parentElement;
  }
  return window;
}
