import type { Mode } from "./music/pitch";
import type { CapoStyle, ShapeId } from "./music/capo";
import type { VoicingGoal } from "./music/fretboard";
import { parseCustomTunings, type CustomTuning } from "./music/tunings";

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

export function parseStudio(raw: string | null): Studio {
  if (!raw) return DEFAULT_STUDIO;
  try {
    const parsed = JSON.parse(raw) as Partial<Studio> & { setlists?: unknown };
    const { setlists: _removedSets, ...value } = parsed;
    const songPc = Number(value.songPc);
    return {
      ...DEFAULT_STUDIO,
      ...value,
      tab: TABS.has(value.tab as TabId) ? (value.tab as TabId) : DEFAULT_STUDIO.tab,
      songPc: Number.isInteger(songPc) && songPc >= 0 && songPc <= 11 ? songPc : DEFAULT_STUDIO.songPc,
      mode: value.mode === "minor" ? "minor" : "major",
      shapeId: SHAPES.has(String(value.shapeId)) ? (value.shapeId as Studio["shapeId"]) : DEFAULT_STUDIO.shapeId,
      vibe: value.vibe === "open" || value.vibe === "jazzy" ? value.vibe : "all",
      spotifyClientId: typeof value.spotifyClientId === "string" ? value.spotifyClientId : "",
      savedSongs: Array.isArray(value.savedSongs) ? value.savedSongs.filter(isSavedSong) : [],
      hideInstallTip: Boolean(value.hideInstallTip),
      tunerMode: value.tunerMode === "chromatic" ? "chromatic" : "guided",
      lockedString:
        typeof value.lockedString === "number" && value.lockedString >= 0 && value.lockedString <= 5
          ? value.lockedString
          : null,
      tuningId: typeof value.tuningId === "string" ? value.tuningId : DEFAULT_STUDIO.tuningId,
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

function isSavedSong(value: unknown): value is SavedSong {
  if (!value || typeof value !== "object") return false;
  const song = value as SavedSong;
  return typeof song.id === "string" && typeof song.sheet === "string" && typeof song.title === "string";
}
