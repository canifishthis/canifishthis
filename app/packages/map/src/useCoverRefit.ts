/**
 * (T2031) THE COVER CHANGED UNDER THE SAME SUBJECT (a window halved in one step puts search's list under the pick, not beside it): framed
 * again. The map's own resize can come before the new cover does, so it alone framed the pick for the old one. `refit` leaves a map the reader
 * has moved alone.
 */
import { useEffect, useRef } from "react";
import type { MapProps } from "./map-props";

export function useCoverRefit(fit: MapProps["fit"], refit: { readonly current: (() => void) | null }): void {
  const cover = fit?.cover;
  const now = cover ? `${cover.top} ${cover.sheet} ${cover.left ?? 0}` : null;
  const was = useRef({ key: fit?.key, cover: now });
  useEffect(() => {
    const before = was.current;
    was.current = { key: fit?.key, cover: now };
    if (now !== null && before.key === fit?.key && before.cover !== now) refit.current?.();
  }, [fit?.key, now, refit]);
}
