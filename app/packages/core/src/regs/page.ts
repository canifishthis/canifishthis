/**
 * T21 — `buildRegsPage`: the whole page for one tap on one day. This slice fills the header (T16) and the Keep tab
 * (keep.ts), Gear (T30, T31) and Methods (T32); Licence (T33) and the sheets (T36) are null-stubs behind the same signature until their
 * tickets land.
 *
 * Owner rule 2026-10-21: nothing here decides a regulation. The place, the settled day and the card model are the store's
 * answers hydrated once (T07/T08) and handed to every presenter; `status` is the strip's word for the stored display
 * status (never the status index).
 */
import { buildModel } from "./card";
import { buildBait } from "./bait";
import { boatsLine } from "./boats";
import { buildGearTop, gearAnswer, gearCtxOf, mergedSource } from "./gear";
import { buildMethods } from "./methods";
import { edgeKind } from "./edge";
import { FISH, type FishManifest } from "./fish.generated";
import { headerOf, type PartNames } from "./header";
import type { PartPlaces } from "../waterNav";
import type { RegsInputs } from "./inputs";
import { keepOf } from "./keep";
import { withDocuments } from "./documents";
import { buildLicence, onlyDocuments } from "./licence";
import type { SalmonStripVM } from "../salmon";
import type { Day, RegsPage, Who } from "./model";
import { dayPhrase, isTodayOf } from "./strip";
import { makePlace } from "./place";
import { settle } from "./settle";
import { sheetOf } from "./sheets";
import type { SheetKey } from "./sheetKey";
import { sayPageDay } from "../dayWords";
import { imperialDeep, type Units } from "../units";

export interface RegsPageOpts {
  readonly today: Day; readonly who: Who;
  /** (T1458) the reader's units: Imperial brackets every legal number ("50 cm (19.7 in)"); Metric, or absent: as printed */
  readonly units?: Units;
  /** the group head form (decisions D12): "a" (default) the share leads, "b" the total leads */
  readonly tot?: "a" | "b";
  /** the fish manifest (T20); default the generated one */
  readonly fish?: FishManifest;
  /** (T53) an unnamed section: the named water it flows into, for the header's label slot (`downstreamLabel`) */
  readonly downstream?: string | null;
  /** (T517) the map's names of the parts (`header.ts` `PartNames`, `@app/ui` `useMapEntries`): the header's and the Parts
   *  sheet's part names */
  readonly names?: PartNames | null;
  /** (T1140) where each part sits in the map's list (`@app/core` `entryPlaces`, `@app/ui` `useMapEntries`): the header's
   *  line to the list of parts */
  readonly places?: PartPlaces | null;
  /** test-harness page id only — sheet keys never embed it (contracts §6 #1) */
  readonly pid?: string;
}


/** (T900) the Gear tab: the top block, Bait, and the ONE source line over both (the rows' own stay in the VM for their sheets). */
function gearOf(inp: RegsInputs, gctx: ReturnType<typeof gearCtxOf>, anyway: boolean): NonNullable<RegsPage["gear"]> {
  const top = buildGearTop(inp, gctx, anyway), bait = buildBait(inp, gctx, anyway);
  return { ...top, bait, src: mergedSource("srcs:gear", [top.mode?.src ?? null, ...top.lines.map((l) => l.src), bait?.src ?? null]) };
}

/** (T1885) the closures to some anglers that hold on the page's day, by rule index */
const closedToSome = (s: ReturnType<typeof settle>): ReadonlySet<number> => new Set(s.anglerclosed.map((r) => r.rix));

