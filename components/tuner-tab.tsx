"use client";

import { useEffect, useRef, useState } from "react";
import { useStudio } from "@/components/studio-context";
import { TuningMeter } from "@/components/tuning-meter";
import { playReference, audioContext } from "@/lib/audio/engine";
import { closestTarget, PitchSmoother } from "@/lib/audio/smooth";
import { yinPitch } from "@/lib/audio/yin";
import { centsBetween, freqToNearestMidi, midiLabel, midiToFreq, midiToSpelled, SHARP_NAMES } from "@/lib/music/pitch";
import { TUNINGS, resolveTuning } from "@/lib/music/tunings";
import { capoEffectLine } from "@/lib/music/fretboard";
import { isNativeApp, keepAwake, successHaptic } from "@/lib/native";

export function TunerTab() {
  const { studio, update } = useStudio();
  const tuning = resolveTuning(studio.tuningId, studio.customTunings);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pitch, setPitch] = useState<number | null>(null);
  const [live, setLive] = useState(false);
  const [settled, setSettled] = useState<boolean[]>(() => Array(6).fill(false));
  const [more, setMore] = useState(false);
  const smoother = useRef(new PitchSmoother());
  const targets = tuning.midi.map((midi) => midiToFreq(midi, studio.referenceA4));
  const targetsRef = useRef(targets);
  const guidedRef = useRef(studio.tunerMode === "guided");
  const lockRef = useRef(studio.lockedString);
  const wasInTune = useRef(false);

  useEffect(() => {
    targetsRef.current = targets;
    guidedRef.current = studio.tunerMode === "guided";
    lockRef.current = studio.lockedString;
  }, [studio.lockedString, studio.tunerMode, targets]);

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
    let stream: MediaStream | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    const pitchSmoother = smoother.current;
    const ctx = audioContext();
    const buffer = new Float32Array(4096);

    async function start() {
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
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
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
            const next = pitchSmoother.push(detected?.frequency ?? null);
            setPitch(next);
            setLive(detected != null);
            if (next && guidedRef.current) {
              const freqs = targetsRef.current;
              const nearest = closestTarget(next, freqs);
              const index = lockRef.current ?? nearest.index;
              const offset = centsBetween(next, freqs[index] ?? next);
              setSettled((current) => {
                const updated = [...current];
                if (Math.abs(offset) <= 3) updated[index] = true;
                else if (Math.abs(offset) > 15) updated[index] = false;
                return updated.every((value, i) => value === current[i]) ? current : updated;
              });
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (err) {
        setError(micMessage(err));
        setRunning(false);
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") void ctx.resume();
    };
    document.addEventListener("visibilitychange", onVisibility);
    void start();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      source?.disconnect();
      stream?.getTracks().forEach((track) => track.stop());
      pitchSmoother.reset();
      document.removeEventListener("visibilitychange", onVisibility);
      setLive(false);
    };
  }, [running]);

  const a4 = studio.referenceA4;
  const guided = studio.tunerMode === "guided";
  const nearest = pitch ? closestTarget(pitch, targets) : null;
  const stringIndex = studio.lockedString ?? (guided && pitch && nearest ? nearest.index : guided ? 0 : -1);
  const targetFreq =
    !guided && pitch ? midiToFreq(freqToNearestMidi(pitch, a4), a4) : targets[stringIndex >= 0 ? stringIndex : 0];
  const cents = pitch ? centsBetween(pitch, targetFreq) : null;
  const inTune = cents != null && Math.abs(cents) <= 3 && live;

  useEffect(() => {
    if (inTune && !wasInTune.current) void successHaptic();
    wasInTune.current = inTune;
  }, [inTune]);

  const chromatic = pitch ? midiToSpelled(freqToNearestMidi(pitch), false) : null;
  const note = !guided
    ? chromatic
      ? `${midiToSpelled(freqToNearestMidi(pitch ?? 0, a4), false).name}${midiToSpelled(freqToNearestMidi(pitch ?? 0, a4), false).octave}`
      : "—"
    : stringIndex >= 0
      ? midiLabel(tuning.midi[stringIndex], tuning.flats)
      : "—";
  const detail = pitch
    ? `${pitch.toFixed(1)} Hz · target ${targetFreq.toFixed(1)} Hz`
    : running
      ? "Listening for a string…"
      : "Start the tuner, then pluck one string.";

  return (
    <div className="px-4 pb-4">
      <div className="mb-3 flex gap-2">
        <button
          type="button"
          onClick={() => update({ tunerMode: "guided" })}
          className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${studio.tunerMode === "guided" ? "bg-ink text-bg" : "glass"}`}
        >
          Guided
        </button>
        <button
          type="button"
          onClick={() => update({ tunerMode: "chromatic", lockedString: null })}
          className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${studio.tunerMode === "chromatic" ? "bg-ink text-bg" : "glass"}`}
        >
          Chromatic
        </button>
      </div>

      <TuningMeter cents={live ? cents : null} inTune={inTune} note={note} detail={detail} />

      {error ? <p className="mt-3 rounded-2xl bg-danger/15 px-3 py-3 text-sm text-danger">{error}</p> : null}

      <button
        type="button"
        onClick={() => {
          setError(null);
          setRunning((value) => !value);
        }}
        className="mt-3 min-h-14 w-full rounded-2xl bg-amber text-base font-semibold text-onfill"
      >
        {running ? "Stop tuner" : "Start tuner"}
      </button>
      {!running ? (
        <p className="mt-2 text-center text-xs leading-5 text-muted">The first tap asks to use the microphone.</p>
      ) : null}

      <label className="sr-only" htmlFor="tuner-tuning">
        Tuning
      </label>
      <select
        id="tuner-tuning"
        aria-label="Tuning"
        value={tuning.id}
        onChange={(event) => {
          update({ tuningId: event.target.value, lockedString: null });
          setSettled(Array(6).fill(false));
        }}
        className="mt-3 min-h-12 w-full rounded-2xl bg-raised px-3 text-base text-ink"
      >
        {TUNINGS.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
        {studio.customTunings.map((item) => (
          <option key={item.id} value={`custom:${item.id}`}>
            {item.name}
          </option>
        ))}
      </select>
      <p className="mt-2 text-xs leading-5 text-muted">{capoEffectLine(tuning.name, tuning.midi, 0, tuning.flats)}</p>

      {guided ? (
        <ul className="mt-4 grid gap-2">
          {tuning.midi.map((midi, index) => {
            const selected = stringIndex === index;
            const green = settled[index];
            return (
              <li key={`${tuning.id}-peg-${index}`}>
                <button
                  type="button"
                  onClick={() => {
                    update({ lockedString: studio.lockedString === index ? null : index });
                    audioContext();
                    void playReference(midiToFreq(midi));
                  }}
                  className={`flex min-h-14 w-full items-center justify-between rounded-2xl px-4 text-left ${
                    green ? "bg-emerald/20" : selected ? "bg-amber/15" : "glass"
                  }`}
                >
                  <span>
                    <span className="block text-[10px] tracking-widest text-muted uppercase">String {6 - index}</span>
                    <span className="text-lg font-semibold">{midiLabel(midi, tuning.flats)}</span>
                  </span>
                  <span className="text-right text-xs text-muted">
                    {midiToFreq(midi).toFixed(1)} Hz
                    <span className="mt-1 block">
                      {green ? "In tune" : studio.lockedString === index ? "Locked" : "Tap to lock + hear"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-center text-sm text-muted">
          Chromatic reads any note from {SHARP_NAMES[0]} through the guitar’s range. Reference tones still work from Guided mode.
        </p>
      )}

      {!running ? (
        <button
          type="button"
          className="mt-3 min-h-12 w-full rounded-2xl border border-ink/15 text-sm font-semibold"
          onClick={() => {
            audioContext();
            void playReference(targetFreq);
          }}
        >
          Play reference tone
        </button>
      ) : null}

      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore((value) => !value)}
        className="mt-4 flex min-h-12 w-full items-center justify-between text-left"
      >
        <span className="text-sm font-semibold">More</span>
        <span className="text-muted" aria-hidden>
          {more ? "▾" : "▸"}
        </span>
      </button>
      {more ? (
        <div className="space-y-2">
          <label className="block text-xs text-muted">
            Reference pitch · A = {a4} Hz (most music uses 440)
            <input
              type="range"
              min={430}
              max={450}
              value={a4}
              onChange={(event) => update({ referenceA4: Number(event.target.value) })}
              className="mt-1 w-full"
            />
          </label>
          <p className="text-xs leading-5 text-muted">
            The tuner hears the raw string, with no noise filtering, so the reading stays accurate.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function micMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return isNativeApp()
      ? "Microphone access was denied. Open Settings → Open String → Microphone, then tap Start tuner again."
      : "Microphone access was denied. On iPhone, allow the mic for Safari, then tap Start tuner again.";
  }
  if (name === "NotFoundError") return "No microphone was found on this device.";
  if (name === "SecurityError") return "The tuner needs a secure page. Use HTTPS, or localhost while developing.";
  return isNativeApp()
    ? "The microphone could not start. Open Settings → Open String → Microphone, then tap Start tuner again."
    : "The microphone could not start. On iPhone, open Settings → Safari → Microphone and allow this site, then tap Start tuner again.";
}
