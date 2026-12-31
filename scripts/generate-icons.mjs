import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const mark = `
  <defs>
    <radialGradient id="well" cx="50%" cy="46%" r="58%">
      <stop offset="0%" stop-color="#3a2c22"/>
      <stop offset="70%" stop-color="#1a1512"/>
      <stop offset="100%" stop-color="#100e0c"/>
    </radialGradient>
    <linearGradient id="string" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f4efe8" stop-opacity="0.25"/>
      <stop offset="45%" stop-color="#f7f3ec"/>
      <stop offset="100%" stop-color="#f4efe8" stop-opacity="0.2"/>
    </linearGradient>
  </defs>
  <circle cx="256" cy="270" r="156" fill="url(#well)" stroke="#c9844a" stroke-width="12"/>
  <circle cx="256" cy="270" r="132" fill="none" stroke="#e7a15c" stroke-opacity="0.35" stroke-width="2"/>
  <g fill="none" stroke="url(#string)" stroke-linecap="round">
    <path d="M168 78 C188 210 188 330 176 470" stroke-width="2.2" opacity="0.45"/>
    <path d="M210 68 C222 200 226 330 214 476" stroke-width="2.6" opacity="0.7"/>
    <path d="M256 58 L256 482" stroke-width="3.6"/>
    <path d="M302 68 C290 200 286 330 298 476" stroke-width="2.6" opacity="0.7"/>
    <path d="M344 78 C324 210 324 330 336 470" stroke-width="2.2" opacity="0.45"/>
  </g>
  <rect x="176" y="132" width="160" height="16" rx="8" fill="#e7a15c"/>
  <circle cx="256" cy="268" r="18" fill="#3dbe86"/>
  <circle cx="256" cy="268" r="7" fill="#f4efe8"/>
`;

function svg(inner, size = 512) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#12100e"/>
      ${inner}
    </svg>`,
  );
}

const maskable = `
  <g transform="translate(64 64) scale(0.75)">
    ${mark}
  </g>
`;

const splash = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
    <rect width="2732" height="2732" fill="#12100e"/>
    <g transform="translate(854 854) scale(2)">
      ${mark}
    </g>
  </svg>`,
);

await mkdir("public/icons", { recursive: true });
await mkdir("resources", { recursive: true });
await sharp(svg(mark)).resize(192, 192).png().toFile("public/icons/icon-192.png");
await sharp(svg(mark)).resize(512, 512).png().toFile("public/icons/icon-512.png");
await sharp(svg(maskable)).resize(512, 512).png().toFile("public/icons/icon-maskable-512.png");
await sharp(svg(mark)).resize(180, 180).png().toFile("public/apple-touch-icon.png");
await sharp(svg(mark)).resize(180, 180).png().toFile("app/apple-icon.png");
await sharp(svg(mark)).resize(32, 32).png().toFile("app/icon.png");
await sharp(svg(mark)).resize(1024, 1024).png({ compressionLevel: 9 }).toFile("resources/icon.png");
await sharp(splash).png({ compressionLevel: 9 }).toFile("resources/splash.png");
console.log("icons ready");
