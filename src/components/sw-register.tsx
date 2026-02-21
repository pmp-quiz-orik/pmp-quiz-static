"use client";

import { useEffect } from "react";
import { getBasePath } from "@/lib/utils";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(`${getBasePath()}/sw.js`)
        .catch(() => {
          // SW registration failed — not critical for functionality
        });
    }
  }, []);

  return null;
}
