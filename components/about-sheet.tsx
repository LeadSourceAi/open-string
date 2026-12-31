"use client";

import { useState } from "react";
import { useModal } from "@/components/use-modal";
import { useStudio } from "@/components/studio-context";
import { activeShapePlan } from "@/lib/music/capo";
import { resolveTuning, uniformOffset } from "@/lib/music/tunings";
import { sharePath } from "@/lib/share";
import type { ThemePreference } from "@/lib/studio";

const THEMES: Array<{ id: ThemePreference; label: string }> = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export function AboutSheet({ onClose }: { onClose: () => void }) {
  const { studio, update } = useStudio();
  const dialog = useModal(onClose);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const tuning = resolveTuning(studio.tuningId, studio.customTunings);
  const offset = uniformOffset(tuning) ?? 0;
  const plan = activeShapePlan(studio.songPc, studio.mode, studio.shapeId, studio.capoStyle, offset);

  return (
    <div className="scrim fixed inset-0 z-50 flex items-end justify-center sm:items-center" onClick={onClose}>
      <div
        ref={dialog}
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
          Capo math, chord shapes, alternate tunings, and a tuner that stays readable from a music stand.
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

        <button
          type="button"
          className="mt-6 min-h-12 w-full rounded-2xl border border-ink/10 text-sm font-semibold"
          onClick={() => {
            const path = sharePath({
              songPc: studio.songPc,
              mode: studio.mode,
              capo: plan.capo,
              tuningId: tuning.id,
              shapeId: studio.shapeId,
              notes: tuning.custom ? tuning.midi : null,
            });
            const url = `${window.location.origin}${path}`;
            void navigator.clipboard.writeText(url).then(
              () => setShareNote("Share link copied."),
              () => setShareNote(url),
            );
          }}
        >
          Copy share link
        </button>
        {shareNote ? <p className="mt-2 text-center text-xs text-amber">{shareNote}</p> : null}

        <h3 className="mt-6 text-sm font-semibold">Guitar recordings</h3>
        <p className="mt-2 text-[15px] leading-6 text-muted">
          Hear it plays MusyngKite <span className="text-ink">acoustic_guitar_steel</span> notes from the
          gleitz/midi-js-soundfonts library, licensed under CC BY-SA 3.0.
        </p>

        <h3 className="mt-6 text-sm font-semibold">Help</h3>
        <div className="mt-2 grid gap-2">
          <a href="/privacy/" className="flex min-h-12 items-center rounded-2xl border border-ink/10 px-4 text-sm font-semibold">
            Privacy
          </a>
          <a href="/support/" className="flex min-h-12 items-center rounded-2xl border border-ink/10 px-4 text-sm font-semibold">
            Support
          </a>
        </div>
        <p className="mt-3 text-xs text-muted">Version 1.0</p>

        <button type="button" onClick={onClose} className="mt-6 mb-2 min-h-12 w-full rounded-2xl bg-amber text-base font-semibold text-onfill">
          Done
        </button>
      </div>
    </div>
  );
}
