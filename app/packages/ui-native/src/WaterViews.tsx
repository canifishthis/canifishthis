/**
 * The Conditions, Info and Map views of a water in water mode (the Regulations view is `WaterScreen`). Each is drawn inside
 * the water frame (T44 `WaterFrame`: the back row, the view strip and the name row are the frame's, at the same place
 * on all three views, and a swipe on them moves between the views); a view sets no gutter, width or header of its own.
 *
 *   Conditions  THE ONLY SCREEN THAT DRAWS A SECTION'S CONDITIONS PANEL (owner rule 2026-10-21, "one water screen,
 *               whichever map you tapped"). A tap on the Conditions map opens the water screen with this view in
 *               front; a tap on the Map tab opens the same screen with Regulations in front — the same frame, the
 *               same reach the reader TAPPED, the same "you are here". There is no browse-mode Conditions screen
 *               (the old browse-mode reach drill is folded in here). (T369) The reach and the point are the FRAME's,
 *               read by the one function (`@app/ui` `useFrameView`): the tap in the frame's part, else the middle of
 *               the frame's part (`mid_sid`, and its point: "you are here" at the link's spot) — the same
 *               whichever way the frame was reached (a search, a step, a list pick, a reload). An
 *               unnamed reach (no registry item) is a frame with `item: null` offering this view and its Regulations
 *               (T53); titled here with the store's name for it, as its Regulations page is.
 *   Info        (T1189, owner 2026-11-28) the water's runs for the section this card is about; (T1332, owner 2026-11-30, "B+A") its
 *               answer tiles, the fish seen, the runs as ONE table for the river (F5), and a shut "More about this lake / river".
 *   Map         the water framed and lit on the map (`focusFor`, the search's framing); the parts and their steps
 *               are P15's. The canvas pans, so here the swipe listens on the header only.
 */
