/**
 * THE ROOM THE MAP HAS ON SCREEN (T1795, moved out of Shell.tsx as it was): how tall the block at its foot, its area, its floating line and
 * its notices are, and so where its credits stand, how high the open key's card may grow and what its camera keeps clear.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { useWindowDimensions } from "react-native";
import { scaleFoot } from "@app/map";
import type { TabKey } from "../TabBar";
import { creditsBottom, creditsCeiling, keyCardMax, mapBottomInset, topControlsFoot, type MapTopPart } from "./FootLine";
import { mapFootInset } from "./MapLegend";
import { NOTICES_BELOW_BAR } from "./MapNotices";

type Size = { readonly width: number; readonly height: number };

export function useMapRoom({ tabsRail, tab, side, pageOpen, barBottom }: {
  /** the tabs are a desktop's left rail */
  tabsRail: boolean;
  tab: TabKey;
  /** (T2004) the foot is a panel beside the map */
  side: boolean;
  /** a page is open over the browse map: nothing is measured meanwhile, and the credits stay where they were */
  pageOpen: boolean;
  /** where the top bar ends */
  barBottom: number;
}) {
  // (T275) the foot block's height, for the credits and scale above it
  const [footH, setFootH] = useState(0);
  const [areaH, setAreaH] = useState(0);
  const [areaW, setAreaW] = useState(0);
  // (T1189) the floating line's own height, told by the line: the © stands level with its last cell
  const [lineH, setLineH] = useState(0);
  /**
   * (T904, owner 2026-11-19) the Conditions key is a CARD floating over the map at the desktop class (`LegendStrip` `card`),
   * centred and narrow: the map's scale bar, attribution and the gauge-only chip stay at the map's own bottom corners, beside
   * it, not lifted over it. Elsewhere the foot is a bar across the window and they sit above it.
   */
  const footInset = side ? 0 : mapFootInset(tabsRail, tab, footH);
  // (T1532, T1534 A) the map's credits row stands over the foot (`creditsBottom`: a desktop's bar only); held while a page is open, as
  // `footH` is (T717)
  const creditsHeld = useRef(0);
  /** (T2170) the foot's height while a key was last open over it */
  const keyFoot = useRef<number | null>(null);
  // (T1532, the logo on the scale bar at text 1.3) THE CEILING: the row never rises past the top controls (the bar, the corner, the scale,
  // `scaleFoot`; the rail) and MAP_EDGE under them; the open key's card is capped to fit under it (`keyCardMax`) and scrolls inside
  const [cornerH, setCornerH] = useState<number | undefined>(undefined);
  const [overH, setOverH] = useState<number | null>(null);
  // (T2103) the foot without an open key: the days (or the runs card) over the bar; null until they are laid out
  const [body, setBody] = useState<{ readonly tab: TabKey; readonly h: number } | null>(null);
  const tabNow = useRef(tab);
  tabNow.current = tab;
  const onBody = useCallback((h: number) => setBody((was) => (was?.tab === tabNow.current && was.h === h ? was : { tab: tabNow.current, h })), []);
  const [noticesH, setNoticesH] = useState(0);
  const { fontScale } = useWindowDimensions();
  const [railFoot, setRailFoot] = useState(0);
  const ceiling = creditsCeiling(areaH, topControlsFoot(scaleFoot(barBottom, cornerH, fontScale), railFoot,
                                                          noticesH > 0 ? barBottom + NOTICES_BELOW_BAR + noticesH : 0));
  const keyRoom = useMemo(() => ({ max: keyCardMax(ceiling, footH, overH), onOver: setOverH, onBody, ...(ceiling !== undefined ? { overBar: ceiling - lineH } : {}) }),
                          [ceiling, footH, overH, lineH, onBody]);
  const onTop = useCallback((part: MapTopPart, px: number) => { if (pageOpen) return; if (part === "corner") setCornerH(px); else setRailFoot(px); }, [pageOpen]);
  // (T2103) THE TALLEST the days have been, at this width and text size: Change's one sentence is shorter than Flow's row, and a long river name
  // makes a line more. Were the cover to follow them, a tap on Change could name another river, and two rivers could take turns without end
  const tallest = useRef({ of: "", h: 0 });
  const of = `${tab}:${areaW}:${fontScale}`;
  if (body?.tab === tab) tallest.current = { of, h: tallest.current.of === of ? Math.max(tallest.current.h, body.h) : body.h };
  const days = body === null ? null : body.tab === tab ? tallest.current.h : body.h;
  const keyOpen = !tabsRail && overH !== null;
  if (!pageOpen) {
    // (T2170, owner 2027-01-01 "make key go over attribution instead of pushing them up on map") an open key lies over the credits: they stand
    // where they do with no key open, over this tab's days or card, or over what the foot is without the key (the Map tab has no card). A shut
    // key tells it a frame before the foot has shrunk: the credits wait for the foot, so they never jump up and back
    if (keyOpen) keyFoot.current = footH;
    if (keyOpen || keyFoot.current !== footH) {
      if (!keyOpen) keyFoot.current = null;
      const shut = !keyOpen ? footH : Math.min(footH, body?.tab === tab ? body.h + lineH : Math.max(lineH, footH - overH!));
      const lift = side ? 0 : creditsBottom(tabsRail, shut, lineH);
      creditsHeld.current = ceiling === undefined ? lift : Math.min(lift, ceiling);
    }
  }
  return {
    footH, areaH, areaW, footInset, keyRoom,
    /** (T2122) a phone's or tablet's key is open over the map: the location offer gives it its room */
    keyOpen,
    /** (T2103) what the foot covers of the map with no key open: which river the days are of is asked by this, so opening the Key never changes it */
    footCover: days === null || footInset === 0 ? footInset : days + lineH,
    /** what the map's camera, scale bar and gauge-only chip keep clear at its foot */
    insetBottom: mapBottomInset(tabsRail, footInset, lineH),
    creditsBottom: creditsHeld.current,
    /** what each part on screen tells of itself */
    onTop, onLine: setLineH, onNotices: setNoticesH,
    onArea: (at: Size) => { if (!pageOpen) { setAreaH(Math.round(at.height)); setAreaW(Math.round(at.width)); } },
    onFoot: (at: Size) => { if (!pageOpen) setFootH(Math.round(at.height)); },
  };
}
