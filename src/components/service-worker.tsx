"use client";

import { useEffect } from "react";

/** Registers /sw.js once per page load: needed for installing the app and for notifications. */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Not critical: the site works without it.
    });
  }, []);
  return null;
}
