import { FETCH_TIMEOUT_MS, MAX_UPSTREAM_BYTES } from "./limits";

export type LockedFetchResult = {
  ok: boolean;
  status: number;
  url: string;
  text: string;
};

export async function readLimited(response: Response, maxBytes = MAX_UPSTREAM_BYTES): Promise<string> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error("response too large");
  }
  if (!response.body) {
    const text = await response.text();
    if (text.length > maxBytes) throw new Error("response too large");
    return text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > maxBytes) {
      await reader.cancel();
      throw new Error("response too large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function hostAllowed(url: URL, allowHosts: readonly string[]): boolean {
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== "443") return false;
  return allowHosts.includes(url.hostname);
}

/** Fetch HTTPS on an allow-listed host. Redirects may only stay on those hosts. */
export async function fetchLocked(
  startUrl: string,
  options: {
    allowHosts: readonly string[];
    timeoutMs?: number;
    maxBytes?: number;
    headers?: HeadersInit;
    method?: string;
    body?: BodyInit;
    followRedirects?: boolean;
  },
): Promise<LockedFetchResult> {
  const timeoutMs = options.timeoutMs ?? FETCH_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? MAX_UPSTREAM_BYTES;
  const follow = options.followRedirects !== false;
  let current = startUrl;

  for (let hop = 0; hop < 4; hop += 1) {
    const parsed = new URL(current);
    if (!hostAllowed(parsed, options.allowHosts)) {
      throw new Error("blocked host");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(current, {
        method: options.method ?? "GET",
        headers: options.headers,
        body: options.body,
        redirect: "manual",
        signal: controller.signal,
      });
      if (response.status >= 300 && response.status < 400) {
        if (!follow) throw new Error("blocked redirect");
        const location = response.headers.get("location");
        if (!location) throw new Error("blocked redirect");
        current = new URL(location, current).toString();
        continue;
      }
      const text = await readLimited(response, maxBytes);
      return { ok: response.ok, status: response.status, url: current, text };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("too many redirects");
}

export function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}
