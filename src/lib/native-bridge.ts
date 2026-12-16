import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Share } from "@capacitor/share";
import { StatusBar, Style } from "@capacitor/status-bar";

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): "ios" | "android" | "web" {
  if (typeof window === "undefined") return "web";
  try {
    const platform = Capacitor.getPlatform();
    if (platform === "ios" || platform === "android") return platform;
    return "web";
  } catch {
    return "web";
  }
}

export async function triggerNativeHaptic(
  pattern: "tap" | "success" | "error",
): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    if (pattern === "tap") {
      await Haptics.impact({ style: ImpactStyle.Light });
    } else if (pattern === "success") {
      await Haptics.notification({ type: NotificationType.Success });
    } else {
      await Haptics.notification({ type: NotificationType.Error });
    }
    return true;
  } catch {
    return false;
  }
}

export async function shareInvite(params: {
  title: string;
  text: string;
  url: string;
}): Promise<"native" | "web-share" | "clipboard" | "unsupported"> {
  if (isNativeApp()) {
    try {
      await Share.share({
        title: params.title,
        text: params.text,
        url: params.url,
        dialogTitle: params.title,
      });
      return "native";
    } catch {
      // Fall through to clipboard if user cancels or plugin errors
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return "web-share";
    } catch {
      // Fall through to clipboard
    }
  }

  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(params.url);
      return "clipboard";
    } catch {
      return "unsupported";
    }
  }

  return "unsupported";
}

export async function configureNativeStatusBar(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    if (getNativePlatform() === "android") {
      await StatusBar.setBackgroundColor({ color: "#0C0E13" });
    }
  } catch {
    // ignore status bar errors on unsupported devices
  }
}
