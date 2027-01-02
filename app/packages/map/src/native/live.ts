/**
 * (T1433) THE PHONE MAP'S LIVE STATE: what its jobs (`PhoneMap.tsx` and the hooks beside it) read of one another between
 * renders. Every field is a ref, made once per map (`useLive`), so reading or writing one never renders the map; the
 * rendered state (the style loaded, the first full render, the style generation) stays React state in `PhoneMap.tsx`.
 *
 * The binding answers asynchronously and recycles its events, so a job that runs on a camera rest (the copy, the fit's
 * refine, the visible set, the label anchors) asks what is true NOW: these refs, each written where its comment says.
 */
import { useRef, type MutableRefObject } from "react";
import type { Bbox } from "@app/core";
import { pendingZoom } from "../zoom-step";
import { WaterCopy } from "../water-copy";
import type { MapProps } from "../map-props";
import type { AtlasHandle } from "./mapbox/types";

type Ref<T> = MutableRefObject<T>;
type Cam = { lon: number; lat: number; zoom: number };

/** The caller's handlers, read through a ref: the binding's handlers are registered once (`PhoneMap.tsx` writes it). */
export type Handlers = Pick<MapProps, "onError" | "onMoved" | "onMapPoint" | "onPressFeature" | "onPressStart" | "onPressObstacle" |
  "onPressNotFishing" | "onPressGauge" | "onVisible" | "onDepthFine" | "onClosedLand" | "onLongPress">;

export interface Live {
  /** The caller's handlers, as of the last render. */
  cb: Ref<Handlers>;
  /** The atlas source's handle (`PhoneMap.tsx` `atlasAttached`): null until the binding has mounted it. */
  atlas: Ref<AtlasHandle | null>;
  /** (T175) The lines the water copy holds — see `water-copy.ts`. */
  copy: Ref<WaterCopy>;
  /** The map's size, for the fit padding (the web reads its container); written on layout. */
  size: Ref<{ width: number; height: number }>;
  /** (T1214) the map's view, kept from its layout: the rail's + / − ask which map is under them (`zoom-request.ts`) */
  box: Ref<unknown>;
  /** Where the camera is: each camera frame and each rest (`useCameraEvents`). (T1681) Not the rest alone: a rest waits for every satellite picture. */
  camNow: Ref<Cam>;
  /** (T1214 review) the level last asked for: a second press inside the ease steps from it, not from the settled camera */
  asked: Ref<ReturnType<typeof pendingZoom>>;
  /** A style has loaded (the state's twin, for callbacks). */
  styledNow: Ref<boolean>;
  /** The map is mounted. */
  mountedNow: Ref<boolean>;
  /**
   * NO QUERY BEFORE THE FIRST FULL RENDER. MapLibre Native's (before T1433) `queryRenderedFeatures` dereferenced the
   * renderer, which does not exist until the map has drawn: asked straight after the style loaded, the app died with
   * SIGSEGV in `MapRenderer::actor()` (measured on the emulator, N2). `rendered` opens the gate on the first full render
   * (`useDrawn` `onRendered`), which is also this map's `idle`: the moment the tiles on screen are in, so the visible set
   * is the whole one.
   */
  rendered: Ref<boolean>;
  /**
   * ONE VISIBLE-SET QUERY PER CAMERA MOVE (N2 review). The viewport query sends every rendered feature, geometry and
   * all, across the bridge; the map also renders "fully" again after our own feature-state lands, with nothing new on
   * screen. So the camera settling (or a new style, or a new listener) marks the set stale, and the next full render
   * asks once (`useDrawn`).
   */
  stale: Ref<boolean>;
  /** The water copy must look again at the next render (`useWaterCopyKeep`). */
  copyStale: Ref<boolean>;
  /** Whether the last frame drawn had every tile in (`PhoneMap.tsx` frame handlers). */
  lastFull: Ref<boolean>;
  /** (T508) say "drawn whole" if this render is the whole one (`useDrawn`). */
  whole: Ref<() => void>;
  /** (T443, `useFit`) measure the water and re-fit while there is more to see; null when not refining. */
  refine: Ref<(() => Promise<void>) | null>;
  /** (T443, `useFit`) frame the current fit's box again (the map's size changed). */
  refit: Ref<(() => void) | null>;
  /** (T175, `useWaterCopyKeep`) the copy's pass after a settle's full render. */
  keepCopy: Ref<(() => Promise<void>) | null>;
  /** The fit key last sent (`useFit`). */
  fitted: Ref<string | null>;
  /** (T508) a fit (or refit) sent and the camera not yet at rest from it: the map is not drawn whole (`onDrawn`) */
  fitMoving: Ref<boolean>;
  fitSentAt: Ref<number>;
  fitGlide: Ref<number>;
  /** (T443) the reader has moved the camera since the fit: no refit. */
  fitTouched: Ref<boolean>;
  /** (T175) the reader's own pan or pinch: the copy never steps in against it. */
  copyTouched: Ref<boolean>;
  /** (T831) the route lines' box, framed with the fit (`useAtlasOverlays`). */
  traceBox: Ref<Bbox | null>;
  /** (test bed only) the map's rect in the window, dp, and the pending `[target]` search — see `useFindTarget` */
  winRect: Ref<{ x: number; y: number; w: number; h: number } | null>;
  findTarget: Ref<(() => Promise<void>) | null>;
}

/** The map's live state, made once. */
export function useLive(initial: { lon: number; lat: number; zoom: number }): Live {
  const live = useRef<Live | null>(null);
  live.current ??= {
    cb: { current: {} },
    atlas: { current: null },
    copy: { current: new WaterCopy() },
    size: { current: { width: 0, height: 0 } },
    box: { current: null },
    camNow: { current: { lon: initial.lon, lat: initial.lat, zoom: initial.zoom } },
    asked: { current: pendingZoom() },
    styledNow: { current: false },
    mountedNow: { current: false },
    rendered: { current: false },
    stale: { current: true },
    copyStale: { current: true },
    lastFull: { current: false },
    whole: { current: () => {} },
    refine: { current: null },
    refit: { current: null },
    keepCopy: { current: null },
    fitted: { current: null },
    fitMoving: { current: false },
    fitSentAt: { current: 0 },
    fitGlide: { current: 0 },
    fitTouched: { current: false },
    copyTouched: { current: false },
    traceBox: { current: null },
    winRect: { current: null },
    findTarget: { current: null },
  };
  return live.current;
}
