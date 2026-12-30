/**
 * THE PHONE MAP'S CAMERA AND STYLE EVENTS (`PhoneMap.tsx`), from the binding (`mapbox/View.tsx`):
 *
 *   will change   (T876) the label hold starts; the reader's own move stops following my location
 *   changing      (T1681) where the camera is, for whatever steps from it (+ / −, my location)
 *   did change    the camera at rest: the hold ends, the caller is told (`onMoved`), the scale and the spot buttons
 *                 follow, and the next full render asks what is on screen — or (T348) the settle asks itself
 *   style loaded  a new style dropped every feature-state: all sent again (`gen`)
 *   style written (T2149) a new look on the same style: nothing was dropped, nothing is sent again
 *   layout        the map's size, for the fit (T443: a fit framed in the old size is framed again)
 */
import { useCallback, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type { LayoutChangeEvent } from "react-native";
import { now as clockNow } from "@app/core";
import type { NativeRenderer } from "./renderer";
import type { NativeLookTracker } from "./lookTracker";
import type { MapProps } from "../map-props";
import { camProbe } from "./camProbe";
import type { holdStore } from "./labelHold";
import type { Live } from "./live";
import type { RegionEvent } from "./mapbox/types";
import { panProbe } from "./panProbe";
import { tabProbe } from "./tabProbe";
import type { colourProbe } from "./probe";

/** (T348) How long a settled camera waits for a full render before it asks what is on screen itself. */
const SETTLE_ASK_MS = 700;

type Seen = { lon: number; lat: number; zoom: number; width: number; height: number };

export function useCameraEvents(live: Live, p: {
  hold: ReturnType<typeof holdStore>;
  holdOn: MutableRefObject<boolean>;
  meNow: MutableRefObject<MapProps["me"]>;
  probe: ReturnType<typeof colourProbe>;
  looks: NativeLookTracker;
  renderer: NativeRenderer;
  colouringSwapped: () => void;
  anchorMarks: () => Promise<void>;
  reportVisible: () => Promise<void>;
  settleAsk: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  copyDraw: MutableRefObject<() => Promise<void>>;
  setCallout: Dispatch<SetStateAction<{ title: string; x: number; y: number } | null>>;
  setScaleAt: Dispatch<SetStateAction<{ lat: number; zoom: number }>>;
  setSeenAt: Dispatch<SetStateAction<Seen>>;
  setStyled: Dispatch<SetStateAction<boolean>>;
  setGen: Dispatch<SetStateAction<number>>;
  report: (e: unknown) => void;
}) {
  const { hold, holdOn, meNow, probe, looks, renderer, colouringSwapped, anchorMarks, reportVisible, settleAsk, copyDraw, setCallout,
          setScaleAt, setSeenAt, setStyled, setGen, report } = p;
  /** (test bed only) the pending `[target]` search (`useFindTarget.ts`) */
  const targetAt = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** (T1449) the camera is between a will-change and a did-change: the corridor rings' squares take no new touch */
  const [camMoving, setCamMoving] = useState(false);
  /** (T1681) the camera of this frame, so + / − step from what is on screen while satellite pictures still hold the rest back */
  const onCameraFrame = useCallback((e: RegionEvent) => {
    const { center, zoom } = e.nativeEvent ?? {};
    if (center && zoom !== undefined) live.camNow.current = { lon: center[0], lat: center[1], zoom };
  }, []);
  const onRegionWillChange = useCallback((e: RegionEvent) => {
    setCamMoving(true);
    const ne = e.nativeEvent;
    // (T876) not for a fit: it glides behind a held pane, and the labels would only delay "drawn whole" (`label-hold.ts`)
    if (holdOn.current && !live.fitMoving.current) hold.machine.start(ne?.zoom);
    if (ne?.userInteraction && meNow.current?.on) meNow.current.onRelease?.();
  }, [hold]);
  const onRegionDidChange = useCallback((e: RegionEvent) => {
    setCamMoving(false);
    hold.machine.rest();
    // (T508) the fit's glide at its end (not the camera it started from), and the last frame drawn had every tile in
    if (live.fitMoving.current && clockNow() - live.fitSentAt.current >= live.fitGlide.current * 0.8) live.fitMoving.current = false;
    if (live.lastFull.current) live.whole.current();
    probe?.settled();
    panProbe.settled();
    const ne = e.nativeEvent;          // before anything async, as with a press
    if (ne?.userInteraction) { setCallout(null); live.asked.current.reset(); }      // (T621, G19) a pan puts a pin's words away
    if (ne?.center && ne.zoom !== undefined) {
      const b = ne.bounds;
      live.cb.current.onMoved?.({ lon: ne.center[0], lat: ne.center[1], zoom: ne.zoom,
                             ...(b && b.length === 4 ? { bounds: [b[0], b[1], b[2], b[3]] as const } : {}) });
      live.camNow.current = { lon: ne.center[0], lat: ne.center[1], zoom: ne.zoom };
      camProbe.settled({ ...live.camNow.current, user: !!ne.userInteraction });
      // (test bed only, the open probe's build) once the camera rests: a point the selected water answers a tap at
      if ((globalThis as { __openProbe?: boolean }).__openProbe) {
        if (targetAt.current) clearTimeout(targetAt.current);
        targetAt.current = setTimeout(() => { void live.findTarget.current?.(); }, 1200);
      }
      const next = { lat: ne.center[1], zoom: ne.zoom };
      setScaleAt((was) => (was.lat === next.lat && was.zoom === next.zoom ? was : next));
      const lon = ne.center[0];
      setSeenAt((was) => (was.lon === lon && was.lat === next.lat && was.zoom === next.zoom ? was : { ...was, lon, ...next }));
    }
    void anchorMarks();
    // the next full render reports what is on screen (and measures a fit): the tiles for here may not be in yet
    live.stale.current = true;
    live.copyStale.current = true;
    if (settleAsk.current) clearTimeout(settleAsk.current);
    // (T411) …and the water copy's pass with it: a settle over held tiles fires no full render, and the copy kept what
    // the last one saw (the step back to a part already drawn)
    settleAsk.current = setTimeout(() => {
      settleAsk.current = null; void reportVisible();
      // (T508) a settle over tiles already held draws no full render (T348): at rest, nothing more is coming
      live.whole.current();
      void live.keepCopy.current?.().catch(report)
        .then(() => { if (camProbe.on()) setTimeout(() => void copyDraw.current().catch(report), 400); });
    }, SETTLE_ASK_MS);
    // (T175) the reader's own pan or pinch: the copy never steps in against it (T443: nor does a refit)
    if (ne?.userInteraction) { live.copyTouched.current = true; live.fitTouched.current = true; }
  }, [anchorMarks, reportVisible, report, hold]);

  // a new style dropped every feature-state (`forget`: send them all again) and may draw other features
  const onStyle = useCallback(() => {
    panProbe.styleLoaded();
    looks.styleLoaded();
    tabProbe.ev("style loaded");
    renderer.forget();
    tabProbe.work("onStyle colouringSwapped", () => colouringSwapped());
    live.copy.current.forgetStates();
    live.stale.current = true;
    live.copyStale.current = true;
    setStyled(true);
    setGen((g) => g + 1);
  }, [renderer, colouringSwapped]);
  // (T2149) a new look written to the layers: every feature-state stands, only what is drawn may differ
  const onStylePatched = useCallback(() => {
    looks.styleLoaded();
    tabProbe.ev("style loaded", { written: true });
    live.stale.current = true;
    live.copyStale.current = true;
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const was = live.size.current;
    live.box.current = e.currentTarget;
    live.size.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
    const { width, height } = live.size.current;
    setSeenAt((s) => (s.width === width && s.height === height ? s : { ...s, width, height }));
    // (T443) a fit framed in the old size is framed again in this one
    if (was.width !== live.size.current.width || was.height !== live.size.current.height) live.refit.current?.();
    if ((globalThis as { __openProbe?: boolean }).__openProbe) {
      const t = e.currentTarget as unknown as { measureInWindow?: (f: (x: number, y: number, w: number, h: number) => void) => void };
      t?.measureInWindow?.((x, y, w, h) => { live.winRect.current = { x, y, w, h }; });
    }
  }, []);

  return { camMoving, onCameraFrame, onRegionWillChange, onRegionDidChange, onStyle, onStylePatched, onLayout };
}
