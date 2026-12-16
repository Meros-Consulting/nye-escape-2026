import { isNativeApp, triggerNativeHaptic } from "@/lib/native-bridge";

/**
 * Tactile feedback across native iOS/Android (Capacitor Haptics) and Web (navigator.vibrate).
 * iOS Safari does not implement navigator.vibrate; native iOS builds use Taptic Engine via Capacitor.
 */
export function triggerHaptic(pattern: "tap" | "success" | "error"): void {
  if (isNativeApp()) {
    void triggerNativeHaptic(pattern);
    return;
  }

  if (
    typeof navigator === "undefined" ||
    typeof navigator.vibrate !== "function"
  ) {
    return;
  }
  try {
    if (pattern === "tap") navigator.vibrate(12);
    else if (pattern === "success") navigator.vibrate([18, 45, 28]);
    else if (pattern === "error") navigator.vibrate([30, 40, 30]);
  } catch {
    // ignore unsupported environments
  }
}
