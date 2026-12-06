/**
 * Screen Wake Lock helper to keep phones & TV awake during active play.
 * Automatically re-acquires when the tab returns to foreground.
 */
export function attachWakeLock(): () => void {
  if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
    return () => {};
  }

  let sentinel: WakeLockSentinel | null = null;
  let active = true;

  const requestLock = async () => {
    if (!active || document.visibilityState !== "visible") return;
    try {
      sentinel = await navigator.wakeLock.request("screen");
    } catch {
      // ignore permission or low-battery rejections
    }
  };

  const handleVisibility = () => {
    if (document.visibilityState === "visible") {
      void requestLock();
    }
  };

  void requestLock();
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
    active = false;
    document.removeEventListener("visibilitychange", handleVisibility);
    if (sentinel) {
      void sentinel.release().catch(() => {});
      sentinel = null;
    }
  };
}
