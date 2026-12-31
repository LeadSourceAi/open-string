import type { Metadata } from "next";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = {
  title: "Support · Open String",
  description: "How to use Open String: Wheel, Tunings, Tuner, and Ask.",
};

export default function SupportPage() {
  return (
    <SitePage title="Support">
      <p>
        Open String helps you play guitar. Spin the wheel to a key, see where the capo goes, try other tunings, and
        tune with a large, readable meter.
      </p>
      <h2 className="pt-2 text-sm font-semibold text-ink">Wheel</h2>
      <p>
        Pick major or minor, then spin to the key. The app shows the capo fret and the shapes to play. Tap a chord to
        see the diagram and hear a real guitar recording. More options holds play style, sevenths, and practice.
      </p>
      <h2 className="pt-2 text-sm font-semibold text-ink">Tunings</h2>
      <p>
        Spin to a key, then pick one tuning. Its capo and chords stay on the screen. You can save a custom tuning of
        any six notes.
      </p>
      <h2 className="pt-2 text-sm font-semibold text-ink">Tuner</h2>
      <p>
        Tap Start tuner and allow the microphone. Guided mode follows each string. Chromatic mode names any note. The
        screen flashes green when the string is in tune.
      </p>
      <h2 className="pt-2 text-sm font-semibold text-ink">Ask</h2>
      <p>
        After the short tour, tap Ask. Type a capo, a chord, a key, or a tuning. Answers stay on this phone. There is
        no AI service.
      </p>
      <h2 className="pt-2 text-sm font-semibold text-ink">Contact</h2>
      <p>Email: [add your support email]</p>
    </SitePage>
  );
}
