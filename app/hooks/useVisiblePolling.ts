"use client";

import { useEffect, useRef } from "react";

export function useVisiblePolling(callback: (signal: AbortSignal) => Promise<void>, refreshKey: string, intervalMs = 60_000) {
  const callbackRef = useRef(callback);
  useEffect(() => { callbackRef.current = callback; }, [callback]);

  useEffect(() => {
    let controller: AbortController | null = null;
    const refresh = async () => {
      if (document.visibilityState !== "visible" || controller) return;
      controller = new AbortController();
      try { await callbackRef.current(controller.signal); }
      finally { controller = null; }
    };
    void refresh();
    const timer = window.setInterval(refresh, intervalMs);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs, refreshKey]);
}
