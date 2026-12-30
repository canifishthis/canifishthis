/**
 * (T211) THE STANDARD / SALMON TOGGLE AND THE SALMON COLOURING (owner 2026-10-27: in the main map's standard regulation
 * mode, a toggle between Standard and Salmon; Salmon paints the map from DFO's salmon rules, styled differently).
 *
 * FAST BY CONSTRUCTION (owner 2026-10-27: "toggling Standard/Salmon should be instant — no re-fetch, no re-tile"). The
 * release's `salmon` file is read ONCE per source, on the Map tab on a proven pair, after the day's status is in (so it
 * never competes with first paint) and WHATEVER THE TOGGLE SAYS; the feed handed to the map does not depend on the toggle,
 * so the engine labels every tile with its chain as it arrives. A toggle then moves only `mapModes`' modes — one paint
 * change per layer, no fetch, no relabel (`salmonColour.render.test.tsx` and `mapModes.test.ts` pin both).
 *
 * The answer per chain and day was decided at deliver time (`pipeline/deliver/salmon.py`); nothing here reads a rule.
 */
import { useMemo, useState } from "react";
import { bookHalves, finfishDayLabels, salmonIssueItems, type MethodFacts, type SalmonFacts } from "@app/core";
import type { WaterSource } from "@app/data";
import { useAskAgain, useRetried } from "./askAgain";
import { answerFor, askedFor, useAsync, useBoundedHold, type Async } from "./async";
import { FINFISH_FEED_MS } from "./regs";
import { useFeedVersion } from "./feedVersion";
import { sameFacts, sourceKey } from "./conditionsColour";
import { wallIso } from "@app/core";
import { useBcToday } from "./today";

/** (T1748) the part of a read's key that a new try changes (`AskAgain.n`); none for the first ask */
const triesOf = (n: number): string => (n ? `:r${n}` : "");

/**
 * (T1949, owner 2026-12-25: "The river is red at once, from the closures saved on the phone.") THE MAP'S SALMON WHILE DFO'S LIVE
 * FILE IS ON ITS WAY. On a weak line that file takes up to 30 seconds to give up, and the map painted a river DFO closed as open
 * all that time. The saved closures (`source.salmonSaved`) paint first, and the live answer takes their place when it is in.
 * So too while a read that failed is tried again (`tries`: each try asks the saved ones again, as the same files are behind both).
 */
function useLiveOrSaved(live: Async<SalmonFacts | null>, saved: (() => Promise<SalmonFacts | null>) | undefined, key: string,
                        tries: number, asked: boolean): { readonly state: "loading" | "ready" | "failed"; readonly value: SalmonFacts | null } {
  const waits = asked && live.state !== "ready" && !!saved;
  const kept = answerFor(useAsync(askedFor(key, () => saved!()), `saved:${key}${triesOf(tries)}`, waits, key), key);
  return waits && kept.state === "ready" ? kept : live;
}

/** Which regulations the Map tab paints: the provincial day's status (bait ban / fly only marked on it, T213), or DFO's
 *  salmon. (T261) Run timing left this switch for its own tab, Runs. */
export type RegsLayer = "standard" | "salmon";

/** What the map is handed (`MapProps.salmon`): the release's facts and the day. */
export interface SalmonFeedVM {
  readonly facts: SalmonFacts;
  readonly day: Date;
}

/**
 * The release's DFO salmon on the Map tab, on a proven pair, once the day's status is in. `day` the map's day (null
 * today). The SAME object while the facts and the day are — the toggle is not an input. (T182) `settled` false holds the
 * read back: the web passes it until its idle prefetch has started (`useReleasePrefetch`'s `onIdle`), so the file is
 * fetched after first paint, never with it; a phone (its release installed) leaves it out.
 *
 * (T182, owner 2026-10-28) `onDemand` (the web): the file is read only once the reader first chooses Salmon (`wanted`) —
 * not on every visit; `loading` is true while that first read is on its way. `offered` (the toggle is drawn) holds from the
 * start on both, until a read says the release ships no salmon (T1426). Without `onDemand` (a phone) the file is read up
 * front. Once read it is kept either way, so later toggles are instant.
 */
