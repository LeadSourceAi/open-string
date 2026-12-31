export type SpotifyTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

const TOKENISH = /^[A-Za-z0-9\-._~+/]+=*$/;

export function parseSpotifyTokens(raw: string | null): SpotifyTokens | null {
  if (!raw || raw.length > 4096) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const value = parsed as Record<string, unknown>;
    const accessToken = typeof value.accessToken === "string" ? value.accessToken : "";
    const refreshToken = typeof value.refreshToken === "string" ? value.refreshToken : "";
    const expiresAt = typeof value.expiresAt === "number" ? value.expiresAt : Number(value.expiresAt);
    if (!TOKENISH.test(accessToken) || accessToken.length < 16 || accessToken.length > 2048) return null;
    if (!TOKENISH.test(refreshToken) || refreshToken.length < 16 || refreshToken.length > 2048) return null;
    if (!Number.isFinite(expiresAt) || expiresAt <= 0) return null;
    return { accessToken, refreshToken, expiresAt };
  } catch {
    return null;
  }
}

export function isSpotifyClientId(value: string): boolean {
  return /^[A-Za-z0-9]{16,64}$/.test(value);
}
