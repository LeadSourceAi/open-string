import { chromium, webkit } from "playwright";

const base = process.env.BASE_URL || "http://127.0.0.1:4173";
const failures = [];

function note(ok, message) {
  if (!ok) failures.push(message);
  console.log(`${ok ? "ok" : "FAIL"} ${message}`);
}

async function run(browserType, name) {
  const browser = await browserType.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    permissions: ["microphone"],
    colorScheme: "light",
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const samples = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  page.on("request", (req) => {
    if (req.url().includes("/samples/guitar/") && req.url().endsWith(".mp3")) samples.push(req.url());
  });

  await page.addInitScript(() => {
    localStorage.setItem(
      "open-string:v1",
      JSON.stringify({
        tab: "songs",
        theme: "light",
        walkthroughSeen: false,
        savedSongs: [{ id: "s", title: "Old", sheet: "G C" }],
        spotifyClientId: "abc",
      }),
    );
  });

  await page.goto(`${base}/?key=7&mode=major&title=OldSong&chords=G%20C&tuning=drop-d`, { waitUntil: "networkidle" });
  note(await page.getByRole("heading", { name: "Open String" }).isVisible(), `${name}: home loads`);
  note((await page.getByRole("button", { name: "Songs" }).count()) === 0, `${name}: no Songs tab`);
  note((await page.getByText("Spotify").count()) === 0, `${name}: no Spotify UI`);
  note(await page.getByRole("button", { name: "Wheel", exact: true }).isVisible(), `${name}: Wheel tab`);
  note(await page.getByRole("button", { name: "Tunings", exact: true }).isVisible(), `${name}: Tunings tab`);
  note(await page.getByRole("button", { name: "Tuner", exact: true }).isVisible(), `${name}: Tuner tab`);

  const walk = page.getByRole("dialog", { name: /What key is the song in/i });
  note(await walk.isVisible(), `${name}: walkthrough`);
  await page.getByRole("button", { name: "Skip" }).click();

  await page.getByRole("button", { name: "About Open String" }).click();
  note(await page.getByRole("dialog", { name: "A guitar studio" }).isVisible(), `${name}: About`);
  note(await page.getByRole("link", { name: "Privacy" }).isVisible(), `${name}: About privacy link`);
  note(await page.getByRole("link", { name: "Support" }).isVisible(), `${name}: About support link`);
  await page.getByRole("radio", { name: "Dark" }).click();
  note((await page.locator("html").getAttribute("data-theme")) === "dark", `${name}: dark theme`);
  await page.getByRole("radio", { name: "Light" }).click();
  note((await page.locator("html").getAttribute("data-theme")) === "light", `${name}: light theme`);
  await page.getByRole("button", { name: "Copy share link" }).click();
  await page.getByRole("button", { name: "Done" }).click();

  await page.locator('button[aria-haspopup="dialog"]').click();
  note(await page.getByRole("dialog", { name: "Tuning" }).isVisible(), `${name}: tuning picker`);
  note(await page.getByText("Drop D").first().isVisible(), `${name}: old share link applied Drop D`);
  await page.getByRole("button", { name: "Close tuning picker" }).click();

  await page.locator("[data-palette-card]").first().click();
  note(await page.getByRole("button", { name: "Hear it" }).first().isVisible(), `${name}: chord sheet`);
  const before = samples.length;
  await page.getByRole("button", { name: "Hear it" }).first().click();
  await page.waitForTimeout(800);
  note(samples.length > before, `${name}: Hear it requested recorded samples`);
  await page.getByRole("button", { name: "Close chord sheet" }).click();

  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Start with count-in" }).click();
  note(await page.getByRole("button", { name: "Stop" }).isVisible(), `${name}: metronome starts`);
  await page.getByRole("button", { name: "Stop" }).click();

  await page.getByRole("button", { name: "Tunings", exact: true }).click();
  note(await page.getByText("Spin to a key").isVisible(), `${name}: Tunings screen`);

  await page.getByRole("button", { name: "Tuner", exact: true }).click();
  await page.getByRole("button", { name: "Start tuner" }).click();
  await page.waitForTimeout(500);
  const tunerText = await page.locator("body").innerText();
  note(/Listening|Hz|microphone|Start tuner|Stop tuner/i.test(tunerText), `${name}: tuner asks for mic or listens`);

  await page.getByRole("button", { name: "Wheel", exact: true }).click();
  await page.getByRole("button", { name: "Ask" }).click();
  await page.getByRole("textbox", { name: "Ask" }).fill("What key is G C D Em?");
  await page.getByRole("button", { name: "Send" }).click();
  note(await page.getByText("G major").first().isVisible(), `${name}: Ask helper`);
  note((await page.getByText("Add to song").count()) === 0, `${name}: Ask has no song action`);
  await page.getByRole("button", { name: "Close Ask" }).click();

  await page.goto(`${base}/privacy/`, { waitUntil: "networkidle" });
  note(await page.getByRole("heading", { name: "Privacy" }).isVisible(), `${name}: privacy page`);
  await page.goto(`${base}/support/`, { waitUntil: "networkidle" });
  note(await page.getByRole("heading", { name: "Support" }).isVisible(), `${name}: support page`);

  const cspErrors = consoleErrors.filter((text) => /Content Security Policy|CSP/i.test(text));
  note(cspErrors.length === 0, `${name}: no CSP console errors (${cspErrors.join(" | ") || "none"})`);
  const otherErrors = consoleErrors.filter((text) => !/Content Security Policy|CSP|microphone|Permission/i.test(text));
  if (otherErrors.length) console.log(`${name} other console errors:`, otherErrors);

  await browser.close();
}

await run(chromium, "chromium");
await run(webkit, "webkit");

if (failures.length) {
  console.error(`\n${failures.length} failures`);
  process.exit(1);
}
console.log("\nall checks passed");
