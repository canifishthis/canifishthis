/**
 * THE ROOM THE MAP HAS ON SCREEN (T1795, moved out of Shell.tsx as it was): how tall the block at its foot, its area and its
 * notices are, and so where its credits stand, how high the open key's card may grow and what its camera keeps clear.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { useWindowDimensions } from "react-native";
import { scaleFoot } from "@app/map";
import type { TabKey } from "../TabBar";
import { creditsCeiling, topControlsFoot, type MapTopPart } from "./mapRoom";
import { mapFootInset } from "./MapLegend";
import { NOTICES_BELOW_BAR } from "./MapNotices";

type Size = { readonly width: number; readonly height: number };

/** from this width the key's popup at the right and the day chip at the left stand side by side (dp at text 1) */
const BESIDE_CORNER = 460;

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
  // (T904, T2197) on a desktop the card floats over the map's credits row, which keeps the map's own corner; elsewhere it stands across the window's foot and the credits over it
  const footInset = side ? 0 : mapFootInset(tabsRail, tab, footH);
  // (T1532, T1534 A) the map's credits row stands over the foot; held while a page is open, as
  // `footH` is (T717)
  const creditsHeld = useRef(0);
  /** (T2170) the foot's height while a key was last open over it */
  const keyFoot = useRef<number | null>(null);
  // (T1532, the logo on the scale bar at text 1.3) THE CEILING: the row never rises past the top controls (the bar, the corner, the scale,
  // `scaleFoot`; the rail) and MAP_EDGE under them; the open key's card is capped to fit under it (`MapCard`) and scrolls inside
  const [cornerH, setCornerH] = useState<number | undefined>(undefined);
  const [overH, setOverH] = useState<number | null>(null);
  // (T2103) the foot without an open key: the card alone; null until they are laid out
  const [body, setBody] = useState<{ readonly tab: TabKey; readonly h: number } | null>(null);
  const tabNow = useRef(tab);
  tabNow.current = tab;
  const onBody = useCallback((h: number) => setBody((was) => (was?.tab === tabNow.current && was.h === h ? was : { tab: tabNow.current, h })), []);
  const [noticesH, setNoticesH] = useState(0);
  const { fontScale } = useWindowDimensions();
  const [railFoot, setRailFoot] = useState(0);
  const noticesFoot = noticesH > 0 ? barBottom + NOTICES_BELOW_BAR + noticesH : 0;
  const ceiling = creditsCeiling(areaH, topControlsFoot(scaleFoot(barBottom, cornerH, fontScale), railFoot, noticesFoot));
  const atRight = areaW < BESIDE_CORNER * Math.max(1, fontScale) ? ceiling : creditsCeiling(areaH, Math.max(barBottom, railFoot, noticesFoot));
  const keyRoom = useMemo(() => ({ onOver: setOverH, onBody, ...(ceiling !== undefined ? { overBar: ceiling, overKey: atRight } : {}) }), [ceiling, atRight, onBody]);
  // (T2197) a start on a water's page lays the map out behind it, and what never changes its size again is told that once:
  // until the map has been in front, the FIRST size counts also behind a page
  const fronted = useRef(!pageOpen);
  if (!pageOpen) fronted.current = true;
  const onTop = useCallback((part: MapTopPart, px: number) => { if (part === "rail") setRailFoot((was) => (pageOpen && (fronted.current || was > 0 || px === 0) ? was : px)); else if (!pageOpen) setCornerH(px); }, [pageOpen]);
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
      const shut = !keyOpen ? footH : Math.min(footH, body?.tab === tab ? body.h : Math.max(0, footH - overH!));
      const lift = side || tabsRail ? 0 : shut;
      creditsHeld.current = ceiling === undefined ? lift : Math.min(lift, ceiling);
    }
  }
  return {
    footH, areaH, areaW, footInset, keyRoom,
    /** where the map's own buttons end; 0: not known, or none */
    railFoot,
    /** (T2122) a phone's or tablet's key is open over the map: the location offer gives it its room */
    keyOpen,
    /** (T2103) what the foot covers of the map with no key open: which river the days are of is asked by this, so opening the Key never changes it */
    footCover: days === null || footInset === 0 ? footInset : days,
    /** what the map's camera, scale bar and gauge-only chip keep clear at its foot */
    insetBottom: footInset,
    creditsBottom: creditsHeld.current,
    /** what each part on screen tells of itself */
    onTop, onNotices: setNoticesH,
    onArea: (at: Size) => { if (!pageOpen || (!fronted.current && areaH === 0)) { setAreaH(Math.round(at.height)); setAreaW(Math.round(at.width)); } },
    onFoot: (at: Size) => { if (!pageOpen) setFootH(Math.round(at.height)); },
  };
}
