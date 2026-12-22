import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { BackendUnavailableError } from "@/lib/lovable-api";

export type LoadStatus = "idle" | "loading" | "ready" | "error" | "unavailable";

/**
 * Reads one thing for a screen: again each time the screen comes into view, on pull to refresh and on `reload`.
 * What was shown stays on screen while a newer read is on its way.
 */
export function useLoad<T>(read: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<LoadStatus>("idle");
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);
  const readRef = useRef(read);
  readRef.current = read;

  const reload = useCallback(async () => {
    const request = ++latest.current;
    setStatus((current) => (current === "ready" ? current : "loading"));
    try {
      const next = await readRef.current();
      if (request !== latest.current) return;
      setData(next);
      setStatus("ready");
    } catch (error) {
      if (request !== latest.current) return;
      setStatus(error instanceof BackendUnavailableError ? "unavailable" : "error");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) {
        latest.current++;
        setData(null);
        setStatus("idle");
        return;
      }
      void reload();
    }, [enabled, reload]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  return { data, setData, status, reload, refresh, refreshing };
}
