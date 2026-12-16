import { beforeEach, describe, expect, it, vi } from "vitest";

const mockIsNativePlatform = vi.fn(() => false);
const mockGetPlatform = vi.fn(() => "web");
const mockHapticsImpact = vi.fn(async (_opts: unknown) => {});
const mockHapticsNotification = vi.fn(async (_opts: unknown) => {});
const mockShare = vi.fn(async (_opts: unknown) => ({ activityType: "share" }));
const mockSetStyle = vi.fn(async (_opts: unknown) => {});
const mockSetBackgroundColor = vi.fn(async (_opts: unknown) => {});

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => mockIsNativePlatform(),
    getPlatform: () => mockGetPlatform(),
  },
}));

vi.mock("@capacitor/haptics", () => ({
  Haptics: {
    impact: (opts: unknown) => mockHapticsImpact(opts),
    notification: (opts: unknown) => mockHapticsNotification(opts),
  },
  ImpactStyle: { Light: "LIGHT" },
  NotificationType: { Success: "SUCCESS", Error: "ERROR" },
}));

vi.mock("@capacitor/share", () => ({
  Share: {
    share: (opts: unknown) => mockShare(opts),
  },
}));

vi.mock("@capacitor/status-bar", () => ({
  StatusBar: {
    setStyle: (opts: unknown) => mockSetStyle(opts),
    setBackgroundColor: (opts: unknown) => mockSetBackgroundColor(opts),
  },
  Style: { Dark: "DARK" },
}));

import {
  configureNativeStatusBar,
  shareInvite,
  triggerNativeHaptic,
} from "@/lib/native-bridge";

describe("native-bridge", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Simulate browser window so SSR guard passes
    vi.stubGlobal("window", {});
  });

  it("no-ops native haptics and status bar on web", async () => {
    mockIsNativePlatform.mockReturnValue(false);
    expect(await triggerNativeHaptic("tap")).toBe(false);
    await configureNativeStatusBar();
    expect(mockHapticsImpact).not.toHaveBeenCalled();
    expect(mockSetStyle).not.toHaveBeenCalled();
  });

  it("dispatches Capacitor Haptics and StatusBar on native platforms", async () => {
    mockIsNativePlatform.mockReturnValue(true);
    mockGetPlatform.mockReturnValue("android");

    expect(await triggerNativeHaptic("tap")).toBe(true);
    expect(await triggerNativeHaptic("success")).toBe(true);
    expect(await triggerNativeHaptic("error")).toBe(true);

    expect(mockHapticsImpact).toHaveBeenCalledWith({ style: "LIGHT" });
    expect(mockHapticsNotification).toHaveBeenCalledWith({ type: "SUCCESS" });
    expect(mockHapticsNotification).toHaveBeenCalledWith({ type: "ERROR" });

    await configureNativeStatusBar();
    expect(mockSetStyle).toHaveBeenCalledWith({ style: "DARK" });
    expect(mockSetBackgroundColor).toHaveBeenCalledWith({ color: "#0C0E13" });
  });

  it("uses native Share plugin on native builds and falls back to clipboard on web", async () => {
    mockIsNativePlatform.mockReturnValue(true);
    const nativeRes = await shareInvite({
      title: "Join Escape",
      text: "Code ABC123",
      url: "https://nye-escape.netlify.app/g/test",
    });
    expect(nativeRes).toBe("native");
    expect(mockShare).toHaveBeenCalledOnce();

    mockIsNativePlatform.mockReturnValue(false);
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const webRes = await shareInvite({
      title: "Join Escape",
      text: "Code ABC123",
      url: "https://nye-escape.netlify.app/g/test",
    });
    expect(webRes).toBe("clipboard");
    expect(writeText).toHaveBeenCalledWith("https://nye-escape.netlify.app/g/test");
  });
});
