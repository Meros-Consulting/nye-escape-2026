"use client";

import { useEffect } from "react";
import { configureNativeStatusBar, isNativeApp } from "@/lib/native-bridge";

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (isNativeApp()) {
      void configureNativeStatusBar();
      return;
    }

    if (!("serviceWorker" in navigator)) {
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      // Unregister any stale service workers in local dev so /_next/static CSS/JS never gets stuck cached
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      return;
    }

    void navigator.serviceWorker.register("/sw.js").catch(() => {
      // ignore SW registration errors in private browsing
    });
  }, []);

  return null;
}
