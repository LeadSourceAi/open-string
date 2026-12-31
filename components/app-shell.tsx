"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AboutSheet } from "@/components/about-sheet";
import { HelperChat } from "@/components/helper-chat";
import { useStudio } from "@/components/studio-context";
import { TunerTab } from "@/components/tuner-tab";
import { TuningPicker } from "@/components/tuning-picker";
import { TuningsTab } from "@/components/tunings-tab";
import { Walkthrough } from "@/components/walkthrough";
import { WheelTab } from "@/components/wheel-tab";
import { getSampleStatus, subscribeSampleStatus } from "@/lib/audio/engine";
import { resolveTuning } from "@/lib/music/tunings";
import {
  applyNativeChrome,
  forgetRemovedSongData,
  hideNativeSplash,
  isNativeApp,
  tapHaptic,
} from "@/lib/native";
import { readShare } from "@/lib/share";
import { createId } from "@/lib/id";
import type { Studio, TabId } from "@/lib/studio";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "wheel", label: "Wheel" },
  { id: "tunings", label: "Tunings" },
  { id: "tuner", label: "Tuner" },
];

export function AppShell() {
  const { studio, update } = useStudio();
  const tuning = resolveTuning(studio.tuningId, studio.customTunings);
  const native = useSyncExternalStore(subscribeNothing, isNativeApp, () => false);
  const showTip =
    useSyncExternalStore(subscribeNothing, iosSafariNeedsTip, () => false) && !studio.hideInstallTip && !native;
  const sampleStatus = useSyncExternalStore(subscribeSampleStatus, getSampleStatus, () => "idle" as const);
  const [about, setAbout] = useState(false);
  const [ask, setAsk] = useState(false);
  const [tuningOpen, setTuningOpen] = useState(false);
  const ready = useSyncExternalStore(subscribeNothing, clientReady, serverNotReady);

  useEffect(() => {
    forgetRemovedSongData();
    void hideNativeSplash();
    if (!isNativeApp() && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (isNativeApp() && "serviceWorker" in navigator) {
      void navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => void reg.unregister());
      });
    }
    const shared = readShare(window.location.search);
    if (!shared) return;
    const patch: Partial<Studio> = {};
    if (shared.songPc != null) patch.songPc = shared.songPc;
    if (shared.mode) patch.mode = shared.mode;
    if (shared.shapeId === "G" || shared.shapeId === "C" || shared.shapeId === "D" || shared.shapeId === "E" || shared.shapeId === "A" || shared.shapeId === "B" || shared.shapeId === "auto") {
      patch.shapeId = shared.shapeId;
    }
    if (shared.tuningId && !shared.notes) patch.tuningId = shared.tuningId;
    if (shared.notes) {
      const id = createId();
      patch.customTunings = [
        { id, name: "Shared tuning", midi: shared.notes },
        ...studio.customTunings,
      ].slice(0, 12);
      patch.tuningId = `custom:${id}`;
    }
    if (Object.keys(patch).length > 0) update(patch);
    // Apply a shared link once, after the saved studio has loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const apply = () => {
      const dark =
        studio.theme === "dark" ||
        (studio.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#12100e" : "#f6f1ea");
      void applyNativeChrome(dark);
    };
    apply();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [studio.theme]);

  return (
    <div className="mx-auto min-h-dvh w-full max-w-3xl md:grid md:max-w-6xl md:grid-cols-[7rem_minmax(0,1fr)]">
      <nav
        className="nav-bar pb-safe fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-xl md:static md:flex md:h-dvh md:flex-col md:justify-between md:border-t-0 md:border-r md:bg-transparent md:px-3 md:py-6"
        aria-label="Open String"
      >
        <div className="mx-auto grid max-w-lg grid-cols-3 md:mx-0 md:flex md:max-w-none md:flex-1 md:flex-col md:justify-center md:gap-1">
          {TABS.map((tab) => {
            const selected = studio.tab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  void tapHaptic();
                  update({ tab: tab.id });
                }}
                aria-current={selected ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${
                  selected ? "text-amber" : "text-muted"
                }`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${selected ? "bg-amber/15" : ""}`}>
                  <TabIcon id={tab.id} />
                </span>
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <div data-scroll-root className="pb-nav md:h-dvh md:overflow-y-auto">
        <header className="pt-safe relative z-20 flex items-center justify-between gap-2 px-4 pb-2">
          <h1 className="font-display min-w-0 text-[1.75rem] leading-none tracking-tight">Open String</h1>
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => setAbout(true)}
              aria-label="About Open String"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted"
            >
              <InfoIcon />
            </button>
            {ready && studio.walkthroughSeen ? (
              <button type="button" onClick={() => setAsk(true)} className="min-h-11 rounded-full px-2 text-sm font-semibold text-amber">
                Ask
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setTuningOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={tuningOpen}
              className="glass relative z-20 ml-1 min-h-11 max-w-[8.5rem] truncate rounded-full px-3 text-xs font-semibold touch-manipulation"
            >
              {tuning.name}
            </button>
          </div>
        </header>

        {sampleStatus === "loading" ? (
          <p className="pulse-soft mx-4 mb-3 rounded-full bg-amber/15 px-4 py-2 text-center text-xs font-semibold text-amber">
            Loading the guitar…
          </p>
        ) : null}

        {showTip ? (
          <div className="glass mx-4 mb-3 rounded-2xl px-4 py-3 text-sm leading-6">
            <p>
              Add Open String to your Home Screen. In Safari, tap Share, then <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              className="mt-2 min-h-11 text-xs font-semibold text-amber"
              onClick={() => update({ hideInstallTip: true })}
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {studio.tab === "wheel" ? (
          <div className="tab-enter">
            <WheelTab />
          </div>
        ) : null}
        {studio.tab === "tunings" ? (
          <div className="tab-enter">
            <TuningsTab />
          </div>
        ) : null}
        {studio.tab === "tuner" ? (
          <div className="tab-enter">
            <TunerTab />
          </div>
        ) : null}
        {studio.tab === "wheel" || studio.tab === "tunings" ? <BackToTop /> : null}
      </div>

      {tuningOpen ? <TuningPicker onClose={() => setTuningOpen(false)} /> : null}
      {about ? <AboutSheet onClose={() => setAbout(false)} /> : null}
      {ask ? <HelperChat onClose={() => setAsk(false)} /> : null}
      {ready && !studio.walkthroughSeen ? <Walkthrough onDone={() => update({ walkthroughSeen: true })} /> : null}
    </div>
  );
}

function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const root = document.querySelector("[data-scroll-root]");
    const read = () => {
      const scrolled = window.scrollY > 520 || (root instanceof HTMLElement && root.scrollTop > 520);
      setVisible(scrolled);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    root?.addEventListener("scroll", read, { passive: true });
    return () => {
      window.removeEventListener("scroll", read);
      root?.removeEventListener("scroll", read);
    };
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const behavior = reduce ? "auto" : "smooth";
        window.scrollTo({ top: 0, behavior });
        document.querySelector("[data-scroll-root]")?.scrollTo({ top: 0, behavior });
      }}
      className="glass fixed right-4 z-30 min-h-11 rounded-full px-4 text-xs font-semibold shadow-[var(--elev)] bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6"
    >
      Top
    </button>
  );
}

function subscribeNothing() {
  return () => {};
}

function clientReady() {
  return true;
}

function serverNotReady() {
  return false;
}

function iosSafariNeedsTip() {
  const ua = window.navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const safari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome|Android/i.test(ua);
  return ios && safari && !standalone;
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 11v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="8" r="0.9" fill="currentColor" />
    </svg>
  );
}

function TabIcon({ id }: { id: TabId }) {
  const common = "h-5 w-5";
  if (id === "wheel") {
    return (
      <svg viewBox="0 0 24 24" className={common} aria-hidden>
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="1.7" fill="currentColor" />
      </svg>
    );
  }
  if (id === "tunings") {
    return (
      <svg viewBox="0 0 24 24" className={common} aria-hidden>
        <path d="M5 19V7M9 19V5M15 19V8M19 19V6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={common} aria-hidden>
      <path d="M12 3v10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 14a4 4 0 1 0 8 0" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
