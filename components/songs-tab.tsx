"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChordDetail } from "@/components/chord-sheet";
import { useStudio } from "@/components/studio-context";
import {
  capoFret,
  familiesFor,
  familyById,
  type ShapeId,
} from "@/lib/music/capo";
import { transposeChordSymbol } from "@/lib/music/chord";
import { KEY_WHEEL, keyName, mod12, preferFlats } from "@/lib/music/pitch";
import { collectChords, describeKey, parseChordSheet, type SheetChord } from "@/lib/songs/parse";
import { searchCatalog, type CatalogSong } from "@/lib/songs/catalog";
import {
  beginSpotifyLogin,
  completeSpotifyLogin,
  currentlyPlaying,
  disconnectSpotify,
  lookupOembed,
  myPlaylists,
  playlistTracks,
  recentlyPlayed,
  redirectUri,
  setSpotifyStatus,
  spotifyConnected,
  spotifyStatus,
  subscribeSpotify,
  type SpotifyTrack,
} from "@/lib/spotify/client";
import type { Mode } from "@/lib/music/pitch";
import { resolveTuning, uniformOffset } from "@/lib/music/tunings";
import { readShare, sharePath } from "@/lib/share";
import { createId } from "@/lib/id";
import { MAX_SONG_SHEET } from "@/lib/limits";
import { useModal } from "@/components/use-modal";
import type { SavedSong } from "@/lib/studio";

type Draft = {
  title: string;
  artist: string;
  keyPc: number;
  mode: Mode;
  sheet: string;
  capo: number;
  shapeId: ShapeId | "off";
  swaps: Record<string, string>;
};

/** Spotify sign-in needs a developer Client ID, so it stays off in the store version. The no-login link lookup still works. */
const SPOTIFY_LOGIN = false;

const EMPTY: Draft = {
  title: "",
  artist: "",
  keyPc: 0,
  mode: "major",
  sheet: "",
  capo: 0,
  shapeId: "off",
  swaps: {},
};

