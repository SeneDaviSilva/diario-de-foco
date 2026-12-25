"use client";

import * as React from "react";
import { bindGlobalInstallListeners } from "@/lib/pwa-install-store";

export function PwaRegister() {
  React.useEffect(() => {
    if (typeof window === "undefined" || process.env.NODE_ENV === "test") {
      return;
    }

    bindGlobalInstallListeners();

    if (!("serviceWorker" in navigator)) {
      return;
    }

    const isLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";

    if (window.location.protocol !== "https:" && !isLocalhost) {
      return;
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => undefined);
  }, []);

  return null;
}
