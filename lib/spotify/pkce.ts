/** Constant-time-enough equality for PKCE state strings of the same length. */
export function statesMatch(expected: string | null, actual: string | null): boolean {
  if (!expected || !actual) return false;
  if (expected.length !== actual.length) return false;
  if (expected.length < 16 || expected.length > 128) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  }
  return mismatch === 0;
}

export function isPkceVerifier(value: string): boolean {
  return value.length >= 43 && value.length <= 128 && /^[A-Za-z0-9\-._~]+$/.test(value);
}