export function useSalmonColour(i: { source: WaterSource; paired: boolean; statusOk: boolean; mapTab: boolean;
                                     day: Date | null; settled?: boolean; onDemand?: boolean; wanted?: boolean }):
    { feed: SalmonFeedVM | null; facts: SalmonFacts | null; loading: boolean; offered: boolean;
      /** (T1748) a read of the files failed and none has answered since: it is asked again by itself (`useRetried`) */ missing: boolean } {
  const on = i.paired && i.statusOk && i.mapTab && i.settled !== false && (!i.onDemand || i.wanted === true);
  // asked once per source and kept: leaving the Map tab does not forget it (a return is instant too)
  const [asked, setAsked] = useState<string | null>(null);
  const key = `salmonfacts:${sourceKey(i.source)}`;
  if (on && asked !== key) setAsked(key);
  // (owner 2026-10-29) a DFO feed the update service took recolours the map in place (the loader's salmon is keyed on
  // the feed's version, `withLiveSalmon`): a refresh, the last colours stay meanwhile
  const dfo = useFeedVersion("dfo");
  // (T287) and an applied update in the same section numbering is a refresh too (`sameFacts`)
  const ask = useAskAgain();
  const facts = useAsync(() => i.source.salmonFacts(), `${key}#${dfo}${triesOf(ask.n)}`, asked === key, sameFacts("salmonfacts", i.source) ?? key);
  const missing = useRetried(ask, facts.state) && asked === key;
  const now = useLiveOrSaved(facts, i.source.salmonSaved?.facts, key, ask.n, asked === key);
  const f = now.state === "ready" ? now.value : null;
  // (T551) no day picked = B.C.'s today, which rolls over at midnight (`useBcToday`), so the key carries it
  const today = useBcToday();
  const dayKey = wallIso(i.day ?? today);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the day's identity is its date, not the Date object
  const day = useMemo(() => i.day ?? today, [dayKey]);
  const feed = useMemo(() => (f && i.paired ? { facts: f, day } : null), [f, day, i.paired]);
  const loading = asked === key && now.state === "loading";
  // (T1426 item 5, owner 2026-12-08: "the ui buttons and menus switch as soon as you click ... the map will follow after") the
  // toggle is drawn from the start on BOTH platforms, while the file is read: a phone's strip no longer pops in after the Key
  // chip. It goes only when a read says the release ships no salmon; a press meanwhile is `loading` (the map follows).
  const offered = i.paired && !missing && !(now.state === "ready" && f === null);
  return { feed, facts: f, loading, offered, missing };
}

/**
 * (T796 A6, owner 2026-11-16: "Closes the whole page") THE WEB'S CUE TO READ THE SALMON FILES FOR THE STANDARD MAP. A DFO
 * "Finfish closure" closes all fishing, so the Standard map paints its stretch closed (map `statusInput`) — which needs
 * the salmon chains on the tiles, and the web reads the salmon slices only on the first press of Salmon (`onDemand`). They
 * are read for Standard too (`useSalmonColour`'s `wanted`) only when this is true: the salmon HEAD (`source.salmonHead`,
 * no slice; the one `useBookHalves` reads) closes some chain to all fishing on the map's day (@app/core
 * `finfishDayLabels`). (T1091) Asked of the head as the loader composes it with the live feed (`withLiveSalmon` →
 * `pickSalmon`), the very answer the map paints from: the feed's capture where it is newer, the release's own salmon
 * where its file is newer or no capture was ever read — never of the raw feed, which missed a closure the release itself
 * carries until Salmon was visited. The head is `useSalmonHead`'s, the same read the book's halves use. A day with none
 * reads nothing more.
 */
export function useFinfishCue(i: { head: SalmonFacts | null; day: Date | null; enabled: boolean }): boolean {
  const today = useBcToday();
  const dayKey = wallIso(i.day ?? today);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the day's identity is its date, not the Date object
  return useMemo(() => i.enabled && !!i.head && finfishDayLabels(i.head, i.day ?? today).length > 0, [i.enabled, i.head, dayKey]);
}

/** (T213) What the map is handed (`MapProps.method`): the release's bait ban / fly only profiles and the day — the
 *  Standard map's gear marks. */
