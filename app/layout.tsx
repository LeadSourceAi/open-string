import type { Metadata, Viewport } from "next";
import { Fraunces } from "next/font/google";
import Script from "next/script";
import { CONTENT_SECURITY_POLICY_META } from "@/lib/security-headers";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

const themeBoot = `
try {
  var theme = "system";
  var raw = localStorage.getItem("open-string:v1");
  if (raw) {
    var data = JSON.parse(raw);
    if (data && (data.theme === "light" || data.theme === "dark" || data.theme === "system")) theme = data.theme;
  }
  var dark = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  var root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  root.style.colorScheme = dark ? "dark" : "light";
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#12100e" : "#f6f1ea");
} catch (e) {}
`;

export const metadata: Metadata = {
  title: "Open String",
  description:
    "Open String is a tactile guitar studio for capo and chord shapes, alternative tunings, and a precise tuner.",
  applicationName: "Open String",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Open String",
  },
  formatDetection: { telephone: false },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#12100e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fraunces.variable} h-full antialiased`} data-theme="dark" suppressHydrationWarning>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY_META} />
      </head>
      <body className="min-h-dvh">
        <Script id="open-string-theme" strategy="beforeInteractive">
          {themeBoot}
        </Script>
        {children}
      </body>
    </html>
  );
}
