import type { Metadata } from "next";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy · Open String",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-xl px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] text-ink">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-amber">
        ← Back to Open String
      </Link>
      <h1 className="font-display mt-2 text-4xl leading-none">Privacy</h1>
      <p className="mt-2 text-xs text-muted">Last updated December 29, 2026</p>

      <div className="mt-6 space-y-5 text-[15px] leading-6">
        <p>Open String has no accounts, no ads and no tracking. It doesn’t collect your personal information.</p>
        <section>
          <h2 className="text-sm font-semibold">Microphone</h2>
          <p className="mt-1 text-muted">
            The tuner listens to your guitar while it’s running. The sound is read on your phone to find the pitch. It is never
            recorded, saved or sent anywhere.
          </p>
        </section>
        <section>
          <h2 className="text-sm font-semibold">What stays on your phone</h2>
          <p className="mt-1 text-muted">
            Your settings, custom tunings, saved songs and Ask history are stored only on this device. Deleting the app removes
            them.
          </p>
        </section>
        <section>
          <h2 className="text-sm font-semibold">Song links</h2>
          <p className="mt-1 text-muted">
            If you paste a Spotify song link, the link is sent to Spotify’s public lookup to read the song title and artist.
            Nothing else about you is sent. Searching Ultimate Guitar opens their website, which has its own privacy policy.
          </p>
        </section>
        <section>
          <h2 className="text-sm font-semibold">Share links</h2>
          <p className="mt-1 text-muted">
            A share link holds only the song key, capo, tuning and chords you chose. It is created only when you tap Share.
          </p>
        </section>
        <section>
          <h2 className="text-sm font-semibold">Children</h2>
          <p className="mt-1 text-muted">Open String doesn’t knowingly collect information from anyone, including children.</p>
        </section>
        {SUPPORT_EMAIL ? (
          <section>
            <h2 className="text-sm font-semibold">Questions</h2>
            <p className="mt-1 text-muted">
              Email <a className="text-amber" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
            </p>
          </section>
        ) : null}
      </div>
    </main>
  );
}
