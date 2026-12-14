"use client";

import { useEffect } from "react";

export function ResilienceInstall() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator && window.isSecureContext) {
      void navigator.serviceWorker.register("/vark-sw.js", { updateViaCache: "none" }).catch(() => {});
    }
  }, []);
  return null;
}