export function SongsTab() {
  const { studio, update } = useStudio();
  const tuning = resolveTuning(studio.tuningId, studio.customTunings);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, keyPc: studio.songPc, mode: studio.mode });
  const shareSearch = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => "",
  );
  const [appliedShare, setAppliedShare] = useState("");
  if (shareSearch && shareSearch !== appliedShare) {
    setAppliedShare(shareSearch);
    setDraft((current) => draftFromShare(current, shareSearch));
  }
  const [showShapes, setShowShapes] = useState(true);
  const [link, setLink] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const connected = useSyncExternalStore(subscribeSpotify, () => (spotifyConnected() ? "yes" : "no"), () => "no") === "yes";
  const spotifyNote = useSyncExternalStore(subscribeSpotify, spotifyStatus, () => "");
  const [tracks, setTracks] = useState<SpotifyTrack[]>([]);
  const [playlists, setPlaylists] = useState<Array<{ id: string; name: string }>>([]);
  const [selected, setSelected] = useState<SheetChord | null>(null);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

  useEffect(() => {
    const load = () => {
      const raw = localStorage.getItem("open-string:helper-song");
      if (!raw) return;
      localStorage.removeItem("open-string:helper-song");
      try {
        const song = JSON.parse(raw) as {
          title?: string;
          sheet?: string;
          keyPc?: number;
          mode?: Mode;
          capo?: number;
          shapeId?: ShapeId | "off";
        };
        if (!song || typeof song !== "object") return;
        const keyPc = Number(song.keyPc);
        const capo = Number(song.capo);
        setDraft({
          title: typeof song.title === "string" && song.title.trim() ? song.title.slice(0, 120) : "From Ask",
          artist: "",
          keyPc: Number.isInteger(keyPc) && keyPc >= 0 && keyPc <= 11 ? keyPc : studio.songPc,
          mode: song.mode === "minor" ? "minor" : "major",
          sheet: typeof song.sheet === "string" ? song.sheet.slice(0, MAX_SONG_SHEET) : "",
          capo: Number.isInteger(capo) && capo >= 0 && capo <= 12 ? capo : 0,
          shapeId: song.shapeId === "off" || song.shapeId === "G" || song.shapeId === "C" || song.shapeId === "D" || song.shapeId === "E" || song.shapeId === "A" || song.shapeId === "B" ? song.shapeId : "off",
          swaps: {},
        });
        setMessage("Loaded from Ask. The chart is the concert chords.");
        setShowShapes(false);
      } catch {
        localStorage.removeItem("open-string:helper-song");
      }
    };
    window.addEventListener("open-string-helper-song", load);
    load();
    return () => window.removeEventListener("open-string-helper-song", load);
  }, [studio.songPc]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const error = params.get("error");
    if (!code && !error) return;
    const next = new URL(window.location.href);
    next.searchParams.delete("code");
    next.searchParams.delete("state");
    next.searchParams.delete("error");
    next.searchParams.delete("error_description");
    window.history.replaceState({}, "", `${next.pathname}${next.search}${next.hash}`);
    if (!code) {
      setSpotifyStatus("Spotify login was cancelled.");
      return;
    }
    void completeSpotifyLogin(code, studio.spotifyClientId, params.get("state"))
      .then(() => setSpotifyStatus("Spotify connected."))
      .catch((err: unknown) =>
        setSpotifyStatus(err instanceof Error ? err.message : "Spotify login failed."),
      );
  }, [studio.spotifyClientId]);

  const catalog = useMemo(() => searchCatalog(query), [query]);
  const lines = useMemo(() => parseChordSheet(draft.sheet), [draft.sheet]);
  const keyRead = useMemo(() => describeKey(collectChords(lines).map((chord) => chord.parsed)), [lines]);
  const [printLines, setPrintLines] = useState<string[] | null>(null);
  const offset = uniformOffset(tuning) ?? 0;
  const shapePc = draft.shapeId === "off" ? null : familyById(draft.shapeId).pc;
  const capo = shapePc == null ? draft.capo : capoFret(draft.keyPc, shapePc, offset);
  const shift = shapePc == null ? mod12(-draft.capo) : mod12(shapePc - draft.keyPc);
  const destination = mod12(draft.keyPc + shift);

  function loadSong(song: CatalogSong) {
    setDraft({
      title: song.title,
      artist: song.artist,
      keyPc: song.keyPc,
      mode: song.mode,
      sheet: song.sheet,
      capo: 0,
      shapeId: "off",
      swaps: {},
    });
    setShowShapes(true);
    setKeyOpen(false);
    setMessage(null);
  }

  function shownSymbol(chord: SheetChord) {
    if (!showShapes) return draft.swaps[chord.id] ?? chord.symbol;
    return draft.swaps[chord.id] ?? transposeChordSymbol(chord.symbol, shift, draft.mode, destination);
  }

  function save() {
    if (!draft.title.trim() || !draft.sheet.trim()) {
      setMessage("Add a title and a chord sheet before saving.");
      return;
    }
    const song: SavedSong = {
      id: createId(),
      title: draft.title.trim(),
      artist: draft.artist.trim(),
      keyPc: draft.keyPc,
      mode: draft.mode,
      sheet: draft.sheet,
      capo,
      shapeId: draft.shapeId,
      tuningId: tuning.id,
      swaps: draft.swaps,
    };
    update({ savedSongs: [song, ...studio.savedSongs].slice(0, 40) });
    setMessage("Saved on this device.");
  }

  const ug = `https://www.ultimate-guitar.com/search.php?search_type=title&value=${encodeURIComponent(
    `${draft.title} ${draft.artist}`.trim() || query,
  )}`;

  const hasSong = draft.sheet.trim().length > 0;
  const family = draft.shapeId === "off" ? null : familiesFor(draft.mode).find((item) => item.id === draft.shapeId) ?? null;
  const headline =
    family != null
      ? capo === 0
        ? `No capo. Play ${family.label}.`
        : `Capo on fret ${capo}. Play ${family.label}.`
      : capo === 0
        ? "No capo. Play it as written."
        : `Capo on fret ${capo}.`;
  const wheelKey = keyName(studio.mode, studio.songPc);

  return (
    <div className="px-4 pb-4">
      <label className="block">
        <span className="font-display text-[2rem] leading-none">Pick a song</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search: Wonderwall, Hallelujah, folk…"
          aria-label="Search the built-in songs"
          className="mt-3 min-h-12 w-full rounded-2xl bg-raised px-3 text-base text-ink outline-none"
        />
      </label>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
        {catalog.slice(0, 12).map((song) => (
          <button
            key={song.id}
            type="button"
            onClick={() => loadSong(song)}
            aria-pressed={draft.title === song.title && draft.sheet === song.sheet}
            className={`min-h-16 w-40 shrink-0 rounded-2xl px-3 py-2 text-left ${
              draft.title === song.title && draft.sheet === song.sheet ? "bg-amber/15 ring-1 ring-amber/40" : "glass"
            }`}
          >
            <span className="block truncate text-sm font-semibold">{song.title}</span>
            <span className="block truncate text-[11px] text-muted">{song.artist}</span>
          </button>
        ))}
      </div>

      {studio.savedSongs.length > 0 ? (
        <section className="mt-5">
          <h2 className="text-sm font-semibold">Saved on this phone</h2>
          <ul className="mt-2 grid gap-2">
            {studio.savedSongs.map((song) => (
              <li key={song.id} className="glass flex items-center justify-between rounded-2xl px-3 py-2">
                <button
                  type="button"
                  className="min-h-11 text-left"
                  onClick={() => {
                    setDraft({
                      title: song.title,
                      artist: song.artist,
                      keyPc: song.keyPc,
                      mode: song.mode,
                      sheet: song.sheet,
                      capo: song.capo,
                      shapeId: song.shapeId,
                      swaps: song.swaps ?? {},
                    });
                    setMessage(null);
                  }}
                >
                  <span className="block text-sm font-semibold">{song.title}</span>
                  <span className="block text-[11px] text-muted">{song.artist || keyName(song.mode, song.keyPc)}</span>
                </button>
                <button
                  type="button"
                  className="min-h-11 px-2 text-xs text-muted"
                  onClick={() => update({ savedSongs: studio.savedSongs.filter((item) => item.id !== song.id) })}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hasSong ? (
        <section className="glass mt-5 rounded-3xl p-4">
          {draft.title ? (
            <p className="eyebrow">
              {draft.title}
              {draft.artist ? ` · ${draft.artist}` : ""}
            </p>
          ) : null}
          <p className="font-display mt-2 text-3xl leading-tight">{headline}</p>
          <p className="mt-1 text-sm text-muted">Sounds in {keyName(draft.mode, draft.keyPc)}</p>

          {capo > 0 || family != null ? (
            <div className="mt-3 flex rounded-full bg-bg p-1" role="radiogroup" aria-label="Chord display">
              <button
                type="button"
                role="radio"
                aria-checked={showShapes}
                onClick={() => setShowShapes(true)}
                className={`min-h-11 flex-1 rounded-full text-xs font-semibold ${showShapes ? "bg-ink text-bg" : "text-muted"}`}
              >
                What to play
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!showShapes}
                onClick={() => setShowShapes(false)}
                className={`min-h-11 flex-1 rounded-full text-xs font-semibold ${!showShapes ? "bg-ink text-bg" : "text-muted"}`}
              >
                Real chord names
              </button>
            </div>
          ) : null}

          <article className="mt-4 space-y-3">
            {lines.map((line, index) => {
              if (line.type === "blank") return <div key={index} className="h-2" />;
              if (line.type === "section") {
                return (
                  <h3 key={index} className="text-xs font-semibold tracking-[0.18em] text-amber uppercase">
                    {line.label}
                  </h3>
                );
              }
              if (line.type === "chords") {
                return (
                  <div key={index} className="flex flex-wrap gap-2">
                    {line.chords.map((chord) => (
                      <ChordPill key={chord.id} label={shownSymbol(chord)} onClick={() => setSelected({ ...chord, symbol: shownSymbol(chord) })} />
                    ))}
                  </div>
                );
              }
              return (
                <p key={index} className="text-sm leading-7">
                  {line.pieces.map((piece, pieceIndex) =>
                    piece.type === "text" ? (
                      <span key={pieceIndex}>{piece.text}</span>
                    ) : (
                      <ChordPill
                        key={piece.id}
                        label={shownSymbol(piece)}
                        onClick={() => setSelected({ ...piece, symbol: shownSymbol(piece) })}
                      />
                    ),
                  )}
                </p>
              );
            })}
          </article>
          <p className="mt-3 text-xs text-muted">Tap a chord to see where your fingers go.</p>

          <button
            type="button"
            aria-expanded={keyOpen}
            onClick={() => setKeyOpen((value) => !value)}
            className="mt-4 flex min-h-12 w-full items-center justify-between border-t border-ink/10 pt-2 text-left"
          >
            <span className="text-sm font-semibold">Change key or capo</span>
            <span className="text-muted" aria-hidden>
              {keyOpen ? "▾" : "▸"}
            </span>
          </button>
          {keyOpen ? (
            <div className="space-y-3 pb-1">
              {collectChords(lines).length > 0 ? <p className="text-xs leading-5 text-muted">{keyRead.note}</p> : null}
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Song key"
                  value={draft.keyPc}
                  onChange={(event) => setDraft({ ...draft, keyPc: Number(event.target.value), swaps: {} })}
                  className="min-h-12 rounded-2xl bg-ink/8 px-2 text-sm"
                >
                  {KEY_WHEEL.map((key) => (
                    <option key={key.pc} value={key.pc}>
                      {key.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Major or minor"
                  value={draft.mode}
                  onChange={(event) => setDraft({ ...draft, mode: event.target.value as Mode, swaps: {} })}
                  className="min-h-12 rounded-2xl bg-ink/8 px-2 text-sm"
                >
                  <option value="major">Major</option>
                  <option value="minor">Minor</option>
                </select>
              </div>
              <div>
                <p className="text-xs font-semibold">Shapes to play</p>
                <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, shapeId: "off", swaps: {} })}
                    className={`min-h-11 shrink-0 rounded-full px-3 text-xs font-semibold ${draft.shapeId === "off" ? "bg-ink text-bg" : "border border-ink/10"}`}
                  >
                    As written
                  </button>
                  {familiesFor(draft.mode).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, shapeId: item.id, swaps: {} })}
                      className={`min-h-11 shrink-0 rounded-full px-3 text-xs font-semibold ${
                        draft.shapeId === item.id ? "bg-amber text-onfill" : "border border-ink/10"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              {draft.shapeId === "off" ? (
                <label className="block text-xs text-muted">
                  Capo on fret {draft.capo}
                  <input
                    type="range"
                    min={0}
                    max={11}
                    value={draft.capo}
                    onChange={(event) => setDraft({ ...draft, capo: Number(event.target.value), swaps: {} })}
                    className="mt-2 w-full accent-amber"
                  />
                </label>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="min-h-11 rounded-full border border-ink/10 px-2 text-xs font-semibold"
                  onClick={() => setDraft({ ...draft, keyPc: studio.songPc, mode: studio.mode, swaps: {} })}
                >
                  Use Wheel key ({wheelKey})
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-full border border-ink/10 px-2 text-xs font-semibold"
                  onClick={() => update({ songPc: draft.keyPc, mode: draft.mode, shapeId: "auto", tab: "wheel" })}
                >
                  Open on the Wheel
                </button>
              </div>
              {uniformOffset(tuning) === null ? (
                <p className="text-xs leading-5 text-muted">
                  Diagrams use grips for {tuning.name} when there is one.
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : (
        <p className="mt-5 rounded-3xl bg-raised px-4 py-4 text-sm leading-6 text-muted">
          Pick a song above to see the capo and chords, or add your own below.
        </p>
      )}

      <section className="glass mt-4 rounded-3xl px-4">
        <button
          type="button"
          aria-expanded={addOpen}
          onClick={() => setAddOpen((value) => !value)}
          className="flex min-h-14 w-full items-center justify-between text-left"
        >
          <span className="text-sm font-semibold">Add your own song</span>
          <span className="text-muted" aria-hidden>
            {addOpen ? "▾" : "▸"}
          </span>
        </button>
        {addOpen ? (
          <div className="pb-4">
            <p className="text-xs leading-5 text-muted">Paste a Spotify song link to fill in the title, or type it in.</p>
            <div className="mt-2 flex gap-2">
              <input
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="https://open.spotify.com/track/…"
                className="min-h-12 min-w-0 flex-1 rounded-2xl bg-ink/8 px-3 text-sm"
              />
              <button
                type="button"
                className="min-h-12 rounded-2xl bg-ink px-3 text-sm font-semibold text-bg"
                onClick={() => {
                  void lookupOembed(link)
                    .then((song) => {
                      const match = searchCatalog(song.title).find(
                        (item) => item.title.toLowerCase() === song.title.toLowerCase(),
                      );
                      setDraft((current) => ({
                        ...current,
                        title: song.title,
                        artist: song.artist,
                        ...(match
                          ? { keyPc: match.keyPc, mode: match.mode, sheet: match.sheet, swaps: {}, capo: 0, shapeId: "off" as const }
                          : {}),
                      }));
                      setMessage(match ? "Loaded the built-in chart for this song." : "Found it. Now paste the chords below.");
                    })
                    .catch((err: unknown) => setMessage(err instanceof Error ? err.message : "Couldn't read that link."));
                }}
              >
                Look up
              </button>
            </div>
            {SPOTIFY_LOGIN ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {connected ? (
                  <>
                    <button type="button" className="min-h-11 rounded-full bg-amber/15 px-3 text-xs font-semibold text-amber" onClick={() => void loadSpotify("now")}>
                      Currently playing
                    </button>
                    <button type="button" className="min-h-11 rounded-full border border-ink/10 px-3 text-xs font-semibold" onClick={() => void loadSpotify("recent")}>
                      Recently played
                    </button>
                    <button type="button" className="min-h-11 rounded-full border border-ink/10 px-3 text-xs font-semibold" onClick={() => void loadSpotify("playlists")}>
                      Playlists
                    </button>
                    <button
                      type="button"
                      className="min-h-11 rounded-full px-3 text-xs text-muted"
                      onClick={() => {
                        disconnectSpotify();
                        setTracks([]);
                      }}
                    >
                      Disconnect
                    </button>
                  </>
                ) : (
                  <button type="button" className="min-h-11 text-xs font-semibold text-amber" onClick={() => setSettings(true)}>
                    Connect Spotify
                  </button>
                )}
              </div>
            ) : null}
            {tracks.length > 0 ? (
              <ul className="mt-3 grid gap-2">
                {tracks.map((track) => (
                  <li key={track.id}>
                    <button type="button" className="flex min-h-14 w-full items-center gap-3 text-left" onClick={() => pickTrack(track)}>
                      {track.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={track.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                      ) : (
                        <span className="h-12 w-12 rounded-lg bg-ink/8" />
                      )}
                      <span>
                        <span className="block text-sm font-semibold">{track.name}</span>
                        <span className="block text-xs text-muted">{track.artist}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {playlists.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {playlists.map((playlist) => (
                  <button
                    key={playlist.id}
                    type="button"
                    className="min-h-11 rounded-full border border-ink/10 px-3 text-xs"
                    onClick={() => {
                      void playlistTracks(studio.spotifyClientId, playlist.id)
                        .then(setTracks)
                        .catch((err: unknown) => setMessage(err instanceof Error ? err.message : "Playlist failed."));
                    }}
                  >
                    {playlist.name}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="mt-3 grid grid-cols-2 gap-2">
              <input
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                placeholder="Song title"
                className="min-h-12 rounded-2xl bg-raised px-3 text-sm"
              />
              <input
                value={draft.artist}
                onChange={(event) => setDraft({ ...draft, artist: event.target.value })}
                placeholder="Artist"
                className="min-h-12 rounded-2xl bg-raised px-3 text-sm"
              />
            </div>
            <textarea
              value={draft.sheet}
              onChange={(event) => setDraft({ ...draft, sheet: event.target.value.slice(0, MAX_SONG_SHEET), swaps: {} })}
              placeholder={"Paste the chords here\n\n[Verse]\nG        D/F#     Em       Cadd9\n[G]Amazing [D]grace"}
              className="mt-2 min-h-36 w-full rounded-2xl bg-raised px-3 py-3 text-sm leading-6"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-amber px-3 text-xs font-semibold text-onfill"
                onClick={() => {
                  const chords = collectChords(lines);
                  if (chords.length === 0) {
                    setMessage("No chords found yet.");
                    return;
                  }
                  const detected = describeKey(chords.map((chord) => chord.parsed));
                  setDraft({ ...draft, keyPc: detected.pc, mode: detected.mode, swaps: {} });
                  setMessage(`${keyName(detected.mode, detected.pc)} · ${detected.confidence} confidence. ${detected.note}`);
                }}
              >
                Find the key
              </button>
              <button type="button" onClick={save} className="min-h-11 rounded-full border border-ink/15 px-3 text-xs font-semibold">
                Save song
              </button>
              <a href={ug} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full px-3 text-xs font-semibold text-amber">
                Find chords on Ultimate Guitar
              </a>
            </div>
          </div>
        ) : null}
      </section>

      {message || spotifyNote ? <p className="mt-4 text-sm text-amber">{message || spotifyNote}</p> : null}

      {selected ? (
        <ChordDetail
          symbol={selected.symbol}
          tuning={tuning}
          capo={capo}
          mode={draft.mode}
          spellingTonic={destination}
          vibe={studio.vibe}
          onVibe={(vibe) => update({ vibe })}
          preferStandardShapes={uniformOffset(tuning) !== null}
          flats={tuning.flats || preferFlats(draft.mode, destination)}
          ringOpen={studio.ringStrings}
          dotLabel={studio.dotLabel}
          onClose={() => setSelected(null)}
          onUse={(symbol) => {
            setDraft({ ...draft, swaps: { ...draft.swaps, [selected.id]: symbol } });
            setSelected(null);
          }}
        />
      ) : null}

      {SPOTIFY_LOGIN && settings ? (
        <SpotifySettings
          origin={origin}
          onClose={() => setSettings(false)}
          onNeedClientId={() => setMessage("Paste the Client ID from your Spotify app first.")}
        />
      ) : null}

      {hasSong ? (
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="min-h-12 rounded-2xl border border-ink/10 text-sm font-semibold"
          onClick={() => {
            const path = sharePath({
              songPc: draft.keyPc,
              mode: draft.mode,
              capo,
              tuningId: tuning.id,
              shapeId: draft.shapeId,
              chords: draft.sheet.replace(/\s+/g, " ").trim().slice(0, 180),
              title: draft.title,
              notes: tuning.custom ? tuning.midi : null,
            });
            const url = `${window.location.origin}${path}`;
            void navigator.clipboard.writeText(url).then(
              () => setMessage("Share link copied."),
              () => setMessage(url),
            );
          }}
        >
          Share link
        </button>
        <button
          type="button"
          className="min-h-12 rounded-2xl border border-ink/10 text-sm font-semibold"
          onClick={() => {
            setPrintLines([
              draft.title || "Chord chart",
              draft.artist,
              `${keyName(draft.mode, draft.keyPc)} · capo ${capo} · ${tuning.name}`,
              draft.sheet || "No chart yet.",
            ]);
            window.setTimeout(() => window.print(), 60);
          }}
        >
          Print chart
        </button>
      </div>
      ) : null}
      {printLines ? (
        <section className="print-root">
          {printLines.map((line, index) => (
            <p key={`${index}-${line.slice(0, 24)}`} className="print-line">
              {line}
            </p>
          ))}
        </section>
      ) : null}
    </div>
  );

  function pickTrack(track: SpotifyTrack) {
    const match = searchCatalog(track.name).find((item) => item.title.toLowerCase() === track.name.toLowerCase());
    setDraft((current) => ({
      ...current,
      title: track.name,
      artist: track.artist,
      ...(match
        ? { sheet: match.sheet, keyPc: match.keyPc, mode: match.mode, swaps: {}, capo: 0, shapeId: "off" as const }
        : {}),
    }));
    setMessage(match ? "Loaded the built-in chart." : "Track selected. Paste chords to transpose them.");
  }

  async function loadSpotify(kind: "now" | "recent" | "playlists") {
    try {
      if (kind === "now") {
        const track = await currentlyPlaying(studio.spotifyClientId);
        setTracks(track ? [track] : []);
        setMessage(track ? null : "Nothing is playing right now.");
      } else if (kind === "recent") {
        setTracks(await recentlyPlayed(studio.spotifyClientId));
        setPlaylists([]);
      } else {
        const lists = await myPlaylists(studio.spotifyClientId);
        setPlaylists(lists.map((item) => ({ id: item.id, name: item.name })));
        setMessage(lists.length ? null : "No playlists were returned.");
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Spotify request failed.");
    }
  }
}

function ChordPill({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mx-0.5 inline-flex min-h-11 items-center rounded-full bg-amber/15 px-3 text-sm font-semibold text-amber">
      {label}
    </button>
  );
}

function draftFromShare(base: Draft, search: string): Draft {
  const shared = readShare(search);
  if (!shared?.chords && !shared?.title) return base;
  const shapeId =
    shared.shapeId === "off" ||
    shared.shapeId === "G" ||
    shared.shapeId === "C" ||
    shared.shapeId === "D" ||
    shared.shapeId === "E" ||
    shared.shapeId === "A" ||
    shared.shapeId === "B"
      ? shared.shapeId
      : base.shapeId;
  return {
    ...base,
    title: shared.title || base.title,
    sheet: shared.chords || base.sheet,
    keyPc: shared.songPc ?? base.keyPc,
    mode: shared.mode ?? base.mode,
    capo: shared.capo ?? base.capo,
    shapeId,
    swaps: {},
  };
}

function SpotifySettings({
  origin,
  onClose,
  onNeedClientId,
}: {
  origin: string;
  onClose: () => void;
  onNeedClientId: () => void;
}) {
  const { studio, update } = useStudio();
  const dialog = useModal(onClose);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/50 md:items-center md:justify-center" onClick={onClose}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="spotify-settings-title"
        className="pb-safe max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-raised p-5 md:max-w-md md:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="spotify-settings-title" className="font-display text-3xl">
          Connect Spotify
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted">
          <li>Open the Spotify developer dashboard and create an app.</li>
          <li>
            Add this exact Redirect URI:
            <button
              type="button"
              className="mt-1 block w-full rounded-xl bg-ink/8 px-3 py-2 text-left text-xs text-amber"
              onClick={() => void navigator.clipboard.writeText(origin ? `${origin}/` : redirectUri())}
            >
              {origin ? `${origin}/` : "Loading redirect URI…"} · tap to copy
            </button>
          </li>
          <li>Paste the Client ID here. It stays in local storage on this device. No client secret is used.</li>
        </ol>
        <input
          value={studio.spotifyClientId}
          onChange={(event) => update({ spotifyClientId: event.target.value.trim().slice(0, 64) })}
          placeholder="Spotify Client ID"
          className="mt-4 min-h-12 w-full rounded-2xl bg-ink/8 px-3 text-sm"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="min-h-12 rounded-2xl border border-ink/10" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="min-h-12 rounded-2xl bg-emerald font-semibold text-bg"
            onClick={() => {
              if (!/^[A-Za-z0-9]{16,64}$/.test(studio.spotifyClientId)) {
                onNeedClientId();
                return;
              }
              void beginSpotifyLogin(studio.spotifyClientId);
            }}
          >
            Connect
          </button>
        </div>
      </div>
    </div>
  );
}
