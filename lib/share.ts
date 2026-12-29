import type { Mode } from "./music/pitch";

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

export function sharePath(state: Partial<ShareState>): string {
  const params = new URLSearchParams();
  if (state.songPc != null) params.set("key", String(state.songPc));
  if (state.mode) params.set("mode", state.mode);
  if (state.capo != null) params.set("capo", String(state.capo));
  if (state.tuningId) params.set("tuning", state.tuningId);
  if (state.shapeId) params.set("shape", state.shapeId);
  if (state.chords) params.set("chords", state.chords);
  if (state.title) params.set("title", state.title);
  if (state.notes && state.notes.length === 6) params.set("notes", state.notes.join("."));
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

export function readShare(search: string): Partial<ShareState> | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (![...params.keys()].some((key) => ["key", "mode", "capo", "tuning", "shape", "chords", "title", "notes"].includes(key))) {
    return null;
  }
  const songPc = Number(params.get("key"));
  const capo = Number(params.get("capo"));
  const mode = params.get("mode");
  const notes = params.get("notes");
  const parsedNotes = notes
    ? notes.split(".").map(Number).filter((note) => Number.isInteger(note) && note >= 24 && note <= 90)
    : [];
  return {
    songPc: Number.isInteger(songPc) && songPc >= 0 && songPc <= 11 ? songPc : undefined,
    mode: mode === "minor" || mode === "major" ? mode : undefined,
    capo: Number.isInteger(capo) && capo >= 0 && capo <= 12 ? capo : undefined,
    tuningId: params.get("tuning") || undefined,
    shapeId: params.get("shape") || undefined,
    chords: params.get("chords") || undefined,
    title: params.get("title") || undefined,
    notes: parsedNotes.length === 6 ? parsedNotes : null,
  };
}