/** The whole page for one tap (T21: header + Keep). */
export function buildRegsPage(given: RegsInputs, opts: RegsPageOpts): RegsPage {
  const only = onlyDocuments(given, opts.who), inp = only ? withDocuments(given, only) : given;
  const place = makePlace(inp), settled = settle(inp, place), card = buildModel(inp, place, settled);
  const env = { place, settled, card, fish: opts.fish ?? FISH, today: opts.today, tot: opts.tot ?? "a" } as const;
  const keep = keepOf(inp, env);
  // (T42) the edge decides the status word: outside / tidal from the stored key and frame, else the strip's reading
  const edge = edgeKind(inp);
  const status: RegsPage["status"] = edge === "outside" || edge === "tidal" ? edge : keep.strip ? keep.strip.status : "unknown";
  // (T30–T32) the Gear and Methods tabs: none where there is no key (outside B.C.; T672 a key-less tidal piece): no frame
  const gctx = inp.key == null ? null : gearCtxOf(inp, { today: opts.today, banner: keep.banner });
  const gear = gctx && gearOf(inp, gctx, false);
  const methods = gctx && buildMethods(inp, gctx);
  const page: Omit<RegsPage, "sheet"> = {
    version: "regs-v38",
    target: inp.target, day: inp.day, weekday: inp.weekday, today: isTodayOf(inp, opts.today), who: opts.who,
    status,
    header: headerOf(inp, { today: opts.today, status, downstream: opts.downstream ?? null, names: opts.names ?? null,
                              places: opts.places ?? null }),
    boats: boatsLine(inp),
    keep,
    gear, methods,
    licence: buildLicence(inp, opts.who, { closed: settled.status?.status === "closed", anglerClosed: closedToSome(settled),   // (T33)
      glossary: new Set(inp.statics.glossary.terms.map((t) => t.id)) }),
    terms: Object.fromEntries(inp.statics.glossary.terms.map((t) => [t.id, t.term])),   // (T40) the ⓘ's spoken title
  };
  // T36: lazy and pure over the same inputs (a sheet is built when it is opened)
  const units = opts.units ?? "metric";
  // (T1670) the words say the page's day once, here: "today", or the day the reader picked
  const when = dayPhrase(inp.day, opts.today, inp.calendarYear);
  const said = <T>(v: T): T => imperialDeep(sayPageDay(v, when), units);
  return { ...said(page), sheet: (key: SheetKey) => said(sheetOf({ inp, page, today: opts.today, env }, key)) };
}

/**
 * (T227, owner 2026-10-28) THE GEAR AND METHODS TABS ON A DAY THE GAME-FISH RULES CLOSE: the day's book gear rules as if
 * the water were open — they apply to salmon fishing there (owner: "bait and fly rules also apply to salmon"). Null
 * outside B.C., on tidal water, or where the day has no gear answer. `gearTabsFor` decides whether they are shown.
 * (T1948) In the angler's `units`, as the page is: required, so no caller can leave feet and inches out.
 */
export function gearIfFished(inp: RegsInputs, today: Day, units: Units): { readonly gear: RegsPage["gear"]; readonly methods: RegsPage["methods"] } | null {
  const edge = edgeKind(inp);
  if (edge === "outside" || edge === "tidal" || !gearAnswer(inp)) return null;
  const gctx = gearCtxOf(inp, { today, banner: null });
  return imperialDeep(sayPageDay({ gear: gearOf(inp, gctx, true), methods: buildMethods(inp, gctx, true) },
                                 dayPhrase(inp.day, today, inp.calendarYear)), units);
}

/**
 * (T670 G5, owner 2026-11-12) THE LICENCE TAB ON A DAY THE GAME-FISH RULES CLOSE BUT SALMON IS OPEN: you need the licence
 * to fish salmon, so the tab is the open day's. Null outside B.C. (no key). `licenceTabFor` decides whether it is shown.
 * (T1948) In the angler's `units`, as above.
 */
export function licenceIfFished(inp: RegsInputs, who: Who, today: Day, units: Units): RegsPage["licence"] {
  return imperialDeep(sayPageDay(buildLicence(inp, who, { closed: false, anglerClosed: closedToSome(settle(inp, makePlace(inp))), glossary: new Set(inp.statics.glossary.terms.map((t) => t.id)) }),
    dayPhrase(inp.day, today, inp.calendarYear)), units);
}

/**
 * The Licence tab the screen draws: the page's own (open day), else the as-open one where salmon may be fished (the
 * salmon strip is not closed: open, release only or "check DFO"), else none: the tab is hidden only on a page fully
 * closed (owner 2026-11-04) — game fish and salmon.
 */
export function licenceTabFor(page: { readonly licence: RegsPage["licence"] }, anyway: RegsPage["licence"],
                              strip: Pick<SalmonStripVM, "status"> | null): RegsPage["licence"] {
  if (page.licence) return page.licence;
  return !!strip && strip.status !== "closed" ? anyway : null;
}
