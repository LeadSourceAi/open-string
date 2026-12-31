import { centsBetween } from "../music/pitch";

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[mid - 1] + sorted[mid]) / 2;
  return sorted[mid];
}

/**
 * Median of a short window, then an exponential moving average.
 * A jump bigger than `resetCents` (a new string) replaces the history
 * so the needle doesn't crawl across the guitar.
 */
export class PitchSmoother {
  private window: number[] = [];
  private ema: number | null = null;
  private misses = 0;

  constructor(
    private readonly windowSize = 5,
    private readonly alpha = 0.35,
    private readonly resetCents = 100,
    private readonly silenceFrames = 5,
  ) {}

  push(frequency: number | null): number | null {
    if (frequency == null || !Number.isFinite(frequency) || frequency <= 0) {
      this.misses += 1;
      if (this.misses >= this.silenceFrames) {
        this.reset();
        return null;
      }
      return this.ema;
    }
    this.misses = 0;
    if (this.ema != null && Math.abs(centsBetween(frequency, this.ema)) > this.resetCents) {
      this.window = [frequency];
      this.ema = frequency;
      return frequency;
    }
    this.window.push(frequency);
    if (this.window.length > this.windowSize) this.window.shift();
    const med = median(this.window);
    this.ema = this.ema == null ? med : this.ema * (1 - this.alpha) + med * this.alpha;
    return this.ema;
  }

  reset(): void {
    this.window = [];
    this.ema = null;
    this.misses = 0;
  }
}

export function closestTarget(
  frequency: number,
  targets: readonly number[],
): { index: number; cents: number } {
  let best = 0;
  let bestAbs = Number.POSITIVE_INFINITY;
  let bestCents = 0;
  targets.forEach((target, index) => {
    const cents = centsBetween(frequency, target);
    const abs = Math.abs(cents);
    if (abs < bestAbs) {
      best = index;
      bestAbs = abs;
      bestCents = cents;
    }
  });
  return { index: best, cents: bestCents };
}
