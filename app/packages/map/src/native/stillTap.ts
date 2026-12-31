/**
 * (T716) A STILL TAP'S LIFT, heard from React Native's own touches on the map view: Mapbox has no event for it, only the click
 * once a double tap is ruled out (~300 ms after the finger went down). A tap is ONE finger down and up in place, soon: a drag, a
 * long press, a second finger, and the second tap of a double tap (a zoom) are not. What the lift starts waits for the click
 * all the same (`tapAhead`), so a lift said here for a gesture the SDK takes otherwise shows no page.
 *
 * The point is where the finger WENT DOWN; `liftFor` pairs the click with it. Times are the touches' own: a busy JS thread hears them late.
 */
import { useMemo, useRef } from "react";
import type { GestureResponderEvent } from "react-native";
import { isTap } from "@app/core";

/** Held this long it may be a long press (Android's shortest setting is 400 ms): no tap. */
export const STILL_TAP_MS = 400;
/** A finger down again within this of the last tap's lift, near it, is a double tap's second (Android's 300 ms; iOS's about 350). */
export const DOUBLE_TAP_MS = 350;
/** ... and this near, dp (Android's double-tap slop is 100). */
export const DOUBLE_TAP_DP = 100;

interface Touch { readonly x: number; readonly y: number; readonly at: number }

/** The judge, React-free: `down` with the fingers on the glass, `up` with those left on it; `up` answers the tap's point, or null. */
export function stillTap() {
  let first: Touch | null = null, last: Touch | null = null;
  return {
    down(x: number, y: number, at: number, fingers: number): void {
      const second = last !== null && at - last.at <= DOUBLE_TAP_MS && Math.hypot(last.x - x, last.y - y) <= DOUBLE_TAP_DP;
      last = null;
      first = fingers > 1 || second ? null : { x, y, at };
    },
    up(x: number, y: number, at: number, left: number): { x: number; y: number } | null {
      const f = first;
      first = null;
      if (!f || left > 0 || at - f.at >= STILL_TAP_MS || !isTap(x - f.x, y - f.y)) return null;
      last = { x: f.x, y: f.y, at };
      return { x: f.x, y: f.y };
    },
    cancel(): void { first = null; },
  };
}

type TouchProps = { onTouchStart?: (e: GestureResponderEvent) => void; onTouchEnd?: (e: GestureResponderEvent) => void; onTouchCancel?: () => void };

/** The map view's touch props that say each still tap's lift to `onLift` (dp in the view), and every finger down to `onDown`; none while nobody listens. */
export function useStillTap(onLift: ((x: number, y: number) => void) | undefined, onDown?: () => void): TouchProps {
  const say = useRef(onLift);
  say.current = onLift;
  const down = useRef(onDown);
  down.current = onDown;
  const on = onLift !== undefined;
  return useMemo(() => {
    if (!on) return {};
    const judge = stillTap();
    return {
      onTouchStart: ({ nativeEvent: e }) => { down.current?.(); judge.down(e.locationX, e.locationY, e.timestamp, e.touches.length); },
      onTouchEnd: ({ nativeEvent: e }) => {
        const p = judge.up(e.locationX, e.locationY, e.timestamp, e.touches.length);
        if (p) say.current?.(p.x, p.y);
      },
      onTouchCancel: judge.cancel,
    };
  }, [on]);
}
