import type { Metadata } from "next";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = {
  title: "Privacy · Open String",
  description: "Open String does not collect personal data. The tuner microphone stays on this device.",
};

export default function PrivacyPage() {
  return (
    <SitePage title="Privacy">
      <p>Open String does not collect personal data. There are no accounts, no ads, and no tracking.</p>
      <p>
        The tuner uses the microphone only on this device, and only while the tuner is running, so it can hear your
        guitar. Nothing is recorded or sent anywhere.
      </p>
      <p>Your settings, custom tunings, and Ask history stay on this device. They are not uploaded.</p>
      <p>
        Questions: use the <a href="/support/" className="font-semibold text-amber">Support</a> page.
      </p>
    </SitePage>
  );
}
