/**
 * (T716) A STILL TAP'S LIFT, heard from React Native's own touches on the map view: Mapbox has no event for it, only the click
 * once a double tap is ruled out (~300 ms after the finger went down). A tap is ONE finger down and up in place, soon: a drag, a
 * long press, a second finger, and the second tap of a double tap (a zoom) are not. What the lift starts waits for the click
 * all the same (`tapAhead`), so a lift said here for a gesture the SDK takes otherwise shows no page.
 *
 * A CLICK AFTER TWO FINGERS IS NO TAP (`isClick`): on an iPhone the SDK says a very short two-finger touch twice, as its zoom out and as a
 * click under one of the fingers, which opened the water there. React Native there hears only the FIRST finger on the map view (no start,
 * end or cancel for the second: the simulator, 2027-01-01) and the click came under the second, so a click must also be where a finger was heard.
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
/** A click this far from every finger heard is another finger's, dp: about 7 mm, over what one tap drifts and under what two fingertips can be apart. */
export const CLICK_DP = 44;
/** Fingers heard within this of the newest still count for a click: a tap's click may come after the next tap's finger went down. */
export const CLICK_MS = 1000;

interface Touch { readonly x: number; readonly y: number; readonly at: number }

/** The judge, React-free: `down` with the fingers on the glass, `up` with those left on it; `up` answers the tap's point, or null. */
export function stillTap() {
  let first: Touch | null = null, last: Touch | null = null, many = false, heard: Touch[] = [];
  const hear = (t: Touch) => { heard = [...heard.filter((h) => t.at - h.at <= CLICK_MS), t]; };
  return {
    /** whether the SDK's click at (x, y) is a tap: not when the newest touch had more than one finger on the glass at once (kept until a
     *  finger goes down alone), nor away from where every finger went down and lifted; with none heard, it is */
    isClick: (x: number, y: number): boolean =>
      !many && (heard.length === 0 || heard.some((h) => Math.hypot(h.x - x, h.y - y) <= CLICK_DP)),
    down(x: number, y: number, at: number, fingers: number): void {
      const second = last !== null && at - last.at <= DOUBLE_TAP_MS && Math.hypot(last.x - x, last.y - y) <= DOUBLE_TAP_DP;
      last = null;
      many = fingers > 1;
      hear({ x, y, at });
      first = fingers > 1 || second ? null : { x, y, at };
    },
    up(x: number, y: number, at: number, left: number): { x: number; y: number } | null {
      const f = first;
      first = null;
      hear({ x, y, at });
      if (!f || left > 0 || at - f.at >= STILL_TAP_MS || !isTap(x - f.x, y - f.y)) return null;
      last = { x: f.x, y: f.y, at };
      return { x: f.x, y: f.y };
    },
    cancel(): void { first = null; },
  };
}

type TouchProps = { onTouchStart?: (e: GestureResponderEvent) => void; onTouchEnd?: (e: GestureResponderEvent) => void; onTouchCancel?: () => void };

/** The fingers on THIS view as one goes down: an iPhone's `touches` also counts one resting elsewhere on the screen, its `targetTouches` does not;
 *  Android sends only `touches`, which are this view's. Not for a lift: an iPhone's `targetTouches` still holds the finger that lifted. */
const fingersOn = (e: GestureResponderEvent["nativeEvent"]): number =>
  ((e as { targetTouches?: readonly unknown[] }).targetTouches ?? e.touches).length;

/** The map view's touch props that say each still tap's lift to `onLift` (dp in the view), and every finger down to `onDown`; and `isClick`:
 *  whether a click the SDK says now is a tap. */
export function useStillTap(onLift: ((x: number, y: number) => void) | undefined, onDown?: () => void): { touches: TouchProps; isClick: (x: number, y: number) => boolean } {
  const say = useRef(onLift);
  say.current = onLift;
  const down = useRef(onDown);
  down.current = onDown;
  return useMemo(() => {
    const judge = stillTap();
    return { isClick: judge.isClick, touches: {
      onTouchStart: ({ nativeEvent: e }) => { down.current?.(); judge.down(e.locationX, e.locationY, e.timestamp, fingersOn(e)); },
      onTouchEnd: ({ nativeEvent: e }) => {
        const p = judge.up(e.locationX, e.locationY, e.timestamp, e.touches.length);
        if (p) say.current?.(p.x, p.y);
      },
      onTouchCancel: judge.cancel,
    } };
  }, []);
}
