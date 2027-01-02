/**
 * One water's Regulations view, drawn inside the water frame (T44 `WaterFrame`: the back, the view strip and the name
 * row are the frame's, at the same place on every view; this view sets no gutter, width or header of its own).
 *
 * THE REGULATIONS VIEW OF A WATER, one of three (Regulations · Conditions · Map — the strip in the header, and a
 * sideways swipe, move between them; the Shell draws the other two). It used to carry a door to the conditions ("and
 * the conditions: what the water is doing", opening the water's FIRST reach): the strip is that door now, and it opens
 * the reach the reader tapped, not `sections[0]`.
 *
 * THE REGULATIONS (T21): the store answers for the tapped part on THE ONE DAY (`useRegsStore` → `useRegsTarget` →
 * `useRegulations` → `useRegsPage`, @app/ui), and `RegsScreen` (T23/T29) draws the page under the frame's header: the
 * regs header fixed above ONE scroll of the four tab sections — What you can keep, Gear, Methods, Licence (T21, T34, T35;
 * the Licence tab's angler is `useAnglerProfile`'s, D8 a) — the pin bar over it. With no release loader (a test that
 * mounts the screen alone; the app always has one), while the store loads, or when it cannot answer, the view draws the
 * name row under the frame's header, then the spinner / why ("Regulations unavailable: …", never a blank).
 *
 * AN UNNAMED REACH (T53, `item` null): the same view, answered by the tapped section (`RegsTarget` kind "section" —
 * the store's region base plus whatever override reaches it, as the pipeline answered it). Its name is the store's
 * ("Unnamed stream · Region 1"), and the header's label slot names the water it flows into when the flow pointers reach
 * one ("Tributary of Eve River": `useDownstreamWater`, worded by core). No water sheet is read for it.
 *
 * Every value here arrived from a hook in @app/ui (rule 25). NO CONDITIONS HOOK RUNS HERE: a number on this view
 * would be a second, poorer copy of the Conditions view one swipe away (AGENTS rule 23).
 */
