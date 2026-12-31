import type { Mode } from "./music/pitch";
import type { CapoStyle, ShapeId } from "./music/capo";
import type { VoicingGoal } from "./music/fretboard";
import { parseCustomTunings, type CustomTuning } from "./music/tunings";
import {
  MAX_SAVED_SONGS,
  MAX_SONG_ARTIST,
  MAX_SONG_SHEET,
  MAX_SONG_TITLE,
} from "./limits";

export const STORAGE_KEY = "open-string:v1";

export type TabId = "wheel" | "tunings" | "songs" | "tuner";
export type VibeFilter = "all" | "open" | "jazzy";
export type ThemePreference = "system" | "light" | "dark";
export type DotLabel = "fingers" | "notes" | "intervals";

export type SavedSong = {
  id: string;
  title: string;
  artist: string;
  keyPc: number;
  mode: Mode;
  sheet: string;
  capo: number;
  shapeId: ShapeId | "off";
  tuningId: string;
  swaps: Record<string, string>;
};

export type Studio = {
  tab: TabId;
  tuningId: string;
  songPc: number;
  mode: Mode;
  shapeId: ShapeId | "auto";
  vibe: VibeFilter;
  spotifyClientId: string;
  savedSongs: SavedSong[];
  hideInstallTip: boolean;
  tunerMode: "guided" | "chromatic";
  lockedString: number | null;
  theme: ThemePreference;
  walkthroughSeen: boolean;
  customTunings: CustomTuning[];
  ringStrings: number[];
  referenceA4: number;
  dotLabel: DotLabel;
  capoStyle: CapoStyle;
  sevenths: boolean;
  voicingGoal: VoicingGoal;
};

export const DEFAULT_STUDIO: Studio = {
  tab: "wheel",
  tuningId: "standard",
  songPc: 7,
  mode: "major",
  shapeId: "auto",
  vibe: "all",
  spotifyClientId: "",
  savedSongs: [],
  hideInstallTip: false,
  tunerMode: "guided",
  lockedString: null,
  theme: "system",
  walkthroughSeen: false,
  customTunings: [],
  ringStrings: [],
  referenceA4: 440,
  dotLabel: "fingers",
  capoStyle: "beginner",
  sevenths: false,
  voicingGoal: "easiest",
};

const TABS = new Set<TabId>(["wheel", "tunings", "songs", "tuner"]);
const THEMES = new Set<ThemePreference>(["system", "light", "dark"]);
const DOTS = new Set<DotLabel>(["fingers", "notes", "intervals"]);
const STYLES = new Set<CapoStyle>(["beginner", "open", "movement", "jazzy", "nocapo"]);
const GOALS = new Set<VoicingGoal>(["easiest", "open", "fingerpicking", "strumming", "leading", "jazz"]);
const SHAPES = new Set(["G", "C", "D", "E", "A", "B", "auto", "off"]);
const SONG_SHAPES = new Set(["G", "C", "D", "E", "A", "B", "off"]);

export function parseStudio(raw: string | null): Studio {
  if (!raw) return DEFAULT_STUDIO;
  if (raw.length > 400_000) return DEFAULT_STUDIO;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return DEFAULT_STUDIO;
    const value = parsed as Record<string, unknown>;
    const songPc = Number(value.songPc);
    return {
      tab: TABS.has(value.tab as TabId) ? (value.tab as TabId) : DEFAULT_STUDIO.tab,
      songPc: Number.isInteger(songPc) && songPc >= 0 && songPc <= 11 ? songPc : DEFAULT_STUDIO.songPc,
      mode: value.mode === "minor" ? "minor" : "major",
      shapeId: SHAPES.has(String(value.shapeId)) ? (value.shapeId as Studio["shapeId"]) : DEFAULT_STUDIO.shapeId,
      vibe: value.vibe === "open" || value.vibe === "jazzy" ? value.vibe : "all",
      spotifyClientId:
        typeof value.spotifyClientId === "string" && /^[A-Za-z0-9]{0,64}$/.test(value.spotifyClientId)
          ? value.spotifyClientId
          : "",
      savedSongs: Array.isArray(value.savedSongs)
        ? value.savedSongs.map(parseSavedSong).filter((song): song is SavedSong => song != null).slice(0, MAX_SAVED_SONGS)
        : [],
      hideInstallTip: value.hideInstallTip === true,
      tunerMode: value.tunerMode === "chromatic" ? "chromatic" : "guided",
      lockedString:
        typeof value.lockedString === "number" && value.lockedString >= 0 && value.lockedString <= 5
          ? value.lockedString
          : null,
      tuningId: typeof value.tuningId === "string" ? value.tuningId.slice(0, 80) : DEFAULT_STUDIO.tuningId,
      theme: THEMES.has(value.theme as ThemePreference) ? (value.theme as ThemePreference) : "system",
      walkthroughSeen: value.walkthroughSeen === true,
      customTunings: parseCustomTunings(value.customTunings),
      ringStrings: parseRing(value.ringStrings),
      referenceA4: clampA4(value.referenceA4),
      dotLabel: DOTS.has(value.dotLabel as DotLabel) ? (value.dotLabel as DotLabel) : "fingers",
      capoStyle: STYLES.has(value.capoStyle as CapoStyle) ? (value.capoStyle as CapoStyle) : "beginner",
      sevenths: value.sevenths === true,
      voicingGoal: GOALS.has(value.voicingGoal as VoicingGoal) ? (value.voicingGoal as VoicingGoal) : "easiest",
    };
  } catch {
    return DEFAULT_STUDIO;
  }
}

function clampA4(value: unknown): number {
  const number = Number(value);
  if (!Number.isInteger(number)) return 440;
  return Math.max(430, Math.min(450, number));
}

function parseRing(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(Number).filter((index) => Number.isInteger(index) && index >= 0 && index <= 5))];
}

function parseSavedSong(value: unknown): SavedSong | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const song = value as Record<string, unknown>;
  if (typeof song.id !== "string" || typeof song.sheet !== "string" || typeof song.title !== "string") return null;
  const keyPc = Number(song.keyPc);
  const capo = Number(song.capo);
  return {
    id: song.id.slice(0, 64),
    title: song.title.slice(0, MAX_SONG_TITLE),
    artist: typeof song.artist === "string" ? song.artist.slice(0, MAX_SONG_ARTIST) : "",
    keyPc: Number.isInteger(keyPc) && keyPc >= 0 && keyPc <= 11 ? keyPc : 0,
    mode: song.mode === "minor" ? "minor" : "major",
    sheet: song.sheet.slice(0, MAX_SONG_SHEET),
    capo: Number.isInteger(capo) && capo >= 0 && capo <= 12 ? capo : 0,
    shapeId: SONG_SHAPES.has(String(song.shapeId)) ? (song.shapeId as SavedSong["shapeId"]) : "off",
    tuningId: typeof song.tuningId === "string" ? song.tuningId.slice(0, 80) : "standard",
    swaps: parseSwaps(song.swaps),
  };
}

function parseSwaps(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const swaps: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>).slice(0, 80)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    if (typeof entry !== "string") continue;
    swaps[key.slice(0, 64)] = entry.slice(0, 32);
  }
  return swaps;
}
