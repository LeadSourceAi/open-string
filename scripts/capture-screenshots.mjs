import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const base = process.env.BASE_URL || "http://127.0.0.1:4173";
const outDir = path.resolve("docs/app-store-screenshots");
const artifactDir = "/opt/cursor/artifacts/app-store-screenshots";

const sizes = [
  { name: "6.9", width: 440, height: 956, scale: 3 },
  { name: "6.5", width: 428, height: 926, scale: 3 },
];

const tabs = [
  { id: "wheel", label: "Wheel" },
  { id: "tunings", label: "Tunings" },
  { id: "tuner", label: "Tuner" },
];

await mkdir(outDir, { recursive: true });
await mkdir(artifactDir, { recursive: true });

const browser = await chromium.launch();
for (const size of sizes) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.scale,
    isMobile: true,
    hasTouch: true,
    colorScheme: "light",
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem(
      "open-string:v1",
      JSON.stringify({
        tab: "wheel",
        theme: "light",
        walkthroughSeen: true,
        hideInstallTip: true,
        songPc: 7,
        mode: "major",
        shapeId: "G",
      }),
    );
  });
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.getByRole("radio", { name: "Light" }).count();
  for (const tab of tabs) {
    await page.getByRole("button", { name: tab.label, exact: true }).click();
    await page.waitForTimeout(400);
    const file = `${size.name}-${tab.id}.png`;
    const dest = path.join(outDir, file);
    await page.screenshot({ path: dest, fullPage: false });
    await page.screenshot({ path: path.join(artifactDir, file), fullPage: false });
    console.log(file);
  }
  await context.close();
}
await browser.close();
