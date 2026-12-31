/** Redirect URIs must be this app's own origin plus `/`. */
export function isAllowedRedirectUri(value: string, requestOrigin: string): boolean {
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    if (url.search || url.hash) return false;
    if (url.pathname !== "/" && url.pathname !== "") return false;
    const origin = new URL(requestOrigin).origin;
    if (url.origin === origin) return true;
    const local =
      (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
      (url.protocol === "http:" || url.protocol === "https:");
    const requestLocal =
      origin.startsWith("http://localhost") ||
      origin.startsWith("http://127.0.0.1") ||
      origin.startsWith("https://localhost") ||
      origin.startsWith("https://127.0.0.1");
    return local && requestLocal && url.origin === origin;
  } catch {
    return false;
  }
}

export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const candidate = forwardedHost && host && forwardedHost === host ? forwardedHost : host;
  if (candidate && /^[A-Za-z0-9.-]+(?::\d+)?$/.test(candidate)) {
    const proto =
      forwardedProto === "http" || forwardedProto === "https" ? forwardedProto : url.protocol.replace(":", "");
    return `${proto}://${candidate}`;
  }
  return url.origin;
}
