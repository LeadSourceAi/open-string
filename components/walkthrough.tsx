"use client";

import { useEffect, useState } from "react";

const CARDS = [
  {
    kicker: "The wheel",
    title: "What key is the song in?",
    body: "Tap the song’s key. It tells you where to put the capo, then the shapes to play.",
  },
  {
    kicker: "The chords",
    title: "Tap a chord",
    body: "The big name is what you play. The small line is what it sounds like. Tap it to see where your fingers go.",
  },
  {
    kicker: "Tunings",
    title: "One tuning at a time",
    body: "Pick a tuning from the row at the top. Its capo and chords stay on the screen. You don’t scroll through the others.",
  },
  {
    kicker: "The tuner",
    title: "Readable from a stand",
    body: "The note is huge. Flat and sharp are obvious. The screen flashes green when the string is in tune.",
  },
] as const;

export function Walkthrough({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const card = CARDS[index]!;
  const last = index === CARDS.length - 1;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div className="scrim fixed inset-0 z-[60] flex items-end justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="walk-title"
        className="sheet-in w-full max-w-md rounded-[28px] bg-raised px-6 pt-6 pb-5 shadow-[var(--elev)]"
      >
        <div className="flex items-center justify-between">
          <p className="eyebrow">{card.kicker}</p>
          <p className="text-xs font-semibold text-muted">
            {index + 1} of {CARDS.length}
          </p>
        </div>
        <h2 id="walk-title" className="font-display mt-3 text-[2.5rem] leading-none">
          {card.title}
        </h2>
        <p className="mt-4 text-[17px] leading-7">{card.body}</p>
        <div className="mt-6 flex justify-center gap-1" aria-hidden>
          {CARDS.map((item, dot) => (
            <span key={item.kicker} className={`h-1.5 rounded-full ${dot === index ? "w-6 bg-amber" : "w-1.5 bg-ink/20"}`} />
          ))}
        </div>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onDone} className="min-h-12 flex-1 rounded-2xl border border-ink/10 text-sm font-semibold">
            Skip
          </button>
          <button
            type="button"
            onClick={() => (last ? onDone() : setIndex((value) => value + 1))}
            className="min-h-12 flex-1 rounded-2xl bg-amber text-sm font-semibold text-onfill"
          >
            {last ? "Start playing" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
