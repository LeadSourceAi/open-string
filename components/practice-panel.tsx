"use client";

import { useEffect, useRef, useState } from "react";
import { audioContext } from "@/lib/audio/engine";

export function PracticePanel({ chords }: { chords: string[] }) {
  const [tempo, setTempo] = useState(80);
  const [running, setRunning] = useState(false);
  const countIn = true;
  const [beat, setBeat] = useState(0);
  const [index, setIndex] = useState(0);
  const [loopStart, setLoopStart] = useState(0);
  const [loopEndState, setLoopEnd] = useState(Math.max(0, chords.length - 1));
  const [seenLength, setSeenLength] = useState(chords.length);
  const maxIndex = Math.max(0, chords.length - 1);
  if (seenLength !== chords.length) {
    setSeenLength(chords.length);
    setIndex(0);
    setLoopEnd(maxIndex);
  }
  const loopEnd = Math.min(loopEndState, maxIndex);
  const currentIndex = Math.min(index, maxIndex);
  const beatRef = useRef(0);
  const indexRef = useRef(0);
  const counting = useRef(countIn);

  useEffect(() => {
    if (!running || chords.length === 0) return;
    counting.current = countIn;
    beatRef.current = 0;
    const ctx = audioContext();
    const timer = window.setInterval(() => {
      const time = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const downbeat = beatRef.current % 4 === 0;
      osc.frequency.value = downbeat ? 880 : 660;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.2, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.09);
      const nextBeat = beatRef.current + 1;
      beatRef.current = nextBeat;
      setBeat(nextBeat);
      if (counting.current && nextBeat < 4) return;
      if (counting.current && nextBeat === 4) {
        counting.current = false;
        beatRef.current = 0;
        setBeat(0);
        return;
      }
      if (nextBeat % 4 === 0) {
        const start = Math.min(loopStart, loopEnd);
        const end = Math.max(loopStart, loopEnd);
        const current = indexRef.current;
        const following = current >= end ? start : current + 1;
        indexRef.current = following;
        setIndex(following);
      }
    }, (60 / tempo) * 1000);
    return () => window.clearInterval(timer);
  }, [running, tempo, chords.length, countIn, loopStart, loopEnd]);

  const current = chords[currentIndex] ?? "—";
  const next = chords[currentIndex + 1] ?? chords[Math.min(loopStart, loopEnd)] ?? "—";

  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">Practice</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="glass rounded-2xl px-3 py-4 text-center">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">Now</p>
          <p className="font-display mt-1 text-4xl leading-none">{current}</p>
        </div>
        <div className="rounded-2xl border border-ink/10 px-3 py-4 text-center">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">Next</p>
          <p className="mt-1 text-2xl font-semibold text-muted">{next}</p>
        </div>
      </div>
      <p className="mt-3 text-center text-sm tabular-nums text-muted">
        {running ? `Beat ${(beat % 4) + 1}` : countIn ? "Count-in of 4" : "Ready"} · {tempo} bpm
      </p>
      <label className="mt-2 block text-xs text-muted">
        Tempo
        <input
          type="range"
          min={40}
          max={200}
          value={tempo}
          onChange={(event) => setTempo(Number(event.target.value))}
          className="mt-1 w-full"
        />
      </label>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">
          Loop from
          <input
            type="number"
            min={1}
            max={chords.length}
            value={loopStart + 1}
            onChange={(event) => setLoopStart(Math.max(0, Number(event.target.value) - 1))}
            className="mt-1 min-h-11 w-full rounded-xl bg-bg px-2 text-sm text-ink"
          />
        </label>
        <label className="text-xs text-muted">
          Loop to
          <input
            type="number"
            min={1}
            max={chords.length}
            value={loopEnd + 1}
            onChange={(event) => setLoopEnd(Math.max(0, Number(event.target.value) - 1))}
            className="mt-1 min-h-11 w-full rounded-xl bg-bg px-2 text-sm text-ink"
          />
        </label>
      </div>
      <button
        type="button"
        onClick={() => {
          audioContext();
          setBeat(0);
          beatRef.current = 0;
          counting.current = countIn;
          setRunning((value) => !value);
        }}
        className="mt-3 min-h-12 w-full rounded-2xl bg-amber text-sm font-semibold text-onfill"
      >
        {running ? "Stop" : countIn ? "Start with count-in" : "Start"}
      </button>
    </div>
  );
}
