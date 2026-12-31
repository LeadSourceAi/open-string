"use client";

import { useEffect, useRef, useState } from "react";
import { useStudio } from "@/components/studio-context";
import { TuningMeter } from "@/components/tuning-meter";
import { playReference, audioContext } from "@/lib/audio/engine";
import { PitchSmoother } from "@/lib/audio/smooth";
import {
  cueWords,
  matchTuningString,
  TuneHold,
  tuneCue,
  tunerNoteName,
  tunerStringLabels,
} from "@/lib/audio/tuner";
import { yinPitch } from "@/lib/audio/yin";
import { midiToFreq } from "@/lib/music/pitch";
import { resolveTuning } from "@/lib/music/tunings";
import { isNativeApp, keepAwake, successHaptic, tapHaptic } from "@/lib/native";

export function TunerTab() {
  const { studio, update } = useStudio();
  const tuning = resolveTuning(studio.tuningId, studio.customTunings);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pitch, setPitch] = useState<number | null>(null);
  const [live, setLive] = useState(false);
  const [settledState, setSettledState] = useState<{ key: string; values: boolean[] }>(() => ({
    key: "standard:40,45,50,55,59,64",
    values: Array(6).fill(false),
  }));
  const [pulse, setPulse] = useState(false);
  const [settings, setSettings] = useState(false);
  const smoother = useRef(new PitchSmoother());
  const hold = useRef(new TuneHold());
  const midiKey = tuning.midi.join(",");
  const targets = tuning.midi.map((midi) => midiToFreq(midi, studio.referenceA4));
  const targetsRef = useRef(targets);
  const lockRef = useRef(studio.lockedString);
  const ignoreUntil = useRef(0);
  const pulseTimer = useRef<number | null>(null);

  useEffect(() => {
    targetsRef.current = tuning.midi.map((midi) => midiToFreq(midi, studio.referenceA4));
    lockRef.current = studio.lockedString;
  }, [midiKey, studio.lockedString, studio.referenceA4, tuning.midi]);

  const sessionKey = `${studio.tuningId}:${midiKey}`;
  const sessionRef = useRef(sessionKey);

  useEffect(() => {
    sessionRef.current = sessionKey;
    hold.current.reset();
  }, [sessionKey]);

  useEffect(() => {
    if (!running) return;
    void keepAwake(true);
    if (!("wakeLock" in navigator)) {
      return () => {
        void keepAwake(false);
      };
    }
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    void navigator.wakeLock
      .request("screen")
      .then((sentinel) => {
        if (stopped) void sentinel.release();
        else lock = sentinel;
      })
      .catch(() => {});
    return () => {
      stopped = true;
      void lock?.release();
      void keepAwake(false);
    };
  }, [running]);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let stopped = false;
    let starting = false;
    let stream: MediaStream | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    const pitchSmoother = smoother.current;
    const ctx = audioContext();
    const buffer = new Float32Array(4096);

    function stopTracks() {
      source?.disconnect();
      source = null;
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
    }

    async function start() {
      if (starting || stream) return;
      starting = true;
      try {
        audioContext();
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new DOMException("No microphone was found on this device.", "NotFoundError");
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 1,
          },
          video: false,
        });
        if (stopped || document.visibilityState === "hidden") {
          stream.getTracks().forEach((track) => track.stop());
          stream = null;
          return;
        }
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 4096;
        analyser.smoothingTimeConstant = 0;
        source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);
        let frame = 0;
        const tick = () => {
          if (stopped) return;
          analyser.getFloatTimeDomainData(buffer);
          const detected = yinPitch(buffer, {
            sampleRate: ctx.sampleRate,
            minFrequency: 60,
            maxFrequency: 1200,
          });
          frame += 1;
          if (frame % 2 === 0) {
            const raw = detected?.frequency ?? null;
            const corrected =
              raw && performance.now() >= ignoreUntil.current
                ? matchTuningString(raw, targetsRef.current, lockRef.current).frequency
                : null;
            const next = pitchSmoother.push(corrected);
            setPitch(next);
            setLive(next != null);
            if (next != null) {
              const again = matchTuningString(next, targetsRef.current, lockRef.current);
              const confirmed = hold.current.update(again.index, again.cents, performance.now());
              setSettledState((current) => {
                const snap = hold.current.snapshot();
                const key = sessionRef.current;
                if (current.key === key && snap.every((value, i) => value === current.values[i])) {
                  return current;
                }
                return { key, values: snap };
              });
              if (confirmed != null) {
                void successHaptic();
                setPulse(true);
                if (pulseTimer.current) window.clearTimeout(pulseTimer.current);
                pulseTimer.current = window.setTimeout(() => setPulse(false), 700);
              }
            } else {
              hold.current.pause();
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (err) {
        setError(micMessage(err));
        setRunning(false);
      } finally {
        starting = false;
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        cancelAnimationFrame(raf);
        stopTracks();
        pitchSmoother.reset();
        setLive(false);
        setPitch(null);
        return;
      }
      void ctx.resume();
      if (!stopped && !stream) void start();
    };

    document.addEventListener("visibilitychange", onVisibility);
    void start();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stopTracks();
      pitchSmoother.reset();
      document.removeEventListener("visibilitychange", onVisibility);
      setLive(false);
      setPitch(null);
    };
  }, [running]);

  const a4 = studio.referenceA4;
  const labels = tunerStringLabels(tuning.midi, tuning.flats);
  const match = pitch ? matchTuningString(pitch, targets, studio.lockedString) : null;
  const stringIndex = studio.lockedString ?? match?.index ?? -1;
  const cents = live && match ? match.cents : null;
  const visibleSettled = settledState.key === sessionKey ? settledState.values : Array(6).fill(false);
  const allTuned = visibleSettled.every(Boolean);
  const cue = running ? tuneCue(cents, live, allTuned) : "play";
  const note =
    stringIndex >= 0
      ? tunerNoteName(tuning.midi[stringIndex]!, tuning.flats)
      : running
        ? "·"
        : "—";
  const roundedCents = cents == null ? null : Math.round(cents);
  const centsLabel =
    roundedCents == null ? null : `${roundedCents > 0 ? "+" : ""}${roundedCents === 0 ? 0 : roundedCents} cents`;

  function hearString(index: number) {
    const midi = tuning.midi[index];
    if (midi == null) return;
    audioContext();
    ignoreUntil.current = Number.POSITIVE_INFINITY;
    window.setTimeout(() => {
      ignoreUntil.current = 0;
    }, 900);
    void playReference(midiToFreq(midi, a4));
  }

  return (
    <div className="px-4 pb-4" data-tuner-root data-all-tuned={allTuned ? "yes" : "no"} data-tuner-cue={cue}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-muted">
          {studio.lockedString == null ? "Auto" : "This string"}
          <span className="ml-2 font-normal">{tuning.name}</span>
        </p>
        <button
          type="button"
          aria-expanded={settings}
          aria-label="Tuner settings"
          onClick={() => setSettings((value) => !value)}
          className="glass flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm font-semibold"
        >
          A {a4}
        </button>
      </div>

      {settings ? (
        <label className="mb-3 block rounded-2xl bg-raised px-3 py-3 text-xs text-muted">
          Reference pitch · A = {a4} Hz. Most guitars use 440.
          <input
            type="range"
            min={430}
            max={450}
            value={a4}
            onChange={(event) => update({ referenceA4: Number(event.target.value) })}
            className="mt-2 w-full"
          />
        </label>
      ) : null}

      <TuningMeter cents={cents} cue={cue} note={note} pulse={pulse} centsLabel={centsLabel} />

      {allTuned ? (
        <p className="mt-3 text-center font-display text-3xl text-emerald" data-all-tuned-banner>
          All tuned
        </p>
      ) : null}

      <div className="mt-4 grid grid-cols-6 gap-1.5" role="group" aria-label="Strings, low to high">
        {tuning.midi.map((midi, index) => {
          const selected = stringIndex === index;
          const done = visibleSettled[index];
          const label = labels[index] ?? tunerNoteName(midi, tuning.flats);
          return (
            <button
              key={`${tuning.id}-string-${index}`}
              type="button"
              data-string-index={index}
              data-string-settled={done ? "yes" : "no"}
              aria-pressed={studio.lockedString === index}
              aria-label={`${label} string${done ? ", in tune" : ""}`}
              onClick={() => {
                void tapHaptic();
                const locking = studio.lockedString !== index;
                update({ lockedString: locking ? index : null });
                if (locking) hearString(index);
              }}
              className={`relative flex min-h-[4.25rem] flex-col items-center justify-center rounded-2xl px-1 ${
                done ? "bg-emerald/20 text-emerald" : selected ? "bg-amber/15 text-ink" : "glass text-ink"
              }`}
            >
              <span className="font-display text-2xl leading-none">{tunerNoteName(midi, tuning.flats)}</span>
              <span className="mt-1 text-[10px] font-semibold tracking-wide text-muted uppercase">
                {label.startsWith("Low") ? "Low" : label.startsWith("High") ? "High" : "\u00a0"}
              </span>
              {done ? (
                <span className="absolute right-1 top-1 text-xs font-bold text-emerald" aria-hidden>
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        {studio.lockedString == null
          ? "Play any string. Tap one to lock it and hear the note."
          : "Locked. Tap the same string again to go back to Auto."}
      </p>

      {error ? <p className="mt-3 rounded-2xl bg-danger/15 px-3 py-3 text-sm text-danger">{error}</p> : null}

      {!running ? (
        <div className="mt-4 rounded-[1.75rem] bg-raised px-4 py-4 text-center">
          <p className="text-sm leading-6 text-ink">
            Open String needs the microphone to hear your guitar. The sound stays on this phone.
          </p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setRunning(true);
            }}
            className="mt-3 min-h-14 w-full rounded-2xl bg-amber text-base font-semibold text-onfill"
          >
            Start tuner
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setRunning(false)}
          className="mt-4 min-h-12 w-full rounded-2xl border border-ink/15 text-sm font-semibold"
        >
          Stop tuner
        </button>
      )}
      <p className="sr-only">{cueWords(cue)}</p>
    </div>
  );
}

function micMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return isNativeApp()
      ? "Microphone access is off. Open Settings, tap Open String, turn on Microphone, then try again."
      : "Microphone access is off. Allow the mic for this page, then tap Start tuner again.";
  }
  if (name === "NotFoundError") return "No microphone was found on this device.";
  if (name === "SecurityError") return "The tuner needs a secure page. Use HTTPS, or localhost while developing.";
  return isNativeApp()
    ? "The microphone could not start. Open Settings, tap Open String, turn on Microphone, then try again."
    : "The microphone could not start. Allow the mic, then tap Start tuner again.";
}
