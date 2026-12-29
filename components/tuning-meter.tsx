"use client";

type Props = {
  cents: number | null;
  inTune: boolean;
  note: string;
  detail: string;
};

export function TuningMeter({ cents, inTune, note, detail }: Props) {
  const clamped = cents == null ? 0 : Math.max(-50, Math.min(50, cents));
  const angle = (clamped / 50) * 68;
  const readout = cents == null ? "—" : `${cents > 0 ? "+" : ""}${cents.toFixed(0)}`;
  const flat = cents != null && cents < -3 && !inTune;
  const sharp = cents != null && cents > 3 && !inTune;

  return (
    <div
      data-intune={inTune ? "yes" : "no"}
      className={`glass relative overflow-hidden rounded-[2rem] px-4 py-5 text-center ${inTune ? "in-tune" : ""}`}
    >
      <div className="grid grid-cols-3 items-center px-1">
        <p className={`text-left text-[11px] font-semibold tracking-[0.2em] uppercase ${flat ? "text-amber" : "text-muted"}`}>
          Flat
        </p>
        <p className={`text-[11px] font-semibold tracking-[0.2em] uppercase ${inTune ? "text-emerald" : "text-muted"}`}>
          {inTune ? "In tune" : "Center"}
        </p>
        <p className={`text-right text-[11px] font-semibold tracking-[0.2em] uppercase ${sharp ? "text-amber" : "text-muted"}`}>
          Sharp
        </p>
      </div>

      <svg viewBox="0 0 360 210" className="mx-auto mt-1 w-full max-w-md" aria-hidden>
        <path
          d="M36 176 A144 144 0 0 1 324 176"
          fill="none"
          className="stroke-ink/15"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M162.5 33.1 A144 144 0 0 1 197.5 33.1"
          fill="none"
          className="stroke-emerald"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <g className="needle" style={{ transform: `rotate(${angle}deg)`, transformOrigin: "180px 176px" }}>
          <line
            x1="180"
            y1="176"
            x2="180"
            y2="48"
            className={inTune ? "stroke-emerald" : "stroke-amber"}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="180" cy="176" r="9" className={inTune ? "fill-emerald" : "fill-amber"} />
          <circle cx="180" cy="176" r="3.5" className="fill-bg" />
        </g>
      </svg>

      <p aria-live="polite" className={`font-display text-[4.75rem] leading-none tracking-tight ${inTune ? "text-emerald" : "text-ink"}`}>
        {note}
      </p>
      <p className={`mt-2 text-3xl font-semibold tabular-nums ${inTune ? "text-emerald" : "text-amber"}`}>{readout} cents</p>
      {inTune ? (
        <p className="mt-3 text-xl font-semibold tracking-[0.28em] text-emerald">IN TUNE</p>
      ) : flat ? (
        <p className="mt-3 text-xl font-semibold tracking-[0.28em] text-amber">FLAT</p>
      ) : sharp ? (
        <p className="mt-3 text-xl font-semibold tracking-[0.28em] text-amber">SHARP</p>
      ) : (
        <p className="mt-3 text-sm text-muted">Pluck and watch the needle</p>
      )}
      <p className="mt-2 text-sm text-muted">{detail}</p>
    </div>
  );
}
