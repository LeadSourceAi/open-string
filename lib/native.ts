type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
};

function capacitor(): CapacitorGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
}

export function isNativeApp(): boolean {
  return capacitor()?.isNativePlatform?.() === true;
}

export async function tapHaptic(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    /* Web and missing plugins stay silent. */
  }
}

export async function successHaptic(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { Haptics, NotificationType } = await import("@capacitor/haptics");
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    /* Web and missing plugins stay silent. */
  }
}

export async function keepAwake(on: boolean): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { KeepAwake } = await import("@capacitor-community/keep-awake");
    if (on) await KeepAwake.keepAwake();
    else await KeepAwake.allowSleep();
  } catch {
    /* The web tuner still uses the Screen Wake Lock API. */
  }
}

export async function applyNativeChrome(dark: boolean): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
  } catch {
    /* Status bar styling is native-only. */
  }
}

export async function hideNativeSplash(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide();
  } catch {
    /* Splash hide is native-only. */
  }
}

/** Drop leftover Songs and Spotify keys so old installs stay quiet. */
export function forgetRemovedSongData(): void {
  if (typeof localStorage === "undefined") return;
  for (const key of [
    "open-string:helper-song",
    "open-string:spotify-tokens",
    "open-string:spotify-status",
    "open-string:pkce-verifier",
    "open-string:pkce-state",
  ]) {
    localStorage.removeItem(key);
  }
}
