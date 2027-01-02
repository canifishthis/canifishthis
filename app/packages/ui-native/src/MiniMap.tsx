/**
 * The small map under a search result, and under "the water above you".
 *
 * Deliberately the SAME map component and the same tiles as the full screen — a minimap
 * built from a static image or a second renderer is a second map, and two maps drift. What
 * it drops is chrome and interaction, not fidelity: no date pill, no layer switcher, and
 * the "plain" view unless the caller asks otherwise, so a thumbnail never argues with the
 * screen it sits under.
 */
import type { SectionKey } from "@app/core";
import { useCallback, useRef, useState } from "react";
import { Platform, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import { Text } from "./Text";
import { useHeldStep } from "./heldMap";
import { PausedMap } from "./PausedMap";
import { Map, type Camera, type MapProps, type TileEndpoints } from "@app/map";
import { mapError } from "@app/ui";
import { openProbe } from "@app/data";
import { TYPE } from "./type";
import { useSwipeShield } from "./ViewSwipe";
import { usePaneMap } from "./shell/paneReveal";
import type { Measurable } from "./coachScroll";
import { usePageScrollHold } from "./PageScroll";
import type { Palette } from "./theme";

/**
 * (T300) A MAP KEEPS ITS OWN TOUCHES ON THE WEB. A water's views wrap their body in a detector whose `touch-action` is
 * `pan-y pinch-zoom` (`WEB_PAGE_PROPS`), and a browser takes the intersection of every element up to the nearest scroll
 * container: so MapLibre's canvas, which asks for pan-x pan-y, was left with `pan-y` — a vertical drag scrolled the page
 * out from under the map, a pinch zoomed the page, and the map got pointercancel half-way: a pan that stopped, a pinch
 * that did nothing. `none` on the map's own box takes them back; the page scrolls from the text around the map.
 */
const OWN_TOUCHES = (Platform.OS === "web" ? { touchAction: "none" } : {}) as object;

export function MiniMap({ at, palette, theme, camera, height = 190, view = "plain",
                          hint, standing, highlight, marker, pins, bare, groups,
                          basemap, style, trace, zoomControls, waterLine, modes, lakes, creditsChip, creditsBottom, info, lockTo, focus, selection, scan, fit, onPressFeature, onClosedLand, onError = mapError, onWhole }: {
  at: TileEndpoints; palette: Palette; theme: string; camera: Camera;
  height?: number; view?: string; hint?: string;
  /** Standings through the colouring engine's channel (the route map) — see MapProps.standing. */
  standing?: MapProps["standing"];
  /** Reaches to draw as selected — the route panel lights the chain down to the gauge. */
  highlight?: readonly SectionKey[];
  marker?: { lat: number; lon: number } | null;
  pins?: readonly { lat: number; lon: number; tone?: string; title?: string }[];
  /** Strip the renderer's zoom stack, compass, scale bar and attribution — see MapProps. */
  bare?: boolean;
  /** Which layer groups to draw. Omitted, the style's own defaults apply. */
  groups?: Record<string, boolean>;
  basemap?: MapProps["basemap"];
  /** The route overlay — see MapProps.trace. */
  trace?: MapProps["trace"];
  /** Zoom buttons on a bare map — see MapProps.zoomControls. */
  zoomControls?: boolean;
  /** (T175) The water's own line at every zoom — see MapProps.waterLine. */
  waterLine?: MapProps["waterLine"];
  /** (T1297) Per-layer colouring over the view, as the main map is handed it (the Info card's Depth: `lake: "surveyed"`). */
  modes?: MapProps["modes"];
  /** (T1297) The lake modes' values (the release's lake facts), as the main map is handed them. */
  lakes?: MapProps["lakes"];
  /** (T1297) the (c) credits button on a bare map — see MapProps.creditsChip. */
  creditsChip?: boolean;
  /** what stands over the map's foot, px: the credits stand above it (MapProps.creditsBottom) */
  creditsBottom?: number;
  /** (T1332) the Info card's marks: a stream's reach line and numbers, a lake's access marks — see MapProps.info. */
  info?: MapProps["info"];
  /** (T1332 review, W46) the map's failures (its tiles, the Info marks): REPORTED by default (`mapError`); a card that
   *  also says it passes its own */
  onError?: MapProps["onError"];
  /** (T1825) what failed has come — see MapProps.onWhole */
  onWhole?: MapProps["onWhole"];
  /** (T1332, owner) hold the camera to this box (an Info card's water, core `infoMapLock`) — see MapProps.lockTo */
  lockTo?: MapProps["lockTo"];
  /** (T1570) the other waters grey, as a water's Map view draws them — see MapProps.focus / selection */
  focus?: boolean;
  selection?: MapProps["selection"];
  /** (T1910) a scanned depth chart at its place — see MapProps.scan */
  scan?: MapProps["scan"];
  /** (T1910) send the camera to a chart's sheet, or back to the lake — see MapProps.fit */
  fit?: MapProps["fit"];
  /** (T2171) a tap on a water of this map, and where: the clarity question's "where" — see MapProps.onPressFeature. Absent: a small map takes no taps */
  onPressFeature?: MapProps["onPressFeature"];
  /** (T2211) told whether land of "No entry or no fishing" is drawn on it — see MapProps.onClosedLand */
  onClosedLand?: MapProps["onClosedLand"];
  /** Replaces the fixed height — e.g. `{ flexGrow: 1 }` to take what the list leaves. */
  style?: object;
}) {
  // A MAP PANS: inside a water's view swipe, a drag that starts on it is the map's (see ViewSwipe)
  const swipeShield = useSwipeShield();
  // (T1419) and so is a drag in a page that scrolls: a finger on the map holds the page's scroll (see PageScroll)
  const scrollHold = usePageScrollHold();
  const shield = { ...swipeShield, onTouchStart: (e: GestureResponderEvent) => { swipeShield.onTouchStart?.(); scrollHold.onTouchStart?.(e); } };
  // (T1569, owner 2026-12-14 on rc.3: "when clicking on stelream to open conditions it is super slow") A HELD PANE WAITS ONLY FOR
  // A MAP ON ITS FIRST SCREEN. The Conditions view's route map sits under the reading and the chart: the pane waited ~0.9 s more for
  // its first full draw (to the 1.2 s hold on a first tap) while the reader looked at a map that ignored them. Asked by the hold once
  // every other part of the pane is in (the page above the map final: no placeholder left to shrink, T1569 review), the map
  // measures where it was laid out: one that starts below the window lets the pane go and draws in place (its box is its final size:
  // nothing moves). A map in view still holds the pane until it has drawn (T508).
  const box = useRef<Measurable | null>(null);
  const winH = useRef(0);
  winH.current = useWindowDimensions().height;
  const [laid] = useState(() => { let done = () => {}; const at = new Promise<void>((r) => { done = r; }); return { at, done }; });
  const measured = useCallback((answer: (yes: boolean) => void) => {
    const m = box.current?.measureInWindow;
    if (!m) { answer(false); return; }
    m.call(box.current, (_x: number, y: number, _w: number, h: number) => answer(h > 0 && winH.current > 0 && y >= winH.current));
  }, []);
  const below = useCallback(async (): Promise<boolean> => { await laid.at; return new Promise(measured); }, [laid, measured]);
  // (T508) in a held pane (a water's Conditions view opened over the map), the pane waits for this map to draw
  const heldDrawn = usePaneMap(true, below);
  // (T1535) test bed only: each time the map says it drew, on the device clock
  const onDrawn = useCallback(() => { openProbe.drawn(); heldDrawn?.(); }, [heldDrawn]);
  const drawnProp = heldDrawn && openProbe.on() ? onDrawn : heldDrawn;
  // (T1386) the owner's Mapbox switch: the paused card where the map would be
  const held = useHeldStep();
  return (
    <View ref={(n: unknown) => { box.current = n as Measurable | null; }} collapsable={false} onLayout={laid.done} {...shield} style={[style ? null : { height },
                  { backgroundColor: palette.tint, overflow: "hidden" }, OWN_TOUCHES, style]}>
      {held ? <PausedMap palette={palette} step={held} compact /> : <Map at={at} theme={theme} view={view} initial={camera} standing={standing}
           highlight={highlight} marker={marker} pins={pins} bare={bare} groups={groups}
           basemap={basemap} trace={trace} zoomControls={zoomControls} waterLine={waterLine} modes={modes} lakes={lakes} creditsChip={creditsChip} creditsBottom={creditsBottom} info={info}
           onDrawn={drawnProp} onError={onError} onWhole={onWhole} lockTo={lockTo} focus={focus} selection={selection} scan={scan} fit={fit} onPressFeature={onPressFeature} onClosedLand={onClosedLand} />}
      {hint && (
        <View style={{ position: "absolute", left: 12, bottom: 12, borderRadius: palette.r.pill,
                       paddingVertical: 7, paddingHorizontal: 13,
                       backgroundColor: palette.card, borderWidth: 1,
                       borderColor: palette.line, ...palette.lift }}>
          <Text style={{ ...TYPE.micro, color: palette.sub }}>{hint}</Text>
        </View>
      )}
    </View>
  );
}
