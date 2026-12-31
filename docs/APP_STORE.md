# Open String on the App Store

This page is for Tyler. It has the listing text, the guitar-sample credit, and the Mac steps. You do not need to change the website for these steps. The live site stays at https://open-string-lake.vercel.app.

The iPhone app itself can only be built on a Mac with Xcode. This Linux machine can prepare the project, but it cannot Archive or upload to Apple.

## Listing text

**Name:** Open String

**Subtitle** (30 characters max): Capo, tunings, and tuner

**Promotional text:** Spin to a key, see the capo and shapes, try another tuning, and tune with a meter you can read from a music stand.

**Description:**

Open String is a simple guitar helper for iPhone.

Wheel: pick major or minor, spin to the key, and see where the capo goes and which shapes to play. Tap a chord to see the diagram and hear a real guitar recording.

Tunings: pick a key, then one tuning at a time. Standard, Drop D, open tunings, and your own six notes.

Tuner: a large note name, clear flat and sharp, and a green flash when the string is in tune. Guided mode follows each string. Chromatic mode names any note.

Ask: type a capo, chord, key, or tuning question. Answers stay on the phone. No account, no ads, no tracking.

Hear it uses recorded acoustic guitar notes, not computer-made tones.

**Keywords** (100 characters max): guitar,tuner,capo,chords,tuning,acoustic,drop d,open g,dadgad,practice

**Category:** Music

**Support URL:** https://open-string-lake.vercel.app/support

**Privacy URL:** https://open-string-lake.vercel.app/privacy

**Copyright:** leave your name or company as you prefer.

## Age rating answers

Answer No / None for everything Apple asks about, including:

- Cartoon or fantasy violence: None
- Realistic violence: None
- Sexual content or nudity: None
- Profanity or crude humor: None
- Horror or fear themes: None
- Medical or treatment information: None
- Alcohol, tobacco, or drugs: None
- Simulated gambling: None
- Contests: None
- Unrestricted web access: No
- Guns or other weapons: None

The rating should come out as 4+.

## Privacy answers (App Privacy)

Choose **Data Not Collected**.

- Do you or your third-party partners collect data from this app? **No**
- Tracking: **No**
- The microphone is used only on the phone for the tuner. Audio is not stored and is not sent anywhere.

## Guitar sample credit (keep this)

Hear it plays MusyngKite `acoustic_guitar_steel` notes from the gleitz/midi-js-soundfonts library, licensed under CC BY-SA 3.0.

- Library: https://github.com/gleitz/midi-js-soundfonts
- Files: https://gleitz.github.io/midi-js-soundfonts/MusyngKite/acoustic_guitar_steel-mp3/
- License: https://creativecommons.org/licenses/by-sa/3.0/

These are recorded notes, not synthesized in this app.

## Bundle id

The default bundle id is `com.leadsourceai.openstring`.

To change it later:

1. Open `capacitor.config.ts` and change `appId`.
2. In Xcode, select the App target → Signing & Capabilities → Bundle Identifier, and use the same value.

## Screenshots

Ready-made screenshots are in `docs/app-store-screenshots/`:

- 6.9-inch iPhone: 1320 × 2868
- 6.5-inch iPhone: 1284 × 2778

Use the Wheel, Tunings, and Tuner shots for each size.

## What you do on a Mac

1. Install Xcode from the Mac App Store. Open it once and accept the license.
2. Install Node.js LTS from https://nodejs.org if `node -v` does not work in Terminal.
3. Copy or clone this project onto the Mac.
4. Open Terminal, go into the project folder, and run:

```bash
npm ci
npm run build
npx cap sync ios
```

5. Open the iPhone project:

```bash
npx cap open ios
```

   If that command cannot open Xcode, open `ios/App/App.xcodeproj` yourself.

6. In Xcode, click the App project on the left, then the App target.
7. Open **Signing & Capabilities**. Choose your Team (your Apple Developer account).
8. If you want a different bundle id, change it here and in `capacitor.config.ts`.
9. Plug in an iPhone, or pick a simulator, and press Run once to confirm the app opens, the tuner asks for the microphone, and Hear it plays.
10. At the top of Xcode, set the device menu to **Any iOS Device (arm64)**.
11. Choose **Product → Archive**.
12. When the Organizer window opens, select the archive and click **Distribute App**.
13. Choose **App Store Connect** → **Upload**.
14. In https://appstoreconnect.apple.com, open the app, wait for the build to finish processing, then add it to TestFlight.
15. Install TestFlight on your iPhone and try the app.
16. When you are happy, fill in the listing text from this page, add the screenshots, answer the age rating and privacy questions, and submit for review.

If Archive is greyed out, the Team is usually not set yet. If upload fails, check that the bundle id is unique in your Apple account.

## After you change the website or the app screens

Run `npm run build` and `npx cap sync ios` again before you Archive, so the iPhone app has the latest screens.