export interface MethodFeedVM {
  readonly facts: MethodFacts;
  readonly day: Date;
}

/**
 * (T213) THE GEAR MARKS (bait ban / fly only on the Standard map) — `useSalmonColour`'s shape exactly: the release's
 * `method` file read ONCE per source on the Map tab, on a proven pair, after the day's status is in. Null where the
 * release ships none (cut before T213): the marks and their legend rows are then not drawn.
 */
export function useMethodColour(i: { source: WaterSource; paired: boolean; statusOk: boolean; mapTab: boolean;
                                     day: Date | null; settled?: boolean }):
    { feed: MethodFeedVM | null; /** (T1748) as `useSalmonColour`'s */ missing: boolean } {
  const on = i.paired && i.statusOk && i.mapTab && i.settled !== false && !!i.source.methodFacts;
  const [asked, setAsked] = useState<string | null>(null);
  const key = `methodfacts:${sourceKey(i.source)}`;
  if (on && asked !== key) setAsked(key);
  const ask = useAskAgain();
  const facts = useAsync(() => i.source.methodFacts?.() ?? Promise.resolve(null), `${key}${triesOf(ask.n)}`, asked === key,
                         sameFacts("methodfacts", i.source));
  const missing = useRetried(ask, facts.state) && asked === key;
  const f = facts.state === "ready" ? facts.value : null;
  // (T551) no day picked = B.C.'s today, which rolls over at midnight (`useBcToday`), so the key carries it
  const today = useBcToday();
  const dayKey = wallIso(i.day ?? today);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the day's identity is its date, not the Date object
  const day = useMemo(() => i.day ?? today, [dayKey]);
  const feed = useMemo(() => (f && i.paired ? { facts: f, day } : null), [f, day, i.paired]);
  return { feed, missing };
}

/**
 * (T759) THE ISSUE STRIPE's feed: the sections of every water the salmon feed carries a shown issue for
 * (`salmonIssueItems`: the rows behind the river page's banner), from the salmon facts the map already holds, so no
 * file is read for it. (T2125, look-first-visit) Where those waters' sections come over the line (the web) they are
 * asked for once Salmon is pressed: they are in the core file, which a first visit does not need. Handed to the map whatever the toggle says (the toggle is a mode change and nothing else); the
 * map's style draws the stripe in the Salmon view alone (`paint.ts` `issuePaint`). Null: no issue water, or no facts.
 */
export interface IssueFeedVM { readonly sections: ReadonlySet<number> }
export function useIssueColour(i: { source: WaterSource; facts: SalmonFacts | null; mapTab: boolean;
                                    /** (T2125) false: the waters are not asked for (the web, until Salmon is pressed) */ wanted?: boolean }): IssueFeedVM | null {
  const items = useMemo(() => (i.facts ? [...salmonIssueItems(i.facts.payload)] : []), [i.facts]);
  const key = `issuesections:${sourceKey(i.source)}:${items.join(",")}`;
  // (T2149) asked once and kept, as the gear marks are: two reads a water, for hundreds of waters, on every way back to the tab were
  // 0.4 s of a phone's database. The feed is one object while it is kept, so the map does not label its tiles again either
  const [asked, setAsked] = useState<string | null>(null);
  if (i.mapTab && i.wanted !== false && items.length > 0 && asked !== key) setAsked(key);
  const ask = useAskAgain();
  const read = useAsync(async () => {
    const waters = await Promise.all(items.map((it) => i.source.water(it as never)));
    return new Set(waters.flatMap((w) => (w ? w.sections.map((s) => Number(s)) : [])));
  }, `${key}${triesOf(ask.n)}`, asked === key);
  useRetried(ask, asked === key ? read.state : "loading", key);
  const sections = read.state === "ready" ? read.value : null;
  const feed = useMemo(() => (sections && sections.size ? { sections } : null), [sections]);
  return i.mapTab ? feed : null;
}

