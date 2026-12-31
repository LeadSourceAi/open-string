/** Shared size caps so pasted text, share links, and saved data cannot grow without bound. */

export const MAX_SHARE_QUERY = 1800;
export const MAX_SHARE_TITLE = 80;
export const MAX_SHARE_CHORDS = 180;
export const MAX_SHARE_ID = 64;
export const MAX_SONG_TITLE = 120;
export const MAX_SONG_ARTIST = 120;
export const MAX_SONG_SHEET = 20_000;
export const MAX_SAVED_SONGS = 40;
export const MAX_CUSTOM_TUNINGS = 12;
export const MAX_TUNING_NAME = 40;
export const MAX_HELPER_MESSAGES = 40;
export const MAX_HELPER_TEXT = 2000;
export const MAX_SPOTIFY_URL = 300;
export const MAX_TOKEN_BODY = 4096;
export const MAX_UPSTREAM_BYTES = 200_000;
export const FETCH_TIMEOUT_MS = 8000;
