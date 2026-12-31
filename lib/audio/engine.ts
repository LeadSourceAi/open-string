import {
  GUITAR_SAMPLE_HIGH,
  GUITAR_SAMPLE_LOW,
  midiToSampleName,
  sampleForFrequency,
} from "./samples";

export type SampleStatus = "idle" | "loading" | "ready";

let context: AudioContext | null = null;
let compressor: DynamicsCompressorNode | null = null;
let status: SampleStatus = "idle";
let prefetchStarted = false;
const subscribers = new Set<() => void>();
const buffers = new Map<number, Promise<AudioBuffer>>();

export function subscribeSampleStatus(onChange: () => void) {
  subscribers.add(onChange);
  return () => subscribers.delete(onChange);
}

export function getSampleStatus(): SampleStatus {
  return status;
}

function setStatus(next: SampleStatus) {
  if (status === next) return;
  status = next;
  subscribers.forEach((notify) => notify());
}

export function audioContext(): AudioContext {
  if (typeof window === "undefined") {
    throw new Error("Audio is only available in the browser.");
  }
  if (!context) {
    context = new AudioContext();
    compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 16;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.28;

    const send = context.createGain();
    send.gain.value = 0.2;
    const delay = context.createDelay(0.08);
    delay.delayTime.value = 0.021;
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2800;
    const feedback = context.createGain();
    feedback.gain.value = 0.16;

    compressor.connect(context.destination);
    compressor.connect(send);
    send.connect(delay);
    delay.connect(tone);
    tone.connect(feedback);
    feedback.connect(delay);
    tone.connect(context.destination);
  }
  if (context.state === "suspended") void context.resume();
  return context;
}

export async function unlockAudio(): Promise<void> {
  const ctx = audioContext();
  if (ctx.state === "suspended") await ctx.resume();
}

function loadSample(ctx: AudioContext, midi: number): Promise<AudioBuffer> {
  const cached = buffers.get(midi);
  if (cached) return cached;
  const file = `/samples/guitar/${midiToSampleName(midi)}.mp3`;
  const pending = fetch(file)
    .then((response) => {
      if (!response.ok) throw new Error(`Guitar sample ${midi} failed to load`);
      return response.arrayBuffer();
    })
    .then((bytes) => ctx.decodeAudioData(bytes.slice(0)));
  buffers.set(midi, pending);
  pending.catch(() => buffers.delete(midi));
  return pending;
}

function prefetchRemaining(ctx: AudioContext) {
  if (prefetchStarted) return;
  prefetchStarted = true;
  const queue: number[] = [];
  for (let midi = GUITAR_SAMPLE_LOW; midi <= GUITAR_SAMPLE_HIGH; midi += 1) queue.push(midi);
  let cursor = 0;
  const worker = async () => {
    while (cursor < queue.length) {
      const midi = queue[cursor];
      cursor += 1;
      try {
        await loadSample(ctx, midi);
      } catch {
        /* A missing note is skipped; the nearest cached neighbor is not required. */
      }
    }
  };
  void Promise.all([worker(), worker(), worker(), worker()]);
}

async function prepare(frequencies: number[]): Promise<Array<{ buffer: AudioBuffer; rate: number }>> {
  const ctx = audioContext();
  const specs = frequencies.map((frequency) => sampleForFrequency(frequency));
  const needsNetwork = specs.some((spec) => !buffers.has(spec.midi));
  if (needsNetwork && status === "idle") setStatus("loading");
  try {
    const decoded = await Promise.all(specs.map((spec) => loadSample(ctx, spec.midi)));
    if (status === "loading") setStatus("ready");
    prefetchRemaining(ctx);
    return decoded.map((buffer, index) => ({ buffer, rate: specs[index].playbackRate }));
  } catch (error) {
    if (status === "loading") setStatus("idle");
    throw error;
  }
}

function playBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  rate: number,
  when: number,
  velocity: number,
) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.setValueAtTime(rate, when);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(velocity, when);
  const stopAt = when + Math.min(buffer.duration / Math.max(rate, 0.5), 4.5);
  gain.gain.setValueAtTime(velocity, Math.max(when + 0.05, stopAt - 0.18));
  gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);
  source.connect(gain);
  gain.connect(compressor ?? ctx.destination);
  source.start(when);
  source.stop(stopAt + 0.02);
  window.setTimeout(() => {
    source.disconnect();
    gain.disconnect();
  }, Math.max(0, (stopAt - ctx.currentTime) * 1000) + 40);
}

/** Down-strum recorded steel-string notes, low string to high string. */
export async function strumFrequencies(frequencies: number[]): Promise<void> {
  if (frequencies.length === 0) return;
  const ctx = audioContext();
  const ordered = [...frequencies].sort((a, b) => a - b);
  const notes = await prepare(ordered);
  let when = ctx.currentTime + 0.015;
  notes.forEach((note, index) => {
    const velocity = (0.92 - index * 0.045) * 1.85;
    playBuffer(ctx, note.buffer, note.rate, when, Math.max(0.35, velocity));
    when += 0.026 + (index % 3) * 0.004;
  });
}

/** Tuner reference: the same recorded guitar note, one string. */
export async function playReference(frequency: number): Promise<void> {
  try {
    const ctx = audioContext();
    const [note] = await prepare([frequency]);
    playBuffer(ctx, note.buffer, note.rate, ctx.currentTime + 0.01, 1.7);
  } catch {
    /* A missing sample should not crash the tuner or chord sheet. */
  }
}
