"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChordDiagram } from "@/components/chord-diagram";
import { VibeFilterBar } from "@/components/vibe-filter";
import { audioContext, playReference, strumFrequencies } from "@/lib/audio/engine";
import { parseChordSymbol, slashCaption } from "@/lib/music/chord";
import { difficultyOf, goalScore, type VoicingGoal } from "@/lib/music/fretboard";
import { type Mode, soundingFrequencies } from "@/lib/music/pitch";
import { gripChoices, heardChord, sameSymbol } from "@/lib/music/resolve";
import type { Tuning } from "@/lib/music/tunings";
import type { DotLabel, VibeFilter } from "@/lib/studio";
import type { Voicing } from "@/lib/music/voicing";

const NO_RING: number[] = [];

export function hearVoicing(voicing: Voicing, tuning: Tuning, capo = 0) {
  audioContext();
  void strumFrequencies(soundingFrequencies(tuning.midi, voicing.frets, capo));
}

export function ChordDetail({
  symbol,
  roman,
  tuning,
  capo,
  mode,
  spellingTonic,
  vibe,
  onVibe,
  preferStandardShapes,
  flats,
  onClose,
  onUse,
  ringOpen = NO_RING,
  dotLabel = "fingers",
  voicingGoal = "easiest",
}: {
  symbol: string;
  roman?: string;
  tuning: Tuning;
  capo: number;
  mode: Mode;
  spellingTonic: number;
  vibe: VibeFilter;
  onVibe: (value: VibeFilter) => void;
  preferStandardShapes: boolean;
  flats: boolean;
  onClose: () => void;
  onUse?: (symbol: string) => void;
  ringOpen?: readonly number[];
  dotLabel?: DotLabel;
  voicingGoal?: VoicingGoal;
}) {
  const slides = useMemo(() => {
    const choices = gripChoices(symbol, tuning, vibe, preferStandardShapes, ringOpen);
    const exact = choices.filter((voicing) => sameSymbol(voicing.symbol, symbol) || voicing.symbol === symbol);
    const rest = choices.filter((voicing) => !exact.includes(voicing));
    const anchor = (exact[0] ?? choices[0])?.frets;
    const byGoal = (a: Voicing, b: Voicing) => goalScore(a.frets, voicingGoal, anchor) - goalScore(b.frets, voicingGoal, anchor);
    return [...exact.sort(byGoal), ...rest.sort(byGoal)];
  }, [symbol, tuning, vibe, preferStandardShapes, ringOpen, voicingGoal]);
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const active = slides[Math.min(index, Math.max(slides.length - 1, 0))];
  const title = active?.symbol ?? symbol;
  const parsed = parseChordSymbol(title);
  const sounding = active ? heardChord(active, tuning, capo, mode, spellingTonic) : null;
  const soundingRoot = parseChordSymbol(sounding ?? title)?.rootPc ?? parsed?.rootPc ?? 0;
  const slash = slashCaption(title);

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

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ left: 0, behavior: "auto" });
    setIndex(0);
  }, [symbol, vibe]);

  function syncIndex() {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.max(0, Math.min(slides.length - 1, Math.round(el.scrollLeft / el.clientWidth))));
  }

  function showSlide(next: number) {
    const el = scroller.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: next * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setIndex(next);
  }

  return (
    <div className="scrim fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chord-sheet-title"
        className="sheet-in flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-raised shadow-[var(--elev)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-ink/20" />
        <div className="flex items-start justify-between gap-3 px-5 pt-3">
          <div className="min-w-0">
            <p className="eyebrow">{roman ?? "Voicing"}</p>
            <h2 id="chord-sheet-title" className="font-display mt-1 truncate text-5xl leading-none">
              {title}
            </h2>
            {slash ? <p className="mt-1 text-sm text-copper">{slash}</p> : null}
            <p className="mt-1 text-sm text-muted">
              {sounding && sounding !== title ? `Sounds as ${sounding}` : "Sounds as written"}
              {capo > 0 ? ` · above capo ${capo}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chord sheet"
            className="glass mt-1 flex min-h-11 min-w-11 items-center justify-center rounded-full text-lg"
          >
            ×
          </button>
        </div>

        <div className="px-5 pt-3">
          <VibeFilterBar value={vibe} onChange={onVibe} />
        </div>

        {slides.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted">No diagram for this symbol yet.</p>
        ) : (
          <div
            ref={scroller}
            className="no-scrollbar mt-2 flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain"
            onScroll={syncIndex}
          >
            {slides.map((voicing, slide) => (
                <section key={`${voicing.id}-${slide}`} className="h-full w-full shrink-0 snap-center overflow-y-auto px-5 pb-2">
                  <div className="mx-auto w-full max-w-[17.5rem]">
                    <ChordDiagram
                      voicing={voicing}
                      openMidi={tuning.midi}
                      capo={capo}
                      flats={flats}
                      rootPc={soundingRoot}
                      size="lg"
                      dotLabel={dotLabel}
                      onPlay={() => hearVoicing(voicing, tuning, capo)}
                      caption={capo > 0 ? `Tuned notes, then capo ${capo}` : tuning.name}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => hearVoicing(voicing, tuning, capo)}
                    className="mt-3 min-h-12 w-full rounded-2xl bg-amber text-base font-semibold text-onfill"
                  >
                    Hear it
                  </button>
                  <p className="mt-2 text-center text-sm text-muted">
                    {difficultyOf(voicing.frets).label}
                    {voicing.hint ? ` · ${voicing.hint}` : ""}
                  </p>
                  {onUse ? (
                    <button
                      type="button"
                      className="mt-2 min-h-12 w-full rounded-2xl bg-emerald/15 text-sm font-semibold text-emerald"
                      onClick={() => onUse(voicing.symbol)}
                    >
                      Use {voicing.symbol}
                    </button>
                  ) : null}
                </section>
            ))}
          </div>
        )}

        {slides.length > 1 ? (
          <div className="flex items-center justify-center px-2" aria-label="Voicings">
            {slides.map((voicing, slide) => (
              <button
                key={`${voicing.id}-dot-${slide}`}
                type="button"
                aria-label={`Voicing ${slide + 1} of ${slides.length}, ${voicing.symbol}`}
                aria-current={slide === index ? "true" : undefined}
                onClick={() => showSlide(slide)}
                className="flex min-h-11 min-w-11 items-center justify-center"
              >
                <span className={`h-1.5 rounded-full ${slide === index ? "w-6 bg-amber" : "w-1.5 bg-ink/25"}`} />
              </button>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          className="pb-safe mb-1 min-h-11 text-sm text-muted"
          onClick={() => {
            audioContext();
            const midi = tuning.midi[0] ?? 40;
            void playReference(440 * 2 ** ((midi - 69) / 12));
          }}
        >
          {slides.length > 1 ? "Swipe for more grips · " : ""}
          Reference: low string of {tuning.name}
        </button>
      </div>
    </div>
  );
}

export function useDetail() {
  const [symbol, setSymbol] = useState<string | null>(null);
  return { symbol, setSymbol };
}
