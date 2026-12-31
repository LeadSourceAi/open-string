import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
const SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value:
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=()" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const root = path.resolve("out");
const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};

async function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0] || "/");
  const candidates = [];
  if (clean.endsWith("/")) candidates.push(path.join(root, clean, "index.html"));
  else {
    candidates.push(path.join(root, clean));
    candidates.push(path.join(root, `${clean}.html`));
    candidates.push(path.join(root, clean, "index.html"));
  }
  for (const file of candidates) {
    if (!file.startsWith(root)) continue;
    try {
      const info = await stat(file);
      if (info.isFile()) return file;
    } catch {
      /* try next candidate */
    }
  }
  return path.join(root, "404.html");
}

createServer(async (req, res) => {
  try {
    const file = await resolveFile(req.url || "/");
    const body = await readFile(file);
    const ext = path.extname(file);
    res.writeHead(file.endsWith("404.html") && !(req.url || "").includes("404") ? 404 : 200, {
      "Content-Type": types[ext] || "application/octet-stream",
      ...Object.fromEntries(SECURITY_HEADERS.map((header) => [header.key, header.value])),
    });
    res.end(body);
  } catch {
    res.writeHead(500);
    res.end("error");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`static ${port}`);
});
