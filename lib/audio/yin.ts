export type YinResult = {
  frequency: number;
  probability: number;
};

export type YinOptions = {
  sampleRate: number;
  /** Lowest accepted pitch. Guitar low E is about 82 Hz; drop tunings go near 65. */
  minFrequency?: number;
  maxFrequency?: number;
  threshold?: number;
};

/**
 * YIN pitch detection (de Cheveigné & Kawahara) with parabolic interpolation.
 * Returns null when the signal is too quiet or no period clears the threshold.
 */
export function yinPitch(buffer: Float32Array, options: YinOptions): YinResult | null {
  const sampleRate = options.sampleRate;
  const minFrequency = options.minFrequency ?? 60;
  const maxFrequency = options.maxFrequency ?? 1200;
  const threshold = options.threshold ?? 0.12;

  const rms = rootMeanSquare(buffer);
  if (rms < 0.01) return null;

  const half = Math.floor(buffer.length / 2);
  if (half < 8) return null;

  const tauMin = Math.max(2, Math.floor(sampleRate / maxFrequency));
  const tauMax = Math.min(half - 2, Math.ceil(sampleRate / minFrequency));
  if (tauMax <= tauMin) return null;

  const difference = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau += 1) {
    let sum = 0;
    for (let i = 0; i < half; i += 1) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    difference[tau] = sum;
  }

  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau += 1) {
    running += difference[tau];
    cmnd[tau] = running === 0 ? 1 : (difference[tau] * tau) / running;
  }

  let tau = -1;
  for (let cursor = tauMin; cursor <= tauMax; cursor += 1) {
    if (cmnd[cursor] < threshold) {
      while (cursor + 1 <= tauMax && cmnd[cursor + 1] < cmnd[cursor]) cursor += 1;
      tau = cursor;
      break;
    }
  }
  if (tau < 0) return null;

  const better = parabolicTau(cmnd, tau);
  if (better <= 0) return null;
  const frequency = sampleRate / better;
  if (frequency < minFrequency || frequency > maxFrequency) return null;
  const probability = 1 - cmnd[tau];
  if (probability < 0.85) return null;
  return { frequency, probability };
}

export function rootMeanSquare(buffer: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buffer.length; i += 1) sum += buffer[i] * buffer[i];
  return Math.sqrt(sum / buffer.length);
}

function parabolicTau(cmnd: Float32Array, tau: number): number {
  const s0 = cmnd[tau - 1];
  const s1 = cmnd[tau];
  const s2 = cmnd[tau + 1];
  const denominator = 2 * (s0 - 2 * s1 + s2);
  if (denominator === 0) return tau;
  return tau + (s0 - s2) / denominator;
}

/** Harmonic series roughly like a plucked string, for tests and reference tones. */
export function synthesizeHarmonics(
  frequency: number,
  sampleRate: number,
  length: number,
  harmonics = 6,
): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    let sample = 0;
    for (let h = 1; h <= harmonics; h += 1) {
      sample += Math.sin(2 * Math.PI * frequency * h * t) / h;
    }
    out[i] = sample * 0.25;
  }
  return out;
}
