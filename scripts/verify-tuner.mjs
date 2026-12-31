import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, webkit } from "playwright";

const base = process.env.BASE_URL || "http://127.0.0.1:4173";
const artifactDir = "/opt/cursor/artifacts";
const failures = [];

const STANDARD = [
  { name: "E", hz: 82.4069 },
  { name: "A", hz: 110 },
  { name: "D", hz: 146.8324 },
  { name: "G", hz: 195.9977 },
  { name: "B", hz: 246.9417 },
  { name: "E", hz: 329.6276 },
];

function note(ok, message) {
  if (!ok) failures.push(message);
  console.log(`${ok ? "ok" : "FAIL"} ${message}`);
}

function midiHz(midi, cents = 0) {
  return 440 * 2 ** ((midi - 69) / 12) * 2 ** (cents / 1200);
}

async function installFakeMic(page) {
  await page.addInitScript(() => {
    window.__tunerHz = 0;
    window.__setTunerTone = async (frequency) => {
      window.__tunerHz = frequency;
    };

    const dummyNode = {
      connect() {
        return dummyNode;
      },
      disconnect() {},
    };

    navigator.mediaDevices.getUserMedia = async () => new MediaStream();
    AudioContext.prototype.createMediaStreamSource = function () {
      return dummyNode;
    };

    const original = AnalyserNode.prototype.getFloatTimeDomainData;
    AnalyserNode.prototype.getFloatTimeDomainData = function (buffer) {
      const frequency = window.__tunerHz || 0;
      if (!(frequency > 0)) {
        buffer.fill(0);
        return;
      }
      const sampleRate = this.context.sampleRate;
      const start = this.context.currentTime;
      for (let i = 0; i < buffer.length; i += 1) {
        const t = start + i / sampleRate;
        let sample = 0;
        for (let harmonic = 1; harmonic <= 6; harmonic += 1) {
          sample += Math.sin(2 * Math.PI * frequency * harmonic * t) / harmonic;
        }
        buffer[i] = sample * 0.25;
      }
    };
    void original;
  });
}

async function openTuner(browserType, theme) {
  const browser = await browserType.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    permissions: ["microphone"],
    colorScheme: theme,
  });
  const page = await context.newPage();
  await installFakeMic(page);
  await page.addInitScript((nextTheme) => {
    localStorage.setItem(
      "open-string:v1",
      JSON.stringify({
        tab: "tuner",
        theme: nextTheme,
        walkthroughSeen: true,
        hideInstallTip: true,
        tuningId: "standard",
        lockedString: null,
      }),
    );
  }, theme);
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Tuner", exact: true }).click();
  return { browser, page };
}

async function waitForNote(page, name, timeout = 4000) {
  await page.waitForFunction(
    (expected) => document.querySelector("[data-tuner-note]")?.getAttribute("data-tuner-note") === expected,
    name,
    { timeout },
  );
}

async function runBrowser(browserType, browserName) {
  for (const theme of ["light", "dark"]) {
    const { browser, page } = await openTuner(browserType, theme);
    const prefix = `${browserName} ${theme}`;

    await mkdir(artifactDir, { recursive: true });
    await page.screenshot({
      path: path.join(artifactDir, `tuner-idle-${browserName}-${theme}.png`),
      fullPage: false,
    });

    const idleText = await page.locator("[data-tuner-root]").innerText();
    note(!/\b[A-G][#b]?\d\b/.test(idleText), `${prefix}: idle tuner has no octave numbers`);
    note(await page.getByRole("button", { name: "Start tuner" }).isVisible(), `${prefix}: start prompt`);

    await page.getByRole("button", { name: "Start tuner" }).click();
    await page.getByRole("button", { name: "Stop tuner" }).waitFor({ timeout: 4000 });

    await page.evaluate(() => window.__setTunerTone(0));
    await page.waitForTimeout(400);
    note((await page.locator("[data-tuner-cue]").getAttribute("data-tuner-cue")) === "play", `${prefix}: quiet shows Play a string`);

    const flatHz = midiHz(40, -18);
    await page.evaluate((hz) => window.__setTunerTone(hz), flatHz);
    await waitForNote(page, "E");
    await page.waitForFunction(
      () => Number(document.querySelector("[data-needle-cents]")?.getAttribute("data-needle-cents")) < -6,
      null,
      { timeout: 2500 },
    );
    const flatCue = await page.locator("[data-tuner-cue]").getAttribute("data-tuner-cue");
    const flatNeedle = Number(await page.locator("[data-needle-cents]").getAttribute("data-needle-cents"));
    note(flatCue === "up", `${prefix}: flat low E says Tune up (${flatCue})`);
    note(flatNeedle < -6, `${prefix}: needle moves flat (${flatNeedle})`);
    if (theme === "light" || theme === "dark") {
      await page.screenshot({
        path: path.join(artifactDir, `tuner-flat-${browserName}-${theme}.png`),
        fullPage: false,
      });
    }

    const sharpHz = midiHz(45, 16);
    await page.evaluate((hz) => window.__setTunerTone(hz), sharpHz);
    await waitForNote(page, "A");
    await page.waitForFunction(
      () => Number(document.querySelector("[data-needle-cents]")?.getAttribute("data-needle-cents")) > 6,
      null,
      { timeout: 2500 },
    );
    const sharpCue = await page.locator("[data-tuner-cue]").getAttribute("data-tuner-cue");
    const sharpNeedle = Number(await page.locator("[data-needle-cents]").getAttribute("data-needle-cents"));
    note(sharpCue === "down", `${prefix}: sharp A says Tune down (${sharpCue})`);
    note(sharpNeedle > 6, `${prefix}: needle moves sharp (${sharpNeedle})`);

    for (const [index, string] of STANDARD.entries()) {
      await page.evaluate((hz) => window.__setTunerTone(hz), string.hz);
      await waitForNote(page, string.name);
      await page.waitForTimeout(800);
      const detected = await page.locator("[data-tuner-note]").getAttribute("data-tuner-note");
      const cue = await page.locator("[data-tuner-cue]").getAttribute("data-tuner-cue");
      note(detected === string.name, `${prefix}: string ${index + 1} reads ${string.name} (got ${detected})`);
      note(cue === "in-tune" || cue === "all-tuned", `${prefix}: string ${index + 1} in tune (${cue})`);
      const settled = await page.locator(`[data-string-index="${index}"]`).getAttribute("data-string-settled");
      note(settled === "yes", `${prefix}: string ${index + 1} check mark`);
      if (index === 0) {
        await page.screenshot({
          path: path.join(artifactDir, `tuner-intune-${browserName}-${theme}.png`),
          fullPage: false,
        });
      }
    }

    await page.waitForTimeout(200);
    const all = await page.locator("[data-tuner-root]").getAttribute("data-all-tuned");
    note(all === "yes", `${prefix}: All tuned state`);
    note(await page.locator("[data-all-tuned-banner]").isVisible(), `${prefix}: All tuned banner`);
    await page.screenshot({
      path: path.join(artifactDir, `tuner-all-${browserName}-${theme}.png`),
      fullPage: false,
    });

    const body = await page.locator("body").innerText();
    note(!/\b[A-G][#b]?\d\b/.test(body), `${prefix}: no octave numbers on screen`);

    await browser.close();
  }
}

await runBrowser(chromium, "chromium");
await runBrowser(webkit, "webkit");

if (failures.length) {
  console.error(`\n${failures.length} failures`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log("\nall tuner checks passed");
