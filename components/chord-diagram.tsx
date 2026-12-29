"use client";

import { intervalLabel, pitchNames } from "@/lib/music/fretboard";
import { midiToSpelled, pcOf } from "@/lib/music/pitch";
import { diagramWindow, type Voicing } from "@/lib/music/voicing";
import type { DotLabel } from "@/lib/studio";

type Props = {
  voicing: Voicing;
  openMidi: readonly number[];
  capo?: number;
  flats?: boolean;
  rootPc: number;
  size?: "sm" | "lg";
  onPlay?: () => void;
  caption?: string;
  dotLabel?: DotLabel;
  /** Second row with the notes the strings sound with the capo on. Off by default to keep diagrams simple. */
  showCapoNotes?: boolean;
};

export function ChordDiagram({
  voicing,
  openMidi,
  capo = 0,
  flats = false,
  rootPc,
  size = "sm",
  onPlay,
  caption,
  dotLabel = "fingers",
  showCapoNotes = false,
}: Props) {
  const window = diagramWindow(voicing.frets);
  const width = size === "lg" ? 220 : 132;
  const tunedNames = pitchNames(openMidi, flats);
  const soundNames = pitchNames(
    openMidi.map((midi) => midi + capo),
    flats,
  );
  const showSounds = showCapoNotes && capo > 0 && soundNames.join() !== tunedNames.join();
  const labelH = showSounds ? 34 : 20;
  const noteCaption = caption || undefined;
  const top = 26;
  const fretH = size === "lg" ? 28 : 18;
  const left = 22;
  const right = width - 16;
  const height = top + window.count * fretH + labelH + (noteCaption ? 16 : 8);
  const stringX = (index: number) => left + (index * (right - left)) / 5;
  const spaceY = (fret: number) => top + (fret - window.base + 0.5) * fretH;

  const body = (
    <svg viewBox={`0 0 ${width} ${height}`} className={`mx-auto h-auto w-full ${size === "lg" ? "max-w-[18rem]" : "max-w-[10.5rem]"}`} role="img" aria-hidden={onPlay ? true : undefined}>
      {voicing.frets.map((fret, index) => {
        const x = stringX(index);
        const mark = fret < 0 ? "×" : fret === 0 ? "○" : "";
        return mark ? (
          <text
            key={`mark-${index}`}
            x={x}
            y={14}
            textAnchor="middle"
            className={fret < 0 ? "fill-danger" : "fill-ink"}
            fontSize={size === "lg" ? 13 : 11}
            fontWeight={700}
          >
            {mark}
          </text>
        ) : null;
      })}

      {window.nut ? (
        <rect x={left} y={top - 3} width={right - left} height={5} rx={1} className="fill-ink" />
      ) : (
        <text x={4} y={top + fretH * 0.72} className="fill-amber" fontSize="11" fontWeight={700}>
          {window.base}fr
        </text>
      )}

      {Array.from({ length: window.count + 1 }, (_, index) => (
        <line
          key={`fret-${index}`}
          x1={left}
          x2={right}
          y1={top + index * fretH}
          y2={top + index * fretH}
          className="stroke-ink/35"
          strokeWidth={index === 0 && window.nut ? 0 : 1.4}
        />
      ))}
      {voicing.frets.map((_, index) => (
        <line
          key={`string-${index}`}
          x1={stringX(index)}
          x2={stringX(index)}
          y1={top}
          y2={top + window.count * fretH}
          className="stroke-ink/80"
          strokeWidth={1 + index * 0.12}
        />
      ))}

      {voicing.barre ? (
        <rect
          x={stringX(voicing.barre.from) - 7}
          y={spaceY(voicing.barre.fret) - 6}
          width={stringX(voicing.barre.to) - stringX(voicing.barre.from) + 14}
          height={12}
          rx={6}
          className="fill-amber"
        />
      ) : null}

      {voicing.frets.map((fret, index) => {
        if (fret <= 0 || fret < window.base || fret >= window.base + window.count) return null;
        const midi = openMidi[index] + capo + fret;
        const isRoot = pcOf(midi) === rootPc;
        const x = stringX(index);
        const y = spaceY(fret);
        return (
          <g key={`dot-${index}`}>
            <circle cx={x} cy={y} r={size === "lg" ? 9 : 7} className={isRoot ? "fill-amber" : "fill-ink"} />
            {dotText(dotLabel, voicing.fingers[index], midi, rootPc) ? (
              <text
                x={x}
                y={y + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={dotLabel === "fingers" ? (size === "lg" ? 11 : 9) : size === "lg" ? 8 : 6.5}
                fontWeight={700}
                className="fill-bg"
              >
                {dotText(dotLabel, voicing.fingers[index], midi, rootPc)}
              </text>
            ) : null}
          </g>
        );
      })}

      {tunedNames.map((name, index) => (
        <text
          key={`tuned-${index}`}
          x={stringX(index)}
          y={top + window.count * fretH + 14}
          textAnchor="middle"
          className="fill-muted"
          fontSize="10"
        >
          {name}
        </text>
      ))}
      {showSounds
        ? soundNames.map((name, index) => (
            <text
              key={`sound-${index}`}
              x={stringX(index)}
              y={top + window.count * fretH + 28}
              textAnchor="middle"
              className="fill-amber"
              fontSize="10"
            >
              {name}
            </text>
          ))
        : null}
      {noteCaption ? (
        <text x={width / 2} y={height - 4} textAnchor="middle" className="fill-muted" fontSize="9">
          {noteCaption}
        </text>
      ) : null}
    </svg>
  );

  function dotText(mode: DotLabel, finger: number, midi: number, root: number): string {
    if (mode === "notes") return midiToSpelled(midi, Boolean(flats)).name;
    if (mode === "intervals") return intervalLabel(pcOf(midi), root);
    return finger > 0 ? String(finger) : "";
  }

  if (!onPlay) return body;
  return (
    <button type="button" onClick={onPlay} className="block w-full rounded-2xl text-left" aria-label={`Hear ${voicing.symbol}`}>
      {body}
    </button>
  );
}