/**
 * (T1029 Q6, T1091) THE SALMON HEAD for the Standard map: `source.salmonHead`, no `salmon-<r>` slice (the web reads the
 * slices only on the first Salmon press), as the loader composes it with the live feed (`withLiveSalmon`), so it is the
 * very answer the map paints from. ONE read for what the Standard map draws from the salmon: the book's closed halves
 * (`useBookHalves`) and the cue to read the slices for DFO's finfish closures (`useFinfishCue`). Asked like the salmon
 * (`useSalmonColour`): on the Map tab, on a proven pair, once the day's status is in and the web has settled; kept per
 * source, and composed again when the update service takes a new DFO feed. Null: no salmon, or a source with no head.
 */
export function useSalmonHead(i: { source: WaterSource; paired: boolean; statusOk: boolean; mapTab: boolean;
                                   settled?: boolean }):
    { head: SalmonFacts | null;
      /** (T1949) the head whose age the map speaks of: DFO's live answer, or the saved one once the live one is slow. Null until
       *  then, so a good line never shows "last checked" or "did not load" for a moment */ spoken: SalmonFacts | null;
      /** (T1748) as `useSalmonColour`'s */ missing: boolean } {
  const on = i.paired && i.statusOk && i.mapTab && i.settled !== false && !!i.source.salmonHead;
  const [asked, setAsked] = useState<string | null>(null);
  const key = `salmonhead:${sourceKey(i.source)}`;
  if (on && asked !== key) setAsked(key);
  const dfo = useFeedVersion("dfo");
  const ask = useAskAgain();
  const head = useAsync(() => i.source.salmonHead?.() ?? Promise.resolve(null), `${key}#${dfo}${triesOf(ask.n)}`, asked === key,
                        sameFacts("salmonhead", i.source) ?? key);
  const missing = useRetried(ask, head.state) && asked === key;
  const now = useLiveOrSaved(head, i.source.salmonSaved?.head, key, ask.n, asked === key);
  // the page's own wait (`useFinfishClosure`): past it the saved closures are what the map stands on, and it says how old they are
  const coming = asked === key && head.state === "loading";
  const slow = !useBoundedHold(coming, FINFISH_FEED_MS, key) && coming;
  return { head: now.state === "ready" ? now.value : null, spoken: head.state === "ready" ? head.value : slow && now.state === "ready" ? now.value : null, missing };
}

/**
 * (T1029 Q6, owner 2026-11-24: "Yes, stripe it too") THE RULE BOOK'S ONE-HALF CLOSURES for the Standard map: per section,
 * the side of the drawn line its closed half is on (@app/core `bookHalves`, the salmon head's `bs`), from the head alone
 * (`useSalmonHead`), so a cold Standard map draws them. Fixed for the release: a new feed composes a new head over the
 * same `bs`, and the map is handed the same halves. Null: none in the release, or no head.
 */
export interface HalvesFeedVM { readonly halves: ReadonlyMap<number, "L" | "R"> }
export function useBookHalves(i: { head: SalmonFacts | null; paired: boolean; mapTab: boolean }): HalvesFeedVM | null {
  const bs = i.head?.payload.bs;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the halves are the head's `bs`, kept by every composition
  const halves = useMemo(() => (i.head ? bookHalves(i.head) : null), [bs]);
  return useMemo(() => (i.mapTab && i.paired && halves && halves.size ? { halves } : null), [i.mapTab, i.paired, halves]);
}

/** (T1801) THE CLOSED PARTS OF LAKES for the Standard map, from the same head as the book's halves (`useBookHalves`): fixed for
 *  the release, so the map is handed the same shapes until a new one. Null: none in the release, or no head. */
export interface ClosedPartsVM { readonly parts: SalmonFacts["payload"]["lp"] }
export function useClosedParts(i: { head: SalmonFacts | null; paired: boolean; mapTab: boolean }): ClosedPartsVM | null {
  const parts = i.head?.payload.lp;
  return useMemo(() => (i.mapTab && i.paired && parts ? { parts } : null), [i.mapTab, i.paired, parts]);
}

/** The toggle's choice, kept for the session (Standard by default). */
export function useRegsLayer(): readonly [RegsLayer, (p: RegsLayer) => void] {
  const [p, setP] = useState<RegsLayer>("standard");
  return [p, setP] as const;
}
