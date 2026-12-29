"use client";

import { useEffect } from "react";
import { useStudio } from "@/components/studio-context";
import type { ThemePreference } from "@/lib/studio";
import { SUPPORT_EMAIL } from "@/lib/contact";

const THEMES: Array<{ id: ThemePreference; label: string }> = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export function AboutSheet({ onClose }: { onClose: () => void }) {
  const { studio, update } = useStudio();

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

  return (
    <div className="scrim fixed inset-0 z-50 flex items-end justify-center sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        className="sheet-in pb-safe max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-raised px-5 pt-3 shadow-[var(--elev)] sm:rounded-[28px] sm:pb-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-ink/20" />
        <p className="eyebrow">Open String</p>
        <h2 id="about-title" className="font-display mt-2 text-4xl leading-none">
          A guitar studio
        </h2>
        <p className="mt-3 text-[15px] leading-6 text-muted">
          Capo math, chord shapes, alternate tunings, song charts, and a tuner that stays readable from a music stand.
        </p>

        <h3 className="mt-6 text-sm font-semibold">Appearance</h3>
        <div className="mt-2 flex rounded-full bg-bg p-1" role="radiogroup" aria-label="Appearance">
          {THEMES.map((theme) => {
            const selected = studio.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => update({ theme: theme.id })}
                className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${selected ? "bg-ink text-bg" : "text-muted"}`}
              >
                {theme.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs leading-5 text-muted">System follows this phone. Light and Dark stay put until you change them.</p>

        <h3 className="mt-6 text-sm font-semibold">Guitar recordings</h3>
        <p className="mt-2 text-[15px] leading-6 text-muted">
          Hear it plays MusyngKite <span className="text-ink">acoustic_guitar_steel</span> notes from the
          gleitz/midi-js-soundfonts library, licensed under CC BY-SA 3.0.
        </p>

        <h3 className="mt-6 text-sm font-semibold">Privacy and help</h3>
        <div className="mt-2 grid gap-2">
          <a href="/privacy" className="flex min-h-12 items-center justify-between rounded-2xl bg-bg px-4 text-[15px]">
            <span>Privacy policy</span>
            <span className="text-muted" aria-hidden>
              ›
            </span>
          </a>
          {SUPPORT_EMAIL ? (
            <a href={`mailto:${SUPPORT_EMAIL}`} className="flex min-h-12 items-center justify-between rounded-2xl bg-bg px-4 text-[15px]">
              <span>Contact support</span>
              <span className="text-muted" aria-hidden>
                ›
              </span>
            </a>
          ) : null}
        </div>
        <p className="mt-3 text-xs text-muted">Version 1.0</p>

        <button type="button" onClick={onClose} className="mt-6 mb-2 min-h-12 w-full rounded-2xl bg-amber text-base font-semibold text-onfill">
          Done
        </button>
      </div>
    </div>
  );
}