import { useContext, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { useWindowDimensions, View, type ViewInstance } from "react-native";
import { useInert } from "./inert";
import { useGiveBack } from "./useSay";
import { PageScroll } from "./PageScroll";
import { useLowWindow } from "./lowWindow";
import { useCappedScale } from "./textScale";
import { useKeptPlace } from "./keptPlace";
import { regsScrollKey } from "./regs/scrollMemory";
import { boxWithMarks, FACTS_CARD_WORDS, fitCameraIn, hatchCard, quickCell, riverLine, runsAnswer, STOCKING_WORDS, stockedBy, stockYears, conditionsOpening, fishSeen, accessKey, accessPrivateIcons, accessPrivateKey, factsKeyHeight, factsMapFrame, factsMapMost, lakeDepths, HATCH_WORDS, INFO_CARD_WORDS, INFO_MAP_WORDS, infoMapAccess, infoMapLock, infoNoun, infoTiles, runsDoubt, isEnvironment, lakeAccessMapLabel, LAKE_INFO_WORDS, DEPTH_CHART_WORDS, lakeChartFacts, lakeDepthBlock, lakeGetsPinnedMap, LAKE_RUN_DAM_WORDS, moreAbout, NET_WORDS, noRunWords, RUN_WORDS, runSheet, stockingOf, runsTable, WATER_SCREEN_WORDS, waterNoun, waterReportWhere, type LakeFacts, type SectionKey, withoutDamSentence } from "@app/core";
import { openProbe, type ItemId, type Parameter, type WaterSource, type SectionId, type StationId } from "@app/data";
import { isPrerendering, LayoutWidthContext, useBcToday, useDepthUnit, useUnits, type PanelFeed } from "@app/ui";
import type { MapProps, TileEndpoints } from "@app/map";
import { useAskAgain, useClarity, useFrameView, useHatches, useItemFacts, useMapEntries, useRegsStore, useReleaseLines, useSpeakerMeasures, useUnnamedName, useWater, useWaterBoxRead,
         useWaterLine, useWaterName, useWaterPlace, useWaterStreamMap } from "@app/ui";
import type { ReleaseLoader } from "@app/data/release";
import { ClarityAsk } from "./clarity/ClarityAsk";
import { ConditionsPanel } from "./ConditionsPanel";
import { LastingConditions } from "./LastingConditions";
import { Selectable } from "./Text";
import { AccessNoticeBlock } from "./regs/AccessNoticeBlock";
import { PartsOthers, Place } from "./regs/RegsHeader";
import { ViewSwipe, WaterViewsContext } from "./ViewSwipe";
import { DEPTH_MAP_HEIGHT, DepthMap, InfoLink, InfoRow } from "./InfoPanels";
import { FishHere } from "./info/FishSeen";
import { MoreAboutFold } from "./info/MoreAbout";
import { RunsTableView } from "./info/RunsTable";
import { useTopicPlace } from "./info/topicPlace";
import { FactsCards, HatchFace, RunsFace, StockFace, TopicPage, WaterFigures, WholeFigures, type FactsTopic, type TileCell } from "./info/FactsPage";
import { RiverCard } from "./info/RiverCard";
import { StockingBody } from "./info/StockingBody";
import type { GoTo } from "./info/BigMap";
import { barRoom, DOCKED_BAR } from "./info/FactsMapBar";
import { HatchBody } from "./info/HatchBody";
import { StreamPinnedMap } from "./info/StreamPinnedMap";
import { useFactsWindowClaimed } from "./shell/factsWindow";
import { Text } from "./Text";
import { TYPE } from "./type";
import type { FishImages } from "./regs/types";
import type { MapColouring } from "./shell/useMapColouring";
import { useKeptTab } from "./keptTab";
import { LoadingState } from "./LoadingState";
import { ErrorState } from "./ErrorState";
import { Again, LoadFailed } from "./LoadFailed";
import { OfflineWait } from "./regs/NetWaiting";
import { MAP_EDGE, SPACE, WATER_FRAME, type Palette } from "./theme";
import { SPLIT_MAP_MIN_HEIGHT, SPLIT_TEXT_WIDTH, SplitReportContext, useTwoSides, useWaterMapSplit, WaterFrame, WaterInset, SidewaysSplit, WaterSplit, WaterTitle } from "./WaterFrame";
import { WaterReportLink } from "./menu/ReportLink";
import { usePaneReady } from "./shell/paneReveal";

export function WaterConditions(p: Omit<Parameters<typeof WaterConditionsBody>[0], "onRetry">) {
  return <Again>{(again) => <WaterConditionsBody {...p} onRetry={again} />}</Again>;
}

function WaterConditionsBody({ source, item, tapSid, palette, tiles, theme, opening, gauge, onGauge, onGaugePage, from, feed,
                                  credits, regsDay, loader = null, part = null, onRetry }: {
  /** (T1708) the view again, from its reads on (`Again`) */
  onRetry: () => void;
  source: WaterSource;
  /** (T53) the release, for an unnamed reach's name (the store's, as its Regulations page heads with); null: no name */
  loader?: ReleaseLoader | null;
  /** The water; null for an unnamed reach (then `tapSid` is its section). */
  item: ItemId | null;
  /** The section the reader tapped — the reach this view is about. Null when the water was not opened by a tap. */
  tapSid: SectionId | null;
  /** (T369 D1) The frame's part: with no tap in it, the view is about that part's middle. */
  part?: number | null;
  palette: Palette;
  tiles?: TileEndpoints; theme?: string;
  /**
   * (T728) The quantity the view OPENS on: the Conditions map's Flow or Level (undefined under Temperature: the station's
   * own). Read only until the reader picks Flow / Level in the card; the card's pick is this view's, never the map's.
   */
  opening?: Parameter;
  /** (T1516) The gauge the card's picker opens on (the frame's `gauge`, a link's `gauge=`); the water must list it, else the lead stands. */
  gauge?: StationId;
  /** (T1851) Open this water where a gauge of its own stands (`ConditionsPanel`). */
  onGauge?: (station: StationId) => void;
  /** (T2196) Open a gauge's own page over this water. */
  onGaugePage?: (station: StationId) => void;
  /** Where the tap landed, for the route map's "you are here". */
  from?: { lat: number; lon: number } | null;
  /** The live index, for the donor panel — see ConditionsPanel. */
  feed?: PanelFeed;
  /** Data credits for the foot of the screen — see ConditionsPanel. */
  credits?: readonly string[];
  /** (T582) The regulations day (the map's; null: today): this view names its own day and links to it. */
  regsDay?: Date | null;
}) {
  // (T728, owner 2026-11-14: "when you chang elvel/condition in the card it should not change cindition map layers too")
  // THE CARD'S QUANTITY IS THIS VIEW'S: one state, read by the card and the watershed days alike; the map's layer is
  // only where it starts. A pick here never reaches the map's Show.
  // (T767, T369 one load path) and it is the REACH's: the shell keeps this view mounted from reach to reach, so the pick
  // is held with the water and section it was made on and read only there; a move to another reach drops it, so the next
  // reach, and this one again, open as they open.
  const [pick, setPick] = useState<{ at: string; quantity: Parameter } | null>(null);
  // (T369) THE FRAME'S REACH AND POINT, read once from the release (`useFrameView`, the one reading of a frame)
  const store = useRegsStore(loader);
  const fv = useFrameView(store.value ?? null, { item, part, tapSid, at: from ?? null });
  // the water's sheet: its name (the title every view of it shows), and with no release (a dev source) its first reach
  const sheet = useWater(source, item);
  const section = loader ? fv.value?.section ?? null
    : tapSid ?? (sheet.state === "ready" ? sheet.value?.sections[0] ?? null : null);
  // (T817, owner 2026-11-16 on Harrison Lake) WHERE THE VIEW OPENS: Flow (T728, `opening`) wherever a gauge that speaks for
  // the reach measures flow; where none does and one measures level, Level, saying so at the top (core
  // `conditionsOpening`, the one decision). What those gauges measure is the bundle's (`useSpeakerMeasures`); the water's
  // last answer is kept while a part step reads the next (the body stays up, T584), and the card's first spinner waits
  // for the first (`holding`), so a level-only water never draws Flow first.
  const askGauges = useAskAgain();   // (T1689) the panel tells the first whether its gauges could be read
  const measures = useSpeakerMeasures(source, section, askGauges.n);
  const held = useRef<{ item: ItemId | null; value: readonly (readonly Parameter[])[] } | null>(null);
  if (measures.state === "ready") held.current = { item, value: measures.value };
  const measured = measures.state === "ready" ? measures.value : held.current?.item === item ? held.current.value : null;
  const units = useUnits();
  const start = conditionsOpening(measured, opening ?? "discharge");
  const pickAt = `${item ?? ""}|${section ?? ""}`;
  if (pick && section !== null && pick.at !== pickAt) setPick(null);
  const own = pick?.at === pickAt ? pick.quantity : null;
  const setOwn = (quantity: Parameter) => setPick({ at: pickAt, quantity });
  const parameter = own ?? (start.note ? start.quantity : opening);
  const here = loader ? fv.value?.here ?? null : from ?? null;
  const waiting = loader ? fv.state === "loading" || store.state === "loading" : sheet.state === "loading";
  const failed = loader ? store.error ?? fv.error : null;
  // (T175) the water's own sections: the Conditions map keeps their line at every zoom (`MapProps.waterLine`)
  const line = useWaterLine(source, item, tapSid);
  // and where it is: (T1742) for that line, read from the atlas file there; and for the frame when no point says where the reader stands
  const boxRead = useWaterBoxRead(source, item);
  // a reach with no name has no box and none is read (`useAsync` then keeps its last state): its map steps in as before
  const box = item !== null && boxRead.state === "ready" ? boxRead.value ?? null : null;
  // THE WATER'S NAME, in the same place the Regulations view puts it — one water, one header, every view (T369: the
  // water's own sheet, as the Map view titles it, never a read that waits on which reach is shown)
  const water = useWaterName(source, item === null ? null : section);
  const sheetName = sheet.state === "ready" ? sheet.value?.name ?? null : null;
  // (T53) an unnamed reach: the store's name for it ("Unnamed stream · Region 1"), the one its Regulations view shows
  const unnamed = useUnnamedName(store.value ?? null, item, tapSid);
  const name = sheetName ?? (water.state === "ready" ? water.value?.name ?? null : null) ?? (unnamed.value ?? null);
  // (T367, owner 2026-11-04: "just like regs") the part's place label and the page's access notices — the banner and
  // the gentle note — as the Regulations view says them
  // (T517) the part named as the water's map names it (one name, every view)
  const mapRead = useMapEntries(loader, store.value ?? null, item);
  const entries = mapRead.entries;
  const where = useWaterPlace(loader, source, item, section, entries?.names ?? null, entries?.places ?? null, entries);
  // (T1140) the line to the other parts, as on the Regulations head: the water's Map, its list of parts open
  const views = useContext(WaterViewsContext);
  const placeKey = regsScrollKey(item, part ?? null, tapSid ?? null);
  const clear = useClarity(feed, loader, section);   // (T2196)
  const clarity = useMemo(() => (clear ? { on: clear, colours: { steps: palette.clarity } } : undefined), [clear, palette]);

  // (T508) DRAWN WHOLE, this view's own part: the reach known (or why not), the place label and the access notices — the panel says its own (`ConditionsPanel`), and its maps theirs (`MiniMap`)
  // (T1140) and the head's name and line to the other parts: the map's reading of the water's parts
  usePaneReady(section === null ? !waiting : where.settled && mapRead.settled && (measured !== null || measures.state === "failed"));
  // (T1569) test bed only: each part of this view, once per reach, as it is first true (the panel stamps its own, `cond:*`)
  const stamped = useRef<{ at: string | null; seen: Set<string> }>({ at: null, seen: new Set() });
  if (openProbe.on()) {
    const at = `${item ?? ""}|${tapSid ?? ""}`;
    if (stamped.current.at !== at) stamped.current = { at, seen: new Set() };
    const stamp = (ev: string, yes: unknown, more?: Record<string, unknown>) => {
      if (yes && !stamped.current.seen.has(ev)) { stamped.current.seen.add(ev); openProbe.stamp(`cond:${ev}`, more); }
    };
    stamp("render", true, { item, tapSid });
    stamp("store", !!store.value);
    stamp("section", section !== null, { section });
    stamp("measures", measured !== null || measures.state === "failed");
    stamp("place", where.settled);
    stamp("parts", mapRead.settled);
  }

  const came = useKeptTab("conditions", item, palette, units, { reach: { section, asked: part != null || tapSid != null } });   // (T1152) on the website, what this page came with, until the app's own is read
  // where on the water, and what land: the head of the page, the app's and the one built ahead
  const head = (<>
    {where.place && <Place place={where.place} palette={palette} coach={null} />}
    {where.others && <PartsOthers words={where.others} palette={palette} onParts={views?.onParts} />}
    <AccessNoticeBlock access={where.access} palette={palette} row={{ ground: palette.page, rule: palette.page }} />
  </>);
  return (
    <WaterFrame palette={palette} face="conditions" name={name} title={<WaterTitle name={name} palette={palette} />}>
      {section === null ? (
        failed ? <WaterInset style={{ paddingTop: SPACE.s4 }}><LoadFailed error={failed} what={NET_WORDS.part.water} palette={palette} onRetry={onRetry} /></WaterInset>
        : waiting && (<>
          {came ?? <LoadingState palette={palette} size={110} label={WATER_SCREEN_WORDS.loading}
                        style={{ flex: 1, alignItems: "center", justifyContent: "center" }} />}
          <OfflineWait palette={palette} />
        </>)
      ) : (
        <>
          {/* (T367) where on the water, and what land, as the Regulations view heads with them */}
          {/* (T1568, owner 2026-12-14: option A) the pinned head is back, tabs and name; the place, the line to the other parts
              and the access tags scroll with the page, so the chart's own band and the reading are never under a tall head
              (this supersedes T1358's pinned tags on this view; Rules keeps its own) */}
          {/* (T2196) a web page built ahead says only what stays true (`LastingConditions`) */}
          {isPrerendering() ? <LastingConditions source={source} section={section} here={here} lead={head} palette={palette} /> : <ConditionsPanel source={source} lead={head} came={came} section={section} palette={palette}
                           tiles={tiles} theme={theme} feed={feed}
                           parameter={parameter} onParameter={setOwn} gauge={gauge ?? null} onGauge={onGauge} onGaugePage={onGaugePage} clarity={clarity} from={here}
                           credits={credits} regsDay={regsDay} waterLine={item !== null && boxRead.state === "loading" ? undefined : line} lineBox={box} waterBox={here ? null : box}
                           {...(sheet.state === "ready" && sheet.value ? { noun: waterNoun(sheet.value.kind, "page") } : {})}
                           // opened at a gauge, the section is the gauge's own and not one the reader tapped: the river goes alone
                           clarityAsk={sheet.state === "ready" && sheet.value?.kind === "stream" ? <ClarityAsk key={`${item}:${section}`} palette={palette} water={item} section={tapSid === null || gauge ? null : Number(tapSid)}
                             map={tiles && (here || box) ? { tiles, theme: theme ?? "light", sections: line, box, here } : null} /> : undefined}
                           alertWater={name ? { item, name } : null}
                           note={start.note} offer={start.offer}
                           reportAbout={{ water: item, place: name, part: part ?? null, partLabel: where.place?.full ?? null }}
                           askAgain={askGauges}
                           scrollKey={placeKey && `conditions:${placeKey}`}
                           holding={measured === null && measures.state !== "failed"} />}
        </>
      )}
    </WaterFrame>
  );
}

/**
 * (T1189) A WATER'S INFO VIEW: the runs for the section the card is about (the frame's tap, else the middle of its part: the one
 * reading, `useFrameView`, as Conditions makes). ONE LOAD PATH: the run timing is the map's own (`col.runs`, one `useRunTiming`),
 * asked when this view is in front (the Shell passes `wanted`) or the Info map is; read nowhere at start. A failure and a stale
 * pair are SHOWN in words (PROPOSAL: the map's own `RUN_WORDS.stale` / `failed` lines), never an empty page: runs bound to another atlas would name the wrong river.
 */
/** How the pinned lake map frames its lake: no closer than this zoom, and (the wide split's pane) its padding. */
const PIN_FIT = { maxZoom: 15, pad: 24 } as const;
/** The wide split's right-hand map pane, estimated from the window (the pane fills what the text column leaves; its height is the page's less the header, the name row and the foot) */
const splitPane = (win: { width: number; height: number }) => ({
  width: Math.max(200, Math.min(win.width, WATER_FRAME.maxWidth) - 2 * WATER_FRAME.gutter - SPLIT_TEXT_WIDTH - 16),
  height: Math.max(SPLIT_MAP_MIN_HEIGHT, win.height - WATER_FRAME.headerHeight - WATER_FRAME.titleHeight - 16),
});

/**
 * (T2105, owner 2026-12-28 "A: One Facts map") FACTS ON A COMPUTER, drawn as two: the `facts` in the card, with no map of their own, and
 * their `map` alone in the pane beside them. `onMap`: whether this water's Facts have a map at all (until then, or never, the rules map stays).
 * `onAgain`: Try again pressed on the card, so the map asks again too.
 */
export type DeskFacts = { side: "facts"; onAgain: () => void; /** (T2144) the "Depth charts" link: opens the menu on the map beside it */ onCharts: () => void; /** (T2197) a place of "Along the river" pressed: the map beside it goes there */ onGo: (n: number) => void }
  | { side: "map"; onMap: (has: boolean) => void; /** how often the link was pressed */ charts: number; go: GoTo | null };

export function WaterInfo(p: Omit<Parameters<typeof WaterInfoBody>[0], "onRetry">) {
  return <Again>{(again) => <WaterInfoBody {...p} onRetry={again} />}</Again>;
}

function WaterInfoBody({ source, item, tapSid, part = null, from = null, palette, theme, loader = null, runs, offered, stocking, depthCharts, fishImages, lakes,
                            tiles, basemap, lakeFeed, onView, onShowOnMap, onRetry, desk }: {
  onRetry: () => void;
  desk?: DeskFacts;
  source: WaterSource; item: ItemId | null; tapSid: SectionId | null; part?: number | null;
  from?: { lat: number; lon: number } | null;
  palette: Palette; theme?: string; loader?: ReleaseLoader | null;
  /** the shell's one run-timing state (`useRunTiming`) */
  runs: MapColouring["runs"];
  /** a run-timing source exists in this build */
  offered: boolean;
  /** (T200) the shell's one stocking feed (`useStocking`); a water it does not list shows nothing */
  stocking?: MapColouring["stocking"];
  /** (T1910) the Province's depth charts of the lakes, and where their files are; a lake with none shows nothing of it */
  depthCharts?: MapColouring["depthCharts"];
  fishImages?: FishImages;
  /** (T1189 lane ii) the release's lake file (its state and, once read, its facts): a lake's depth block is read from it; absent, no block */
  lakes?: { file: string; facts: LakeFacts | null; again?: () => void };
  /** (T1297) the pinned depth map of a charted lake: the tiles, the ground and the lake feed the main map is handed (all three, or no map) */
  tiles?: TileEndpoints; basemap?: MapProps["basemap"]; lakeFeed?: MapProps["lakes"];
  /** (T1297) the links across to the water's other views */
  onView?: (view: "regs" | "conditions") => void;
  /** (T1297) "Show on map": the main Info map on this water with Depth chosen; given the water's box */
  onShowOnMap?: (box: readonly [number, number, number, number]) => void;
  /** (T1332 U-map) a stream map card's "Open on the Info map": the main Info map on this water with its runs; given its box */
}) {
  // (T1366) from the tablet breakpoint up a pinned map makes the Info view the Map tab's split (`WaterSplit`: facts left, map right)
  const twoSides = useTwoSides(), sides = desk ? null : twoSides, wide = sides === "wide", mapOnly = desk?.side === "map";
  const layoutWidth = useContext(LayoutWidthContext);
  const win = useWindowDimensions(), lowWindow = useLowWindow();
  // (T1687) the width it is laid out in: a desktop's card is a 520 px column, and a frame for the window cut a long lake's ends off
  const phoneWidth = Math.min(layoutWidth ?? win.width, WATER_FRAME.maxWidth);
  // (T1817, owner 2026-12-25: "Sideways could create 2 column? ") a phone held sideways: the same two sides, half the window each
  const sideways = sides === "sideways";
  const split = wide || sideways || mapOnly;
  const place = useKeptPlace();   // (T2026) one column and two are two trees
  const store = useRegsStore(loader);
  const fv = useFrameView(store.value ?? null, { item, part, tapSid, at: from });
  const sheet = useWater(source, item);
  const section = loader ? fv.value?.section ?? null
    : tapSid ?? (sheet.state === "ready" ? sheet.value?.sections[0] ?? null : null);
  const waiting = loader ? fv.state === "loading" || store.state === "loading" : sheet.state === "loading";
  const failed = loader ? store.error ?? fv.error : null;
  const water = useWaterName(source, item === null ? null : section);
  const unnamed = useUnnamedName(store.value ?? null, item, tapSid);
  const name = (sheet.state === "ready" ? sheet.value?.name ?? null : null) ?? (water.state === "ready" ? water.value?.name ?? null : null) ?? (unnamed.value ?? null);
  const views = useContext(WaterViewsContext);
  const bodySwipe = views?.bodySwipe ?? null;
  // (T1189 lane ii) A LAKE'S DEPTH BLOCK: from the one lake file, for the item's own sections; none for a water that is not a lake
  const depthUnit = useDepthUnit();   // (T1397) every depth on this view is written in the one unit
  const depth = lakes && sheet.state === "ready" && sheet.value
    ? lakeDepthBlock({ waterKind: sheet.value.kind, sections: sheet.value.sections.map(Number), file: lakes.file, facts: lakes.facts }) : null;
  // (T1297) A CHARTED LAKE: its depth lines are drawn. Only such a lake has the pinned map and the Depth section (owner 2026-11-29)
  const chart = lakes && sheet.state === "ready" && sheet.value
    ? lakeChartFacts({ waterKind: sheet.value.kind, sections: sheet.value.sections.map(Number), facts: lakes.facts, unit: depthUnit }) : null;
  const waterKind = sheet.state === "ready" ? sheet.value?.kind ?? null : null;
  const areaHa = sheet.state === "ready" ? sheet.value?.areaHa ?? null : null;
  // (T1332) the water's facts (the release's water-facts file: none in an older release, then no tiles, fish or fold)
  const askFacts = useAskAgain(), askStream = useAskAgain();   // (T1682)
  const factsRead = useItemFacts(source, store.value ?? null, item, askFacts.n);
  askFacts.watch(factsRead.state === "failed");
  const facts = factsRead.value;
  // (T2172) the insect hatches: asked once the facts are in (a river's dates follow its heights)
  const askHatches = useAskAgain();
  const hatchesRead = useHatches(source, { item, kind: factsRead.state === "loading" ? null : waterKind, stream: facts?.stream ?? null }, askHatches.n);
  askHatches.watch(hatchesRead.state === "failed");
  // the subject whose page is open; gone back to later, a water shows its facts (T2211: after a reload too it is open)
  const [goTo, setGoTo] = useState<GoTo | null>(null);
  const [topicKey, openTopic] = useTopicPlace(item), under = useRef<ViewInstance>(null);
  // (T1332, M2) A LAKE'S PUBLIC ACCESS POINTS (launches, docks, marinas, campgrounds) are marked on its pinned map, and an
  // uncharted lake with some gets that map too (core `lakeGetsPinnedMap`); a release without them: null, as before.
  // (T1354) a possibly private point is marked grey (its own mark and key line) and said in words under the tiles
  const access = infoMapAccess(waterKind, facts?.access_points ?? null);
  // (T1910) the Province's scanned charts of this lake: a lake the app draws no depth lines of has the map too, for them
  // (they are the whole lake's, as its facts are: a lake cut into parts (Babine, Shannon) is listed by its own id, never a part's)
  const wholeItem = facts?.whole?.item ?? item;
  const [chartsAsked, setChartsAsked] = useState(0);
  const chartList = waterKind === "lake" && wholeItem !== null ? depthCharts?.index?.lakes.get(wholeItem) ?? null : null;
  const chartUrl = depthCharts?.url ?? null;
  const charts = useMemo(() => (chartList && chartUrl && wholeItem !== null ? { item: wholeItem, list: chartList, url: chartUrl } : null), [chartList, chartUrl, wholeItem]);
  const [pageHeight, setPageHeight] = useState<number | null>(null);   // the height its map may grow to
  const lakeMap = waterKind === "lake" && lakeGetsPinnedMap({ charted: chart !== null || charts !== null, access });
  const boxRead = useWaterBoxRead(source, lakeMap ? item : null);
  const lakeBox = boxRead.state === "ready" ? boxRead.value ?? null : null;
  const box = useMemo(() => (lakeBox ? boxWithMarks(lakeBox, access) : null), [lakeBox, access]);   // (T1829) the marks the key names are on the opened map
  // (T1362, owner 2026-12-04 "A: all four ideas") THE MAP FITS THE LAKE: on a phone its height comes from the lake's shape (core
  // `factsMapFrame`: 160-210 px, with the name chip's and the credits' room kept clear); in the wide split it is the pane
  // (T1817) a low window (a phone at 200% zoom: too narrow for two sides): the map is the least height and scrolls away with the facts
  const low = lowWindow && !split;
  const pane = mapOnly ? { width: layoutWidth ?? win.width, height: win.height } : sideways ? { width: phoneWidth / 2, height: Math.max(1, win.height - WATER_FRAME.headerHeight - DOCKED_BAR) } : splitPane(win);
  // (T2214) on a small phone the map and its key take 40% of the screen at most, so the facts under them have room
  const most = split ? null : factsMapMost(win.height, low), scale = useCappedScale(), deepest = sheet.state === "ready" && lakeDepths(lakeFeed?.facts ?? null, (sheet.value?.sections ?? []).map(Number)).deepestM !== null;
  const keyHeight = useMemo(() => {
    const own = accessPrivateKey(access), marks = [...(deepest ? [{ words: "000+ ft", mark: 84 }] : []), ...accessKey(access).map((k) => ({ words: k.words, mark: 24 })), ...(own ? [{ words: own, mark: 24 * accessPrivateIcons(access).length }] : [])];
    return factsKeyHeight(marks, { width: phoneWidth, edge: MAP_EDGE, scale });
  }, [access, deepest, phoneWidth, scale]);
  const frame = useMemo(() => (box && !split ? factsMapFrame(box, { width: phoneWidth, edge: MAP_EDGE, maxZoom: PIN_FIT.maxZoom, low, most: most && most - keyHeight }) : null), [box, split, phoneWidth, low, most, keyHeight]);
  const mapCamera = useMemo(() => (box ? frame?.camera ?? fitCameraIn(box, PIN_FIT.maxZoom, pane.width, pane.height, barRoom(PIN_FIT.pad, sideways)) : null), [box, frame, pane.width, pane.height, sideways]);
  // (owner 2026-11-30) the pinned map is held to the lake, framed as above: a pan or a zoom out stops around it
  const mapLock = useMemo(() => (box ? infoMapLock(box, frame
    ? { maxZoom: PIN_FIT.maxZoom, width: phoneWidth, height: frame.height, pad: frame.room.top }
    : { maxZoom: PIN_FIT.maxZoom, width: pane.width, height: pane.height, pad: PIN_FIT.pad }) : null), [box, frame, phoneWidth, pane.width, pane.height]);
  // (T1332 U-map, M2 + R3) A STREAM'S MAP CARD: its sea-run reach and what is along it, on the release's own lines
  const lines = useReleaseLines(loader);
  const streamMap = useWaterStreamMap({ store: waterKind === "stream" ? store.value ?? null : null, lines, item, facts: facts ?? null, retry: askStream.n });
  askStream.watch(streamMap.state === "failed");
  const units = useUnits();   // (T1458) a river's length and August temperature follow the Units choice too
  const today = useBcToday(), hatchDay = { month: today.getMonth() + 1, day: today.getDate() };
  const stockRows = wholeItem ? stocking?.feed?.lakes[wholeItem]?.rows ?? null : null;
  const answers = useMemo(() => infoTiles({ kind: waterKind, areaHa, facts }, units), [waterKind, areaHa, facts, units]);
  const fish = useMemo(() => fishSeen(facts?.species, facts?.reach ?? null, infoNoun(waterKind, facts?.stream ?? null), stockRows ? stockedBy(stockRows, today) : []), [facts, waterKind, stockRows, today]);
  const more = useMemo(() => moreAbout({ kind: waterKind, areaHa, facts }, units), [waterKind, areaHa, facts, units]);
  const came = useKeptTab("info", item, palette, useUnits(), { side: desk?.side });
  // (T200) and so is its stocking: listed, and alerted, by the whole lake
  const stocked = useMemo(() => stockingOf(stocking?.feed ?? null, wholeItem, today, units), [stocking?.feed, wholeItem, today, units]);
  const wholeName = facts?.whole?.name ?? name;
  // (T2197) told for today, also while the big Facts map shows another month
  const vm = useMemo(() => (runs.facts && !runs.problem && section !== null && runs.chosen.length
    ? runSheet(runs.facts, Number(section), runs.chosen, runs.today, runs.year) : null),
    [runs.facts, runs.problem, section, runs.chosen, runs.today, runs.year]);
  // (T1332, F5) the river's runs as ONE table (every species the water has, from `runSheet`'s rows: one load path, T369)
  const table = useMemo(() => (vm ? runsTable(vm) : null), [vm]);
  // (T1849) the fish map speaks against a listed run: the runs start folded, and the page says why
  const doubt = useMemo(() => (table ? runsDoubt(facts?.reach ?? null, table.fish, infoNoun(waterKind, facts?.stream ?? null)) : null), [table, facts, waterKind]);
  // DRAWN WHOLE (T508): the pane is held until the section is known and the run timing in, or why not
  // (T1332) and the water's facts and its stream map card, so neither moves the page in after it is shown
  // (an unnamed reach, item null, asks no facts: its read never starts, so it is not waited on)
  usePaneReady(section === null ? !waiting
    : !runs.loading && !(waterKind === "lake" && (stocking?.loading
      // (T1910) only a lake with no map of its own yet: its charts would give it one, and the page would move down
      || (depthCharts?.loading && !lakeGetsPinnedMap({ charted: chart !== null, access })))) && (item === null || factsRead.state !== "loading") && hatchesRead.state !== "loading" && streamMap.state !== "loading" && !(item !== null && sheet.state === "loading")
      // (T1535) a lake's map: the lake file and the lake's box are in, so the map's place is held in the first frame shown
      && !(waterKind === "lake" && lakes && (lakes.file === "loading" || lakes.file === "idle")) && !(lakeMap && boxRead.state === "loading"));
  const line = (words: string, testID: string) => <Text testID={testID} style={{ ...TYPE.body, color: palette.ink }}>{words}</Text>;
  const inSection = { alignItems: "center", paddingVertical: 8 } as const;
  // (T1508, owner: "short line below") a lake's runs say that dams are not counted, once: the short line stands for the long sentence in its caption
  const damLine = waterKind === "lake" ? LAKE_RUN_DAM_WORDS.line : null;
  // (T1658, owner 2026-12-22: "yes but add disclaimer to bottom") a lake part's facts are the whole lake's: said over the tiles, and first in the small print under them
  const wholeLake = facts?.whole ? INFO_CARD_WORDS.wholeLake(facts.whole.name) : null;
  const ownCaption = damLine ? withoutDamSentence(answers?.caption) : answers?.caption ?? null;
  const tilesCaption = [wholeLake, ownCaption].filter(Boolean).join(" ") || null;
  const runsBody = runs.problem === "stale" ? line(RUN_WORDS.stale, "info-stale")
    // (T1297) a failed load is a quiet line inside its own section, never the page
    : runs.problem === "failed" ? <ErrorState palette={palette} size="small" message={RUN_WORDS.failed} testID="info-runs-failed"
                                                onRetry={runs.again} retryLabel={NET_WORDS.part.retry} retryTestID="info-runs-retry" />
    : runs.loading || !runs.facts ? <LoadingState palette={palette} size={64} label={RUN_WORDS.loading} style={inSection} />
    : table ? <>
        <RunsTableView table={table} fishImages={fishImages} palette={palette} />
        {damLine && line(damLine, "info-runs-dam")}
      </>
    // (T2212) no run here: said (of every salmon only where no section of the water has one), with the source's credit
    : vm ? <>{line(noRunWords(runs.facts, sheet.state === "ready" ? sheet.value?.sections.map(Number) ?? null : null, vm), "info-none-of-species")}
             <Text testID="runs-credit" style={{ ...TYPE.small, color: palette.sub }}>{vm.credit}</Text></>
    : line(RUN_WORDS.noSpeciesChosen, "info-no-species");   // (T1189 PROPOSAL) never a heading over nothing
  const pageBody = section === null
    ? failed ? <LoadFailed error={failed} what={NET_WORDS.part.water} palette={palette} onRetry={onRetry} />
      : waiting ? <LoadingState palette={palette} size={110} label={WATER_SCREEN_WORDS.loading}
                                style={{ flex: 1, alignItems: "center", justifyContent: "center" }} /> : null
    : null;
  const W = LAKE_INFO_WORDS;
  // the answer tiles are core's (the water's facts); a release with no water facts keeps the lake chart's own figures, drawn as tiles
  const cell = (key: string, question: string, answer: string, sub: string | null): TileCell =>
    ({ key, question, answer, sub, modelled: false, label: INFO_CARD_WORDS.tileLabel(question, answer, sub, false) });
  // (T2123, owner 2026-12-28) the card over the tiles says how far each fish swims up: the tile that says it again is left out
  const swimsSaid = streamMap.state === "ready" && !!streamMap.value?.view.words;
  const base = (answers?.tiles ?? []).filter((t) => t.key !== "seaRun" || !swimsSaid);
  const hasDeep = base.some((t) => t.key === "deep");   // a "How deep?" tile already says the depth and year
  // the Depth chart fold leaves out its own deepest line and year only when the tile says THE SAME figure (the chart's);
  // a tile with a survey's depth is another fact, and the fold keeps the chart's
  const tileIsChart = hasDeep && facts?.lake?.max_depth_source === "chart";
  const chartCells = chart && !hasDeep ? [
    ...(chart.deepest ? [cell("deep", W.deepestShort, chart.deepest, null)] : []),
    ...(chart.year ? [cell("year", W.year, chart.year, null)] : []),
  ] : [];
  const pinned = lakeMap && mapCamera && tiles && sheet.state === "ready" && sheet.value && section !== null;
  // (T2144, "in the Deepest box on every lake with a chart") the way to the scanned charts in words, beside the map's small picture
  const showCharts = () => { openTopic(null); if (desk?.side === "facts") desk.onCharts(); else setChartsAsked((n) => n + 1); };
  const link = charts && pinned ? { words: DEPTH_CHART_WORDS.title, testID: "info-depth-charts", onPress: showCharts } : null;
  const tileCells: readonly TileCell[] = [...chartCells, ...base].map((t) => (link && t.key === "deep" ? { ...t, link } : t));
  // (T1507, owner: "A: pinned at top") one Facts layout for every water: a stream's map is pinned at the top as a lake's is, with no
  // expand button, and the page has no "About this water" block
  const streamPinned = waterKind === "stream" && streamMap.state === "ready" && !!streamMap.value?.view.map && !!tiles && section !== null;
  const splitMap = (pinned || streamPinned) && split;
  // (T1362) on a phone the name is a chip on the map and the title row above it is gone (the wide split keeps its title row; a phone held sideways has no height for one)
  const chipped = !desk && (!!pinned && (sideways || frame !== null)) || (!desk && streamPinned && !wide);
  const depthMap = pinned && (
    <DepthMap key={item} testID="info-depth-map" at={tiles} theme={theme ?? "light"} palette={palette} camera={mapCamera}
              label={chart ? W.map : !charts ? lakeAccessMapLabel(access) : access?.length ? DEPTH_CHART_WORDS.mapToo(lakeAccessMapLabel(access)) : DEPTH_CHART_WORDS.map} charts={charts} chartsAsked={desk?.side === "map" ? desk.charts : chartsAsked} page={pageHeight}
              sections={sheet.value!.sections as readonly SectionKey[]} basemap={basemap} lakes={lakeFeed} access={access}
              box={box} lockTo={mapLock} fill={!!splitMap} low={sideways} height={frame?.height}
              name={chipped ? name ?? "" : null}
              onMap={frame && box ? { box, room: frame.room, maxZoom: PIN_FIT.maxZoom, key: `lake:${item}` } : null} />
  );
  const streamPinMap = streamPinned && (
    <StreamPinnedMap key={item} model={streamMap.value!} tiles={tiles!} theme={theme ?? "light"} palette={palette} basemap={basemap}
                     width={splitMap ? pane.width : phoneWidth} name={chipped ? name ?? "" : null} fill={!!splitMap} low={low || sideways} most={most} paneHeight={pane.height} page={pageHeight} go={desk?.side === "map" ? desk.go : goTo} />
  );
  // (T1629) any lake that gets the pinned map (charted, or uncharted with access marks), not the charted alone: an uncharted lake's Facts page drew without
  // its map's room, then the map came in above the tiles and pushed the page down.
  // (T1506, T1535) a charted lake's map keeps its place from the first frame: only while the lake's box is being read (the pane hold waits for it first, so this is the late case; a read that ends null or fails falls back to the page without a map, never a spinner) a plain box of the map's height stands
  // where it will be, with its loading words, so nothing below it moves when it arrives
  const mapSpace = !desk && !pinned && !streamPinned && !wide && lakeMap && boxRead.state === "loading" && sheet.state === "ready" && section !== null && (
    <View testID="info-depth-map-space" style={{ ...(sideways ? { flex: 1 } : { height: frame?.height ?? DEPTH_MAP_HEIGHT }), backgroundColor: palette.tint, borderBottomWidth: 1, borderBottomColor: palette.line2, justifyContent: "center" }}>
      <LoadingState palette={palette} size={64} label={WATER_SCREEN_WORDS.loading} style={{ alignItems: "center" }} />
    </View>
  );
  const pinMap = desk?.side === "facts" ? null : depthMap || streamPinMap || mapSpace;
  const onMap = desk?.side === "map" ? desk.onMap : null, hasMap = !!pinMap;
  useEffect(() => { onMap?.(hasMap); }, [onMap, hasMap]);
  // (T1629, device run 7) a STREAM's map is not known until its facts and its card are read: `streamMap` is "ready, no card" until it is asked, then "loading".
  // The page drew its tiles first, then the pinned map came in at the top and pushed it down (Fraser River, +34 ms to +116 ms). So, as for a lake's room, nothing
  // is drawn under the map's place until it is known whether the stream gets a map; a read that fails or ends with no map shows the page without one (never a spinner)
  const streamUnknown = waterKind === "stream" && section !== null && !streamPinned && !wide
    && (streamMap.state === "loading" || (item !== null && factsRead.state === "loading"));
  // (T1506) a window onto the browse map under the card is offered and this page's map slot is on a phone: the slot is see-through
  // and the facts' scroll below it has its own ground (the frame lays none)
  const held = !!mapSpace || streamUnknown || (item !== null && sheet.state === "loading");
  const windowed = useFactsWindowClaimed();   // the slot's own `on` (a lake's, or a stream's), not a guess from the store, the pin map and the split
  // (T1910) a page once drawn round a window keeps that shape when the slot stops being one (the depth charts are open): another shape
  // would mount the page again and shut them
  const [shaped, setShaped] = useState(false);
  if (windowed && !shaped) setShaped(true);
  const round = windowed || shaped;
  // in the split the text column is the gutter's (as the Map tab's bar): no inset of the view's own
  const Inset = splitMap && wide ? View : WaterInset;
  // (T1535) test bed only: each step of this Facts open, once per mount, as it is first true
  const stamped = useRef<Set<string>>(new Set());
  const stamp = (ev: string, yes: unknown, more?: Record<string, unknown>) => {
    if (yes && openProbe.on() && !stamped.current.has(ev)) { stamped.current.add(ev); openProbe.stamp(ev, more); }
  };
  stamp("render", true, { item });
  stamp("sheet", sheet.state === "ready");
  stamp("store", !!store.value);
  stamp("section", section !== null);
  stamp("facts", factsRead.state !== "loading", { state: factsRead.state });
  stamp("lakes", !!lakes?.facts);
  stamp("box", !!box);
  stamp("pinned", !!pinned);
  // (T1578) test bed only: the commit with the map pinned, and the frame that drew it (a slow first open: before or after the commit)
  const pinnedNow = !!pinned || !!streamPinned;
  useEffect(() => {
    if (!pinnedNow || !openProbe.on() || stamped.current.has("pinned-committed")) return;
    stamped.current.add("pinned-committed");
    openProbe.stamp("pinned-committed");
    openProbe.stampOnFrame("pinned-drawn");
  }, [pinnedNow]);
  // (T2197) THE PAGE'S SUBJECTS, a card each, in their order (`info/FactsPage.tsx`): a new one is one more entry here
  const F = FACTS_CARD_WORDS, topics: FactsTopic[] = [], river = streamMap.state === "ready" ? streamMap.value ?? null : null;
  if (section !== null && !held) {
    const cells = tileCells.map((t) => quickCell(t, waterKind));
    const chartRows = chart && (
      <View testID="info-depth">
        {chart.deepest && !tileIsChart && <InfoRow testID="info-depth-deepest" label={W.deepest} value={chart.deepest} palette={palette} />}
        {chart.year && !tileIsChart && <InfoRow testID="info-depth-year" label={W.year} value={chart.year} palette={palette} />}
        {chart.units && <InfoRow testID="info-depth-units" label={W.units} value={chart.units} palette={palette} />}
        <Text style={{ ...TYPE.small, color: palette.sub }}>{W.note}</Text>
        {onShowOnMap && box && <InfoLink testID="info-show-on-map" kind="external" label={W.showOnMap} hint={W.showOnMapHint} palette={palette} onPress={() => onShowOnMap(box)} />}
      </View>
    );
    const caption = tilesCaption && <Text testID="info-tiles-caption" style={{ ...TYPE.small, color: palette.sub }}>{tilesCaption}</Text>;
    // what is known of a figure beside its number, and the way to the charts, is in the fold: a water with no more facts than that has the fold for them
    const fold = more ?? (chartRows || cells.some((c) => c.sub || c.link || c.whole !== c.answer) ? { title: INFO_CARD_WORDS.more.title(infoNoun(waterKind, facts?.stream ?? null)), summary: "", rows: [] } : null);
    if (cells.length > 0 || fold || caption) topics.push({ key: "quick", title: null, body: null, card: (
      <>
        {wholeLake && <Text testID="info-whole-lake" style={{ ...TYPE.body, color: palette.ink }}>{wholeLake}</Text>}
        {cells.length > 0 && <WaterFigures cells={cells} palette={palette} />}
        {fold ? <MoreAboutFold fold={fold} palette={palette}>{cells.length > 0 && <WholeFigures cells={cells} palette={palette} />}{chartRows}{caption}</MoreAboutFold> : caption}
      </>
    ) });
    if (river) topics.push({ key: "river", title: null, bare: true, body: null, card: (
      <RiverCard view={river.view} line={riverLine(facts ?? null, river.view)} theme={theme ?? "light"} palette={palette}
                 onGo={desk?.side === "facts" ? desk.onGo : streamPinned && !low ? (n) => setGoTo((g) => ({ n, tick: (g?.tick ?? 0) + 1 })) : null} />
    ) });
    const some = !!table && table.fish.length > 0, answer = doubt ? { big: doubt.brief, sub: null } : runsAnswer(table);
    // (T2197) a build with no run timing has no such card: the page that Google reads would say "not available"
    if (offered) topics.push({ key: "runs", title: F.runs, said: [answer.big, answer.sub].filter(Boolean).join(", "),
      // no table: why, with the way to ask again
      card: some && !doubt ? <RunsFace table={table} fishImages={fishImages} palette={palette} /> : table ? <Text testID="info-runs-brief" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{answer.big}</Text> : runsBody,
      body: some ? <>{doubt && line(doubt.why, "info-runs-doubt")}{runsBody}</> : null });
    const stock = stocked && stockRows ? stockYears(stockRows, today, units) : null;
    if (stocked && stock && stockRows) topics.push({ key: "stocked", title: STOCKING_WORDS.title, cards: true,
      said: [`${F.stocked}: ${stock.ago}`, stocked.lastLines.map((l) => l.short).join("; "), stocked.note].filter(Boolean).join(". "),
      card: <StockFace stocked={stocked} ago={stock.ago} rows={stockRows} today={today} fishImages={fishImages} palette={palette} />,
      body: <StockingBody stock={stock} rows={stockRows} today={today} note={stocked.note} source={stocked.source} palette={palette}
                          alert={wholeItem && wholeName && stocking?.feed ? { item: wholeItem, name: wholeName, feed: stocking.feed } : null} /> });
    // (T2172) what hatches through the year
    const hatches = hatchesRead.state === "ready" ? hatchesRead.value ?? null : null;
    if (hatches) topics.push({ key: "hatch", title: HATCH_WORDS.title, aside: isPrerendering() ? null : hatchCard(hatches, hatchDay).aside, said: isPrerendering() ? undefined : hatchCard(hatches, hatchDay).label, card: <HatchFace hatches={hatches} today={today} palette={palette} />,
      body: <HatchBody hatches={hatches} day={hatchDay} palette={palette} /> });
    if (fish) topics.push({ key: "fish", title: F.fish, aside: fish.lastSeen, body: null,
      card: <FishHere fish={fish} fishImages={fishImages} palette={palette} source={source} item={item} section={section} part={part} loader={loader} /> });
  }
  // a subject's page over the facts: what is under it takes no focus and is not read out; shut, the keyboard is back on its tile
  const opened = topicKey !== null ? topics.find((t) => t.key === topicKey && t.body !== null) ?? null : null, covered = opened !== null;
  useInert(under, covered);
  useGiveBack(covered);
  const factsPane = (
      <PageScroll {...place} testID="water-info" style={{ backgroundColor: palette.tint, ...(splitMap ? { flex: 1 } : {}) }} contentContainerStyle={{ flexGrow: 1 }}>
        {low && pinMap}
        {/* the frame's own gutter (`WaterInset`): a view never sets one (tools/water-frame.test.ts) */}
        <Inset style={{ paddingTop: 12, paddingBottom: 32, gap: 12 }}>
          {pageBody}
          {/* (T1629) while the map's room is a guess (its height is the lake's shape, known with its box) nothing is drawn under it: the tiles drawn
              there stood in the room's place, then moved down when the real height came (device run 2, +33 ms to +66 ms); and the same until the water's sheet
              says what it is (a lake or not: whether a room is held at all) */}
          {(held || (section === null && waiting && !failed)) && <OfflineWait palette={palette} />}
          {!held && <>
          {/* (W46) a water-facts file that could not be read is said, never a card quietly missing its tiles */}
          {section !== null && factsRead.state === "failed" && (
            <ErrorState palette={palette} size="small" testID="info-facts-failed" onRetry={() => { askFacts.again(); if (desk?.side === "facts") desk.onAgain(); }} retryLabel={NET_WORDS.part.retry} retryTestID="info-facts-retry"
                        // (T1682) a lost connection is no error in the app
                        message={isEnvironment(factsRead.error) ? NET_WORDS.part.failed(NET_WORDS.part.facts) : INFO_CARD_WORDS.factsFailed} />
          )}
          {/* a read that failed is said, never a page quietly missing its tile */}
          {section !== null && streamMap.state === "failed" && (
            <ErrorState palette={palette} size="small" message={INFO_MAP_WORDS.streamFailed} testID="stream-map-failed"
                        onRetry={() => { askStream.again(); if (desk?.side === "facts") desk.onAgain(); }} retryLabel={NET_WORDS.part.retry} retryTestID="stream-map-retry" />
          )}
          {section !== null && hatchesRead.state === "failed" && (
            <ErrorState palette={palette} size="small" message={NET_WORDS.part.failed(HATCH_WORDS.what)} testID="info-hatch-failed"
                        onRetry={askHatches.again} retryLabel={NET_WORDS.part.retry} retryTestID="info-hatch-retry" />
          )}
          {/* (T2211) whether this lake is stocked is not known */}
          {waterKind === "lake" && stocking?.lost && (
            <ErrorState palette={palette} size="small" message={NET_WORDS.part.failed(NET_WORDS.part.stocked)} testID="info-stocked-failed"
                        onRetry={stocking.again} retryLabel={NET_WORDS.part.retry} retryTestID="info-stocked-retry" />
          )}
          {/* the lake's depth file is being read, could not be read, or holds a chart with no lines: said, as before */}
          {section !== null && !chart && depth && (
            <View testID="info-depth" style={{ gap: 4 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{depth.title}</Text>
              {depth.state === "failed"
                ? <ErrorState palette={palette} size="small" message={depth.line} testID="info-depth-failed"
                              onRetry={lakes?.again} retryLabel={NET_WORDS.part.retry} retryTestID="info-depth-retry" />
                : <Text testID={`info-depth-${depth.state}`} style={{ ...TYPE.small, color: palette.sub }}>{depth.line}</Text>}
            </View>
          )}
          {topics.length > 0 && <FactsCards topics={topics} palette={palette} onOpen={(key) => openTopic(key)} />}
          {/* (T1364) the same link as the Conditions and Map views', through the same menu function; the report names the Info tab */}
          <WaterReportLink where={waterReportWhere({ view: "info", water: item, place: name })} palette={palette} testID="report-link-water-info" />
          </>}
        </Inset>
      </PageScroll>
  );
  const page = sideways && pinMap ? <SidewaysSplit palette={palette} testID="water-info-sideways" text={factsPane} map={pinMap} /> : splitMap ? (
    // (T1366) the Map tab's own split, by the same pieces: the text column (420) on the left, the bordered map on the right
    <WaterSplit palette={palette} testID="water-info-split" text={factsPane} map={pinMap} />
  ) : (
    <View style={{ flex: 1 }} pointerEvents={windowed ? "box-none" : undefined} onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}>
      {/* (T1297, owner 2026-11-29: "pinned to top for lakes ... only needed for lakes with charts") the map stays; the facts scroll under it; (T1817) not in a low window, where it took all the room */}
      {!low && pinMap}
      {/* (T1506) the slot is a window onto the browse map: the swipe between views is the facts' own, not over the window (the map pans there) */}
      {round && bodySwipe ? <ViewSwipe swipe={bodySwipe} testId="view-swipe-info">{factsPane}</ViewSwipe> : factsPane}
    </View>
  );
  if (mapOnly) return pinMap ? <View testID="desk-facts-map" style={{ flex: 1 }}>{pinMap}</View> : null;
  // (T1152) on the website, the tab this page came with, until this one has read its facts and knows its map (`held`: it draws no card before)
  const kept = !failed && (waiting || held || factsRead.state === "loading") ? came : null;
  return (
    <WaterFrame palette={palette} face="info" name={name} title={chipped ? undefined : <WaterTitle name={name} palette={palette} />}>
      {/* (T1506) as every layer over the window onto the browse map, it lets the map's touches through */}
      {kept ? <>{kept}<OfflineWait palette={palette} /></> : <View ref={under} collapsable={false} pointerEvents={windowed ? "box-none" : undefined} style={{ flex: 1 }} accessibilityElementsHidden={covered} importantForAccessibility={covered ? "no-hide-descendants" : "auto"}>
        {bodySwipe && !round ? <ViewSwipe swipe={bodySwipe} testId="view-swipe-info">{page}</ViewSwipe> : page}
      </View>}
      {opened && <TopicPage topic={opened} palette={palette} onBack={() => openTopic(null)} />}
    </WaterFrame>
  );
}

export function WaterMap({ source, item, tapSid = null, loader = null, palette, children }: {
  source: WaterSource; item: ItemId | null; palette: Palette;
  /** (T1545) an unnamed reach's section (item null): its name is the store's ("Unnamed stream · Region 1"), as the other views title it */
  tapSid?: SectionId | null; loader?: ReleaseLoader | null;
  /** The map. */
  children: React.ReactNode;
}) {
  const sheet = useWater(source, item);
  const store = useRegsStore(loader);
  const unnamed = useUnnamedName(store.value ?? null, item, tapSid);
  const name = (sheet.state === "ready" ? sheet.value?.name ?? null : null) ?? (unnamed.value ?? null);
  // the canvas goes full-bleed under the frame's header (the one difference the frame allows); the name row stays on it.
  // (T752) from the tablet breakpoint up it is a split inside the column instead: text left, map right
  const split = useWaterMapSplit();
  const report = <WaterReportLink where={waterReportWhere({ view: "map", water: item, place: name })} palette={palette}
                                  testID="report-link-water-map" />;
  return (
    <WaterFrame palette={palette} face="regulations" name={name} title={<WaterTitle name={name} palette={palette} />} bleed={!split}>
      {/* (T342) the map and its chrome are never selectable text */}
      <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {/* (T752, T979) the report link is drawn by the map's bar: the text column in a split, the bar's foot on a phone (`SplitReportContext`) */}
        <SplitReportContext.Provider value={report}><Selectable on={false}>{children}</Selectable></SplitReportContext.Provider>
      </View>
      </View>
    </WaterFrame>
  );
}

/**
 * (T1630) THE WATER'S MAP AS THE DESK SPLIT'S PANE: the map with no frame of its own (the card beside it has the header and the name),
 * still with what `WaterMap` gives its map: the report link in the bar's foot and no selectable text over the canvas.
 */
export function WaterMapBare({ source, item, tapSid = null, loader = null, palette, children }: ComponentProps<typeof WaterMap>) {
  const sheet = useWater(source, item);
  const store = useRegsStore(loader);
  const unnamed = useUnnamedName(store.value ?? null, item, tapSid);
  const name = (sheet.state === "ready" ? sheet.value?.name ?? null : null) ?? (unnamed.value ?? null);
  const report = <WaterReportLink where={waterReportWhere({ view: "map", water: item, place: name })} palette={palette}
                                  testID="report-link-water-map" />;
  return (
    <View style={{ flex: 1 }}>
      <SplitReportContext.Provider value={report}><Selectable on={false}>{children}</Selectable></SplitReportContext.Provider>
    </View>
  );
}
