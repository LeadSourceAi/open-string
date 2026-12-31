"use client";

import { useEffect, useRef, useState } from "react";
import { cueWords, inTuneCloseness, type TuneCue } from "@/lib/audio/tuner";

type Props = {
  cents: number | null;
  cue: TuneCue;
  note: string;
  pulse: boolean;
  centsLabel: string | null;
};

export function TuningMeter({ cents, cue, note, pulse, centsLabel }: Props) {
  const target = cents == null ? 0 : Math.max(-50, Math.min(50, cents));
  const needle = useSpring(target, cents == null);
  const closeness = inTuneCloseness(cents);
  const inTune = cue === "in-tune" || cue === "all-tuned";
  const position = 50 + (needle / 50) * 46;

  return (
    <div
      data-intune={inTune ? "yes" : "no"}
      data-cue={cue}
      className={`tuner-stage relative overflow-hidden rounded-[2rem] px-4 pb-5 pt-4 text-center ${
        inTune ? "in-tune" : ""
      } ${pulse ? "tune-pulse" : ""}`}
      style={{
        ["--tune-close" as string]: closeness.toFixed(3),
      }}
    >
      <p
        className={`text-[13px] font-semibold tracking-[0.22em] uppercase ${
          inTune ? "text-emerald" : cue === "play" ? "text-muted" : "text-amber"
        }`}
      >
        {cueWords(cue)}
      </p>

      <p
        aria-live="polite"
        data-tuner-note={note}
        className={`font-display mt-1 text-[6.4rem] leading-none tracking-tight ${
          inTune ? "text-emerald" : "text-ink"
        }`}
      >
        {note}
      </p>

      <div className="relative mx-auto mt-4 h-16 w-full max-w-sm" aria-hidden>
        <div className="absolute inset-x-0 top-7 h-2 rounded-full bg-ink/10" />
        <div
          className="absolute top-6 h-4 rounded-full bg-emerald/80"
          style={{ left: "44%", width: "12%" }}
        />
        <div className="absolute top-3 bottom-3 left-1/2 w-px -translate-x-1/2 bg-ink/25" />
        <div
          className="tuner-needle absolute top-2 h-12 w-1.5 -translate-x-1/2 rounded-full"
          data-needle-cents={needle.toFixed(2)}
          style={{
            left: `${position}%`,
            background: inTune
              ? "var(--emerald)"
              : `color-mix(in srgb, var(--emerald) ${Math.round(closeness * 100)}%, var(--amber))`,
          }}
        />
        <p className="absolute inset-x-0 top-0 flex justify-between px-1 text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
          <span>♭</span>
          <span>♯</span>
        </p>
      </div>

      {centsLabel ? (
        <p className="mt-1 text-xs tabular-nums text-muted" data-tuner-cents={cents ?? ""}>
          {centsLabel}
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted" data-tuner-cents="">
          {cue === "play" ? "Pluck one string and watch the line" : "\u00a0"}
        </p>
      )}
    </div>
  );
}

function useSpring(target: number, idle: boolean): number {
  const [value, setValue] = useState(0);
  const current = useRef(0);
  const velocity = useRef(0);
  const targetRef = useRef(target);
  const idleRef = useRef(idle);

  useEffect(() => {
    targetRef.current = idle ? 0 : target;
    idleRef.current = idle;
  }, [idle, target]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const goal = targetRef.current;
      if (reduce) {
        current.current = goal;
        velocity.current = 0;
      } else {
        const stiffness = idleRef.current ? 18 : 42;
        const damping = idleRef.current ? 8.5 : 11;
        const force = (goal - current.current) * stiffness - velocity.current * damping;
        velocity.current += force * dt;
        current.current += velocity.current * dt;
        if (Math.abs(goal - current.current) < 0.02 && Math.abs(velocity.current) < 0.02) {
          current.current = goal;
          velocity.current = 0;
        }
      }
      setValue(current.current);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return value;
}
