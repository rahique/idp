"use client";

import { useEffect, useState } from "react";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";

export type AsyncState<T> =
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: T; error: null }
  | { status: "error"; data: null; error: Error };

const LOADING = { status: "loading", data: null, error: null } as const;

/**
 * Bridges a port-style `subscribe(observer)` into React state.
 *
 * `source` is the object being subscribed to (a repository); `key` names what
 * on it (e.g. a box ID). The subscription is renewed when either changes, and
 * stale values from the previous source/key are never returned. Pass a null
 * source to stay in the loading state.
 */
export function useSubscription<S extends object, T>(
  source: S | null,
  key: string,
  subscribe: (source: S, observer: Observer<T>) => Unsubscribe,
): AsyncState<T> {
  const [state, setState] = useState<{ source: S; key: string; value: AsyncState<T> } | null>(null);

  useEffect(() => {
    if (!source) return;
    return subscribe(source, {
      next: (data) => setState({ source, key, value: { status: "ready", data, error: null } }),
      error: (error) => setState({ source, key, value: { status: "error", data: null, error } }),
    });
    // `subscribe` is a stable-in-meaning callback; identity is captured by source + key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, key]);

  return state && state.source === source && state.key === key ? state.value : LOADING;
}