import { ErrorState } from "./ErrorState";
import { LoadFailed } from "./LoadFailed";
import { useContext, useEffect, useMemo, useState } from "react";
import { ScrollView } from "react-native";
import { NET_WORDS, inSeasonGap, inSeasonOldAt, INSEASON_URL, asOfLine, closeForFinfish, closedWithSalmon, dayRange, gearIfFished, gearTabsFor, imperialDeep, licenceIfFished, licenceTabFor, regsLapsedNote, drawnRegsOf, regsSourcesOf, withDrawnSources, salmonBookHours, salmonBookSourcesOf, salmonShowsDfo, salmonWithPdf, troutSourcesOf, waterPagesOf, salmonGlance, salmonStampsFor, salmonStripOf, WATER_BACK, WATER_SCREEN_WORDS, WORDS, type RegsTarget, bcNow, now as clockNow, NO_ACCESS_DRAW } from "@app/core";
import { openProbe, type ItemId, type WaterSource, type SectionId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { checkFeedsNow, InSeasonContext, regsDay, useAccessNotices, usePlaceChips, useNearbyWaters, useInSeasonBanners, useInSeasonOtherDay, useReleaseLines, useAnglerProfile, useDownstreamWater, useLayoutClass, useRegsPage, useRegsStore,
         useFinfishClosure, useFinfishHold, useSalmonAhead, useSalmonCard, useSalmonHold, useAskAgain, useRetried, usePageSubject,
         useDaylight, useFrameView, useCreekInSeasonPage, useInSeasonPage, useMapEntries, useRegsTarget, useRegulations, useSunLine, useUnits, useWater, type LatLon, type RegsStart } from "@app/ui";
import { LoadingState, useDelayedShow } from "./LoadingState";
import { ViewSwipe, WaterViewsContext } from "./ViewSwipe";
import type { FishImages } from "./regs/types";
import { DaySheet } from "./regs/DaySheet";
import { NearbyWaters } from "./regs/NearbyWaters";
import { RegsScreen } from "./regs/RegsScreen";
import { regsScrollItem, regsScrollKey } from "./regs/scrollMemory";
import { SalmonCard } from "./regs/SalmonCard";
import { GearTab } from "./regs/GearTab";
import { LicenceTab } from "./regs/LicenceTab";
import { MethodsTab } from "./regs/MethodsTab";
import { openBook } from "./regs/openBook";
import { PartPending, RegsWaiting } from "./regs/NetWaiting";
import { WATER_GONE_WORDS } from "@app/core";
import { SPACE, type Palette } from "./theme";
import { WaterFrame, WaterInset, WaterTitle } from "./WaterFrame";
import { usePaneReady } from "./shell/paneReveal";

/** Why the page says the regulations are unavailable when no release loader was handed in. */

/**
 * (T254) THE VIEW, REMOUNTED TO TRY AGAIN: a page that failed on a dead line (not a refusal: the loader forgets a failed
 * fetch) is asked again when the reader presses Try again, and by itself when the device comes back online.
 */
export function WaterScreen(p: Parameters<typeof WaterScreenBody>[0]) {
  const [n, setN] = useState(0);
  return <WaterScreenBody key={n} {...p} onRetry={() => setN((x) => x + 1)} />;
}

function WaterScreenBody({ source, item, palette, onBack, onRetry,
                              loader = null, day = null, onDay, section = null, part = null, at = null, fishImages,
                              start = null, onStarted, glance = false, onOpenWater }: {
  /** The water; null for an unnamed reach (T53), which `section` then names — its regulations are that section's. */
  source: WaterSource; item: ItemId | null;
  /**
   * T01: everything the Regulations page reads (T21 draws it: `useRegsStore(loader)` opens the store on the first water).
   *
   * The release loader (P11): the page's water / regs-<region> / regs-sid files come through it (`app/MAP.md`), never
   * a `/regs.sqlite` of their own. null on the dev-bundle path, which holds no regulations.
   */
  loader?: ReleaseLoader | null;
  /** THE ONE DAY: the map's day (null = today). The page's date pill moves it for the map too (D7). */
  day?: Date | null;
  onDay?: (d: Date | null) => void;
  /** The section the reader tapped to open this water (null: from search, a list or a flow) — picks the part (T09). */
  section?: SectionId | null;
  /** The part the water was opened at (a flow into it names one), else null. */
  part?: number | null;
  /** (T382) the frame's tapped point, else null: where the page's sunrise and sunset are for (else the water's point). */
  at?: LatLon | null;
  palette: Palette; onBack?: () => void;
  /**
   * The fish pictures by species code (T20), for the regulations panel (the app registers the assets; T21 draws them).
   */
  fishImages?: FishImages;
  /** (T38) the hatch sheet's two drawings, registered by the app. */
  /** (T41) where the page starts (the web start link, a test affordance), handed on to the page once */
  start?: RegsStart | null;
  onStarted?: (spent: RegsStart) => void;
  /** (T221, a try) the Keep tab's at-a-glance table: the quota groups and Salmon folded into the species list. */
  glance?: boolean;
  /** (T1152) another water, from the box of nearby ones; absent (a screen drawn alone): no box */
  onOpenWater?: (item: ItemId, part: number) => void;
  /** (T254) ask the whole page again (the wrapper remounts it) */
  onRetry?: () => void;
}) {
  const sheet = useWater(source, item);
  // THE REGULATIONS: the store, the part (the one the frame names, else the tapped section's — T369: the same reading
  // of a frame `useFrameView` makes, `targetFor`), the day's inputs, the page
  const store = useRegsStore(loader);
  const found = useRegsTarget(store.value ?? null, item, part === null ? section : null);
  const target: RegsTarget | null = useMemo(
    () => (part !== null && item !== null ? { kind: "part", item, partIx: part } : found.value ?? null), [part, item, found.value]);
  const inputs = useRegulations(store.value ?? null, target, day);
  const [who, setWho] = useAnglerProfile();
  const d = regsDay(day);
  // (T53) an unnamed reach: the named water down its flow, for the header's "Tributary of …" (none for a named water)
  const down = useDownstreamWater(source, item, section);
  // (T382) the chosen day's sunrise and sunset at the water (the tapped point, else the water's own)
  const sunDay = { y: d.calendarYear, m: d.day.month, d: d.day.day };
  // (T584, T580 F5) the frame's own point (`useFrameView`: the tap, else the part's middle), so a step, a search and a reload
  // of one part say the same sunrise as a tap on it; the water's own point only where the frame has none
  const fv = useFrameView(store.value ?? null, { item, part, tapSid: section, at });
  const sunAt = fv.value?.here ?? at;
  const sun = useSunLine(source, item, sunAt, sunDay);
  const daylight = useDaylight(source, item, sunAt, sunDay);   // (T473) the hours a daylight-only closure leaves open
  // (T517) the header and the Parts sheet name a part as the water's map does: the same group, the same live salmon
  // (T1140) and name the part: the page waits for the water's parts to be read (`settled`), so no part's
  // answer is drawn before its parts are read (never for the salmon: like stretches join when it lands, as the Map's do)
  const mapRead = useMapEntries(loader, store.value ?? null, item);
  const entries = mapRead.entries;
  const regs = useRegsPage(inputs.value ?? null, who, d.today, down.value?.name ?? null, entries?.names ?? null,
                           entries?.places ?? null);
  const waterPages = useMemo(() => (inputs.value ? waterPagesOf(inputs.value) : []), [inputs.value]);   // (T474, T991: in the Source row)
  const regsError = store.error ?? found.error ?? inputs.error;
  // (T257) the waits, on the one timing: no spinner for a quick load, and one shown stays up its short hold
  const sheetWait = useDelayedShow(item !== null && sheet.state === "loading");
  // (T54, T147, T367) the access notices: the no-access banner and the gentle note; (T387) THE PART'S — asked by the
  // page's subject (its part; an unnamed reach's section), never the tapped section, so every tap on a part says the same
  const pageItem = inputs.value?.item ?? null;
  const subject = usePageSubject(inputs.value ?? null);
  const access = useAccessNotices(loader, store.value ?? null, subject, entries);
  const nearby = useNearbyWaters(source, onOpenWater && pageItem ? pageItem.id as ItemId : null, inputs.value?.partIx ?? 0);
  // (T1191, owner P3) the page's place chips, after the access tags: the same entry the tags are of
  const placeChips = usePlaceChips(source, inputs.value ?? null, entries);
  // (T211) the Salmon card: DFO's salmon for (T387) the page's part, on THE day — the same card for every tap on it
  // (T692, owner 2026-11-12 "tidal card only") a TIDAL page asks no salmon: DFO's tidal rules are not in this feed, so the
  // card and bar read "Closed" over the tidal card for a water DFO does not list
  // (T1671) nor does a part outside B.C.: "closed unless DFO opens it" speaks of B.C. water only
  const noSalmonPage = regs?.status === "tidal" || regs?.status === "outside";
  const salmonPage = useMemo(() => (subject && !noSalmonPage ? { subject, akey: inputs.value?.key?.akey ?? null } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the page's identity
    [subject, inputs.value?.key?.akey, noSalmonPage]);
  // (T254) a failed Salmon card is asked again on Try again, and when the line comes back; (T2010) and by itself, as DFO's closures are
  // (T1972): on a weak line the device never goes offline, and "could not load the salmon rules" stood over a file that had come since
  const salmonAsk = useAskAgain();
  const salmon = useSalmonCard(loader, store.value ?? null, salmonPage, day, salmonAsk.n);
  /** no answer since a failure, also while it is asked again, so the line does not come and go with every try */
  const salmonLost = useRetried(salmonAsk, salmon.state, `${item}:${inputs.value?.partIx ?? ""}:${inputs.value?.key?.akey ?? ""}`);
  // (T1031 item 3) the card's book closures linked to their PDF pages by the store's one printed → PDF map. The page (and
  // so the card) is drawn only over its inputs: with none there is no page, never a card with unlinked pages
  const salmonShown = useMemo(() => (salmon.value && inputs.value ? salmonWithPdf(salmon.value, inputs.value.statics.pdfPages) : null),
    [salmon.value, inputs.value]);
  // (T254) a release that ships salmon draws a card on every page: until it is in, its place says why
  const salmonExpected = !!loader?.manifest?.files?.salmon && !noSalmonPage;
  // (T1049 cold start) the card is expected and still on its way (its feed): the pane waits for it, and so does a start link
  const salmonComing = salmonExpected && !salmonLost && salmon.state === "loading";
  // (T1413 / T1052 leftover, owner 2026-12-11 "Hold the wait") a page the card may still make one block keeps its loading wait
  // until the card is in (bounded, ui `useSalmonHold`): a step to another part or day never says the closure twice, then merges
  const salmonHold = useSalmonHold(regs ?? null, inputs.value?.rules ?? null, salmonComing);
  // (T1747) DFO's closure of all fishing, from the salmon files alone; a page open by the book waits for it (bounded)
  // of the day the page in hand is about: for one frame after a step to another day that is still the last day's page
  const of = inputs.value;
  const closure = useFinfishClosure(salmonExpected ? loader : null, store.value ?? null, salmonPage,
                                    of ? new Date(of.calendarYear, of.day.month - 1, of.day.day, 12) : day);
  useSalmonAhead(salmonExpected ? loader : null, store.value ?? null, target);
  const finfishHold = useFinfishHold(regs ?? null, closure);
  const regsWait = useDelayedShow(!!loader && !regsError && (!regs || !mapRead.settled || salmonHold || finfishHold));
  // (T230) the provincial in-season changes matched to this water / part, in effect on THE day (informational)
  // (T517) the page covers the map entry holding its part (`inSeasonPageOf`)
  // (T1782) an unnamed creek's page: the named water it runs into, for the notices that are on tributaries too
  const creekPage = useCreekInSeasonPage(store.value ?? null, source, subject?.kind === "section" ? subject.sid : null, inputs.value?.key?.kind ?? null);
  const waterPage = useInSeasonPage(pageItem, inputs.value?.partIx ?? null, entries);
  const inSeasonPage = waterPage ?? creekPage;
  // (T520) where each lands: core's `inSeasonCover` over the water's section lines (read only for a part-covering change)
  const inSeasonLines = useReleaseLines(loader ?? null);
  const { banners: inSeason, pending: inSeasonComing } = useInSeasonBanners(store.value ?? null, inSeasonLines, inSeasonPage, day);
  const otherDay = useInSeasonOtherDay(inSeasonPage, day);   // (T1967)
  // (T236) the page's foot: how current the regulations, the salmon feed and the in-season changes are
  const inSeasonNow = useContext(InSeasonContext), inSeasonData = inSeasonNow.data, inSeasonWant = inSeasonGap(inSeasonNow), inSeasonAt = inSeasonData?.feed.fetchedAt ?? null;
  const inSeasonOld = inSeasonOldAt(inSeasonNow, clockNow());   // (T2095)
  const units = useUnits();   // (T1945, T1948) what is built beside the page says feet and inches as the page does
  // (T227) the day's book gear as if open, for a day only salmon may be fished (core `gearIfFished`)
  const gearAnyway = useMemo(() => (inputs.value ? gearIfFished(inputs.value, d.today, units) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the inputs, the day and the units
    [inputs.value, d.today.month, d.today.day, units]);
  // (T670 G5) the open day's Licence tab, for a day game fish are closed and salmon is not (core `licenceTabFor`)
  const licenceAnyway = useMemo(() => (inputs.value ? licenceIfFished(inputs.value, who, d.today, units) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the inputs, the day, the angler and the units
    [inputs.value, d.today.month, d.today.day, who, units]);
  // THE SHOWN PAGE: (T796 A6) a DFO "Finfish closure" on the page's stretch that day closes the whole page, trout included
  // (core); (T227) DFO's salmon year under the provincial bar, at the top (none where DFO has no salmon rules here); (T227,
  // owner 2026-10-28) Gear / Methods state no closure: shown only where game fish or salmon may be fished, and on a day only
  // salmon may be, the day's gear "if fished" (the Licence tab likewise); (T991 round 3, #63 review) the page's Source row:
  // every synopsis page those DRAWN tabs cite, the in-season changes and DFO where the page shows them
  const shown = useMemo(() => {
    if (!regs || !inputs.value) return null;
    // (T1052) a water one closure shuts to all fishing, salmon too, all year: the closed banner says it once, for both
    // (T2016) both write words from the raw rules and DFO's text, after the page got its feet and inches: theirs are added here
    const page = imperialDeep(closedWithSalmon(closeForFinfish(regs, closure.words ?? salmon.value?.finfish ?? [], closure.year ?? salmon.value?.finfishYear, closure.checked), salmonShown, inputs.value.rules), units);
    const salmonStrip = salmon.value ? salmonStripOf(salmon.value, page.keep.strip) : null;
    const tabs = gearTabsFor(page, gearAnyway, salmonStrip, salmon.value ?? null);
    const licence = licenceTabFor(page, licenceAnyway, salmonStrip);
    // (T1031 item 3) the trout table's Source line, drawn on the Keep tab, and the salmon card's book closures: drawn lines
    // (T1052: not drawn where the closed banner says them; its chain cites the same rules)
    const trout = page.keep.trout?.kind === "table" ? troutSourcesOf(page) : null;
    const salmonBook = page.keep.banner?.salmon ? [] : salmonShown?.book ?? [];
    const lines = [...(trout ? [trout] : []), ...salmonBook.map(salmonBookSourcesOf)];
    const drawn = drawnRegsOf(page, tabs, licence, lines);
    const sources = regsSourcesOf(drawn,
      { waterPages, inSeason: inSeason.length > 0, dfo: salmonShowsDfo(salmonStrip, glance && !!salmon.value), rules: inputs.value.rules });
    // (T1036) the every-source sheet ("All sources ›") lists the rules those same drawn tabs cite (core `withDrawnSources`)
    return { page: { ...page, sheet: withDrawnSources(page, drawn, inputs.value.rules, units, salmonBook, salmonShown) }, salmonStrip, tabs, licence, sources, trout };
  }, [regs, inputs.value, salmon.value, closure.words, closure.year, closure.checked, salmonShown, gearAnyway, licenceAnyway, waterPages, inSeason.length, glance, units]);
  // (T45) how much room the window gives (the app shell's width; never read here): the page arranges itself for it
  const layout = useLayoutClass();
  // the sideways swipe between the water's views, anywhere on this one (see WaterViews: inside the ScrollView)
  const views = useContext(WaterViewsContext);
  const swipe = views?.bodySwipe ?? null;
  /*
   * (T49) "WHICH DAY?" — the date pill's sheet, the same `DaySheet` the map's calendar button opens, on THE day. Kept
   * HERE, not in `RegsScreen`: a new day reloads the page, so the page draws its loading frame and then remounts on the
   * next day's answer — a sheet inside it closed under the reader at every step. Here it stays open across the reload
   * (drawn beside whichever frame is up), and back closes it first (a `<Sheet>`).
   */
  const [dayOpen, setDayOpen] = useState(false);
  const daySheet = loader && (
    <DaySheet open={dayOpen} onClose={() => setDayOpen(false)} palette={palette} day={day} onDay={(x) => onDay?.(x)} anchor="regs-date"
              // the same days the map's date sheet offers: this calendar year, cut at the release's last day
              range={dayRange(bcNow(), loader.manifest?.regulations?.valid_until ?? null)} />
  );

  // (T286) the open probe (test bed only): when each stage first arrives, and when the page is drawn
  const drawn = !(item !== null && (sheet.state !== "ready" || sheetWait.pending || !sheet.value))
    && !!loader && !!regs && !regsError && !regsWait.pending;
  if (openProbe.on()) {
    openProbe.mark("screen");
    if (sheet.state === "ready") openProbe.mark("sheet");
    if (store.value) openProbe.mark("store");
    if (found.value) openProbe.mark("target");
    if (inputs.value) openProbe.mark("inputs");
    if (regs) openProbe.mark("page");
    if (sheetWait.shown || regsWait.shown) openProbe.mark("spinner");
    if (salmon.state !== "loading") openProbe.mark("salmon");
    if (access.state !== "loading") openProbe.mark("access");
  }
  useEffect(() => { openProbe.mark("shell"); }, []);
  // (T498) DRAWN WHOLE: the page with its Salmon card (or the card's failed face) and its access notices in, or the
  // why it cannot be drawn — what the Shell waits for before it shows a pane opened over the map (`shell/paneReveal.ts`)
  const failedWhole = (item !== null && sheet.state === "failed") || !loader || !!regsError;
  usePaneReady(failedWhole
    || (drawn && access.state !== "loading" && !salmonComing));
  useEffect(() => {
    if (!drawn || !openProbe.on()) return;
    openProbe.mark("commit");
    openProbe.endOnFrame("frame");
  }, [drawn]);

  // EVERY STATE IS DRAWN IN THE WATER FRAME (T44): the header (back, the view strip) and the name row sit where they sit
  // on the Conditions and Map views; this view draws only its content.
  const frame = (name: string | null, body: React.ReactNode, ownTitle = false) => (
    <WaterFrame palette={palette} face="regulations" onBack={onBack} backLabel={WATER_BACK} name={name}
                title={ownTitle ? null : <WaterTitle name={name} palette={palette} />}>{body}</WaterFrame>
  );

  // an unnamed reach has no water sheet: its name is the store's, on the page
  if (item !== null && (sheet.state === "loading" || sheetWait.pending)) {
    return frame(null, (
      <LoadingState palette={palette} size={110} label={WATER_SCREEN_WORDS.loading} shown={sheetWait.shown}
                    style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <RegsWaiting palette={palette} />
      </LoadingState>
    ));
  }
  if (item !== null && (sheet.state === "failed" || !sheet.value)) {
    return frame(null, (
      <WaterInset style={{ paddingTop: SPACE.s4 }}>
        {/* (T254) a dead line: ask again (and by itself when the device comes back online) */}
        {sheet.state === "failed"
          ? <LoadFailed error={sheet.error} what={NET_WORDS.part.water} palette={palette} onRetry={onRetry} retryTestID="regs-retry" />
          : <ErrorState palette={palette} size="body" message={WATER_GONE_WORDS.title} />}
      </WaterInset>
    ));
  }

  const s = sheet.value;   // null only for an unnamed reach

  // THE REGULATIONS PAGE (T23): the regs header (its name row is the frame's WaterTitle) fixed above ONE scroll
  if (loader && regs && shown && !regsError && !regsWait.pending) {
    const { page, salmonStrip, tabs, licence, sources, trout } = shown;
    return (
      <>
      {frame(page.header.name, (
      // another water is another page: its place is gone back to once per page made, so the scroller of the water left is never its own
      <RegsScreen key={regsScrollItem(regsScrollKey(item, part, section))} page={page} palette={palette} images={fishImages} onDate={() => setDayOpen(true)} layout={layout} sun={sun} daylight={daylight} sources={sources} troutSources={trout}
                  start={start} onStarted={onStarted} scrollKey={regsScrollKey(item, part, section)}
                  // (T1049 cold start) the salmon card above the sections still on its way: a start link waits for it to land
                  // (T1049 review) and the page's in-season notices, drawn first on the page, still on their way
                  coming={salmonComing || inSeasonComing}
                  nearby={nearby && onOpenWater && <NearbyWaters near={nearby} palette={palette} onOpen={onOpenWater} />}
                  // (T1140) the header's line to the other parts: the water's Map, its list of parts open
                  onParts={views?.onParts}
                  // past the release's last day in force, the page leads with core's out-of-date sentence (none unstamped)
                  lapsed={regsLapsedNote(loader.manifest?.regulations?.valid_until, clockNow())}
                  // (T54, T367) the access notices: pinned strips under the header
                  access={access.value ?? NO_ACCESS_DRAW}
                  placeChips={placeChips.value ?? undefined}
                  inSeason={inSeason} inSeasonMissing={inSeasonWant === "missing" ? inSeasonData?.feed.source ?? INSEASON_URL : null}
                  inSeasonOld={inSeasonOld === null ? null : { at: inSeasonOld, url: inSeasonData?.feed.source ?? INSEASON_URL }}
                  inSeasonLoading={inSeasonWant === "loading"} inSeasonOtherDay={otherDay}
                  // (T1820) one notice for what of DFO's is not there: its Try again asks for the closures and the salmon card together
                  dfoGap={closure.gap && { gap: closure.gap, salmonFailed: !salmonShown && salmonExpected && !salmonComing,
                                           onRetry: async () => { await checkFeedsNow(); closure.again(); salmonAsk.again(); } }}
                  asOf={asOfLine({ release: loader.manifest ?? null, inSeasonAt, now: clockNow(),
                                   salmonAt: salmon.value ? salmon.value.feedAt : undefined })}
                  salmon={salmonShown ? ({ actions, images }) => <SalmonCard card={salmonShown} bookHours={inputs.value ? salmonBookHours(page, salmonShown, inputs.value) : []} palette={palette} actions={actions} images={images} stamps={salmonStampsFor(salmonShown, page.keep.salmonStamps)} />
                    // (T254) the card is still coming (it waits behind the regulations on a slow line) or could not come:
                    // said in its place, never a silent gap
                    // (T387 review) a release that ships salmon draws the card or its face: a card that came back
                    // empty is said as failed, never a silent gap
                    : salmonExpected
                      ? (<WaterInset><PartPending palette={palette} what={NET_WORDS.part.salmon}
                                     state={salmonComing ? "loading" : "failed"} testID="salmon-pending"
                                     onRetry={salmonAsk.again} /></WaterInset>)
                      : undefined}
                  glance={glance ? { salmon: salmon.value ? salmonGlance(salmon.value) : null } : null}
                  salmonStrip={salmonStrip}
                  // (T1031) the salmon species' sheets (Identification | Sources) are the card's
                  salmonCard={salmon.value ?? null}
                  actions={{
                    onSheet: () => {},                                   // RegsScreen opens the sheet itself (T37 SheetHost)
                    onBook: (pdf, box) => { void (box ? openBook(pdf, box) : openBook(pdf)); },   // D6 a: native opens the bare PDF (T43 openBook)
                  }}
                  // Gear / Methods / Licence (T34/T35); each is null only outside B.C. (T42: no key, so the page has
                  // none and the Keep tab's foot line is the page)
                  gear={tabs.gear ? (a) => <GearTab vm={tabs.gear!} palette={palette} actions={a} salmonGear={tabs.salmonGear} /> : undefined}
                  methods={tabs.methods ? (a) => <MethodsTab vm={tabs.methods!} palette={palette} actions={a} boats={page.boats} /> : undefined}
                  licence={licence ? (a) => <LicenceTab vm={licence} who={page.who} palette={palette} actions={a} onWho={setWho} images={fishImages} />
                    : undefined} />
      ), true)}
      {daySheet}
      </>
    );
  }

  // No "Regulations" heading: the strip's selected view already says it.
  // (T367, owner 2026-11-03) the wait in the middle of the pane, not in its top corner; a failure keeps the top
  const waiting = !(!loader || regsError);
  const page = (
    <WaterInset style={waiting ? { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 32 }
                               : { paddingTop: SPACE.s4, paddingBottom: 32 }}>
      {!loader || regsError
        ? <>
            {/* (T254) a dead line, not a refusal: ask again (and by itself when the device comes back online) */}
            {regsError && regsError.name !== "RegsStoreError"
              ? <LoadFailed error={regsError} what={NET_WORDS.part.regs} palette={palette} onRetry={onRetry} retryTestID="regs-retry" />
              : <ErrorState palette={palette} size="body" message={WORDS.REGS_UNAVAILABLE(regsError?.message ?? WATER_SCREEN_WORDS.noRelease)} />}
          </>
        : <>
            <LoadingState palette={palette} size={96} label={WORDS.REGS_LOADING} shown={regsWait.shown} />
            {regsWait.shown && <RegsWaiting palette={palette} align="center" />}
          </>}
    </WaterInset>
  );
  // the day sheet in the SAME place as beside the page above, so a reload's loading frame keeps it (it does not remount)
  return (
    <>
    {frame(s?.name ?? null, (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
        {swipe ? <ViewSwipe swipe={swipe} testId="view-swipe-body">{page}</ViewSwipe> : page}
      </ScrollView>
    ))}
    {daySheet}
    </>
  );
}
