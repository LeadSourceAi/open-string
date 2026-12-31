import type { Mode } from "./music/pitch";
import { TUNINGS } from "./music/tunings";
import {
  MAX_SHARE_CHORDS,
  MAX_SHARE_ID,
  MAX_SHARE_QUERY,
  MAX_SHARE_TITLE,
} from "./limits";

export type ShareState = {
  songPc: number;
  mode: Mode;
  capo: number;
  tuningId: string;
  shapeId: string;
  chords: string;
  title: string;
  notes: number[] | null;
};

const SHARE_KEYS = ["key", "mode", "capo", "tuning", "shape", "chords", "title", "notes"] as const;
const SHAPES = new Set(["G", "C", "D", "E", "A", "B", "auto", "off"]);
const TUNING_IDS = new Set(TUNINGS.map((tuning) => tuning.id));

function clip(value: string | null, max: number): string | undefined {
  if (!value) return undefined;
  const trimmed = value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, max);
}

function safeId(value: string | null): string | undefined {
  const clipped = clip(value, MAX_SHARE_ID);
  if (!clipped) return undefined;
  if (!/^[A-Za-z0-9:_-]+$/.test(clipped)) return undefined;
  return clipped;
}

export function sharePath(state: Partial<ShareState>): string {
  const params = new URLSearchParams();
  if (state.songPc != null) params.set("key", String(state.songPc));
  if (state.mode) params.set("mode", state.mode);
  if (state.capo != null) params.set("capo", String(state.capo));
  if (state.tuningId) params.set("tuning", state.tuningId.slice(0, MAX_SHARE_ID));
  if (state.shapeId) params.set("shape", state.shapeId.slice(0, 16));
  if (state.chords) params.set("chords", state.chords.slice(0, MAX_SHARE_CHORDS));
  if (state.title) params.set("title", state.title.slice(0, MAX_SHARE_TITLE));
  if (state.notes && state.notes.length === 6) params.set("notes", state.notes.join("."));
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

export function readShare(search: string): Partial<ShareState> | null {
  if (typeof search !== "string") return null;
  const raw = search.startsWith("/?") ? search.slice(2) : search.startsWith("?") ? search.slice(1) : search;
  if (!raw || raw.length > MAX_SHARE_QUERY) return null;
  const params = new URLSearchParams(raw);
  if (![...params.keys()].some((key) => (SHARE_KEYS as readonly string[]).includes(key))) {
    return null;
  }
  const songPc = Number(params.get("key"));
  const capo = Number(params.get("capo"));
  const mode = params.get("mode");
  const notes = params.get("notes");
  const parsedNotes = notes
    ? notes
        .split(".")
        .map(Number)
        .filter((note) => Number.isInteger(note) && note >= 24 && note <= 90)
    : [];
  const tuningId = safeId(params.get("tuning"));
  const shapeId = safeId(params.get("shape"));
  return {
    songPc: Number.isInteger(songPc) && songPc >= 0 && songPc <= 11 ? songPc : undefined,
    mode: mode === "minor" || mode === "major" ? mode : undefined,
    capo: Number.isInteger(capo) && capo >= 0 && capo <= 12 ? capo : undefined,
    tuningId: tuningId && (TUNING_IDS.has(tuningId) || tuningId.startsWith("custom:")) ? tuningId : undefined,
    shapeId: shapeId && SHAPES.has(shapeId) ? shapeId : undefined,
    chords: clip(params.get("chords"), MAX_SHARE_CHORDS),
    title: clip(params.get("title"), MAX_SHARE_TITLE),
    notes: parsedNotes.length === 6 ? parsedNotes : null,
  };
}
