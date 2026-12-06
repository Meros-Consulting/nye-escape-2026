/**
 * Tactile feedback where supported (Android Chrome).
 * iOS Safari does not implement navigator.vibrate; silently no-ops there.
 */
export function triggerHaptic(pattern: "tap" | "success" | "error"): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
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
