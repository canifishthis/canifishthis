/**
 * T193/T194 — THE HUB PAGES AS HTML (regions, letters, topics, weekend, season changes, changes, About, privacy). Plain,
 * crawlable, readable without JS: no script, no map, no widget. One shared stylesheet (css below, served hashed), a tiny
 * critical part inlined, system fonts. (T269) A WATER'S page is not drawn here: it is the app's own regs pane, prerendered
 * (pane.tsx, prerender.ts); this file gives it only its head (`headOf`).
 */
import { STORE_BADGES, appStoreLink, badgeDrawn, playStoreLink, WEB_SPOTS_WORDS, BOOK_DAYS, NOTICE_WORDS, noticesVM, IMAGERY_KEPT_PRIVACY, IMAGERY_SAVED_PRIVACY, MONTHS, regionWords, SEARCH_RESULT_WORDS, SYNOPSIS_PDF, type AccessTagsFile } from "@app/core";
import meta from "../../packages/map/style/style.meta.json" with { type: "json" };
import type { PartModel, WaterModel } from "./model";

export interface Site {
  readonly origin: string; readonly name: string; readonly contact: string | null;
  readonly verification: { readonly google: string | null; readonly bing: string | null };
}
export interface Release { readonly id: string; readonly validUntil: string | null }

export const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const NOT_LEGAL = "This is not a legal document. Check the official BC Freshwater Fishing Regulations Synopsis before you fish.";
/** a region HUB covers every code of its number ("Region 7" holds 7A and 7B) */
export const regionLabel = (n: number): string => `Region ${n}`;
/** (T622 G23) a WATER's region as the app names it: its own code, "Region 7A", not the hub's "Region 7" */
export const waterRegion = (m: Pick<WaterModel, "focus" | "region">): string => (m.focus ? regionWords(m.focus) : regionLabel(m.region));

/**
 * (T672 W4, owner 2026-11-12) EVERY region a water runs through, for its description: "Regions 2, 3, 5, 7" for a multi-region
 * water, else `waterRegion`'s one ("Region 7A"). Hub numbers, ascending, once each.
 */
export const waterRegions = (m: Pick<WaterModel, "focus" | "region" | "regions">): string => {
  const all = [...new Set(m.regions)].sort((a, b) => a - b);
  return all.length > 1 ? `Regions ${all.join(", ")}` : waterRegion(m);
};

/** Every colour the pages use is a token of the app's one palette (packages/map/style), read from the generated themes. */
const T = (theme: "light" | "dark", token: string): string => {
  const v = (meta.themes as Record<string, Record<string, unknown>>)[theme]?.[token];
  if (typeof v !== "string") throw new Error(`theme "${theme}" has no colour ${token}`);
  return v;
};
const vars = (th: "light" | "dark"): string =>
  `--ink:${T(th, "color.ui.ink")};--card:${T(th, "color.ui.card")};--scrim:color-mix(in srgb,${T(th, "color.ui.shadow")} ${Math.round(Number((meta.themes as Record<string, Record<string, unknown>>)[th]?.["opacity.ui.scrim"]) * 100)}%,transparent);--muted:${T(th, "color.ui.sub")};--line:${T(th, "color.ui.line2")};--accent:${T(th, "color.ui.accent")};` +
  `--accent-ink:${T(th, "color.ui.on-accent")};--open:${T(th, "color.status.open")};--closed:${T(th, "color.status.closed")};--soft:${T(th, "color.ui.wash")};`;
export const SHARE_GROUND = T("light", "color.ui.accent");
/** (T406) the share card: its size (the size Facebook and X ask for a large-image card) and its face (share.ts loads it) */
export const SHARE_W = 1200, SHARE_H = 630, SHARE_FONT = "Archivo";
export const SHARE_INK = T("light", "color.ui.on-accent");

/** the shared stylesheet; `inlineCritical` is the part the first paint needs */
export const CRITICAL = `body{margin:0;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:${T("light", "color.ui.card")};color:${T("light", "color.ui.ink")}}` +
  "main{max-width:42rem;margin:0 auto;padding:1rem}h1{font-size:1.6rem;line-height:1.2;margin:.5rem 0}" +
  `@media(prefers-color-scheme:dark){body{background:${T("dark", "color.ui.page")};color:${T("dark", "color.ui.ink")}}}`;
export const CSS = `${CRITICAL}
:root{${vars("light")}}
@media(prefers-color-scheme:dark){:root{${vars("dark")}}}
a{color:var(--accent)}
.top{border-bottom:1px solid var(--line)}.top div{max-width:42rem;margin:0 auto;padding:.6rem 1rem;display:flex;gap:1rem;flex-wrap:wrap;align-items:baseline}
.top a{font-weight:600;text-decoration:none}.crumbs{font-size:.9rem;color:var(--muted)}.crumbs a{color:var(--muted)}
h2{font-size:1.25rem;margin:1.6rem 0 .4rem}h3{font-size:1.05rem;margin:1.2rem 0 .3rem}
.answer{font-size:1.2rem;font-weight:600;margin:.2rem 0}.answer.open{color:var(--open)}.answer.closed{color:var(--closed)}
.asof,.note,.small{color:var(--muted);font-size:.9rem}
.app{display:inline-block;margin:.6rem 0;padding:.65rem 1rem;border-radius:.5rem;background:var(--accent);color:var(--accent-ink);font-weight:600;text-decoration:none}
ul{padding-left:1.1rem}li{margin:.25rem 0}li.sub{list-style:none;margin-left:-1.1rem;margin-top:.9rem;font-weight:600}
.bk{font-size:.85rem;white-space:nowrap}.part{border-top:1px solid var(--line);margin-top:1.4rem}
.legal{background:var(--soft);border-radius:.5rem;padding:.7rem 1rem;margin:1.5rem 0}
.cols{columns:2 14rem;list-style:none;padding:0}.cols li{break-inside:avoid}
.gv .gfoot{margin-top:2.5rem;padding:1.25rem 1rem;border:1px solid var(--line);border-radius:.75rem;background:var(--soft);text-align:center}.gv .gfoot .gl{margin:0 0 .3rem;font-weight:600;color:var(--ink)}.gv .gfoot .app{display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;min-height:44px;margin:1rem 0 1.4rem;text-align:center}.gv .gfoot #gauge-credit .small{margin:0;overflow-wrap:anywhere}
.card{border:1px solid var(--line);padding:.8rem 1rem;margin:1rem 0}.card>p{margin:0 0 .5rem}.card .app{border-radius:0;margin:0}.opens{display:flex;flex-wrap:wrap;gap:.5rem}#gauge-get-app{margin-top:1rem}.card h2{margin-top:0}
.lead{display:grid;gap:1rem;align-items:start;margin:.6rem 0 1rem}@media(min-width:44rem){.lead{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
.mapcard{border:1px solid var(--line);background:var(--soft)}.mapcard .pic{position:relative}.mapcard .invite{background:var(--card);padding:.8rem}.mapcard .invite p{margin:0}.mapcard .invite strong{font-size:1.15rem}.mapcard .tag2{position:absolute;top:.4rem;left:.4rem;font-size:.8rem;background:var(--card);color:var(--muted);padding:.1rem .4rem}
.mapcard .dots{display:block;width:100%;height:auto;max-height:26rem}.mapcard .dots path{fill:none;stroke:var(--accent);stroke-width:2.4;stroke-linecap:round;opacity:.75}
.mapcard .app{display:block;margin:0;border-radius:0;text-align:center;padding:.85rem 1rem}
.find label{display:block;font-weight:600;margin-bottom:.3rem}.find input{box-sizing:border-box;width:100%;font:inherit;padding:.65rem .7rem;border:1.5px solid var(--ink);border-radius:0;background:var(--card);color:var(--ink)}
.spot-card{margin-top:.4rem}.spot-card h1{margin-top:0}.spot-card>.spot-facts:first-child{margin-top:0}.spot-facts{margin:.8rem 0;display:grid;grid-template-columns:max-content 1fr;gap:.35rem 1rem}.spot-facts dt{color:var(--muted);font-size:.9rem}.spot-facts dd{margin:0;overflow-wrap:anywhere;white-space:pre-line}.spot-visits{margin:.4rem 0;padding-left:1.1rem}.spot-app{margin-top:1.4rem}.spot-app h2{margin-top:0}#spot .app{display:block;text-align:center;box-sizing:border-box;min-height:44px;border-radius:0;margin:.6rem 0}.spot-app .opens .app{flex:1;min-width:9rem}.opens .play{display:inline-flex;align-items:center}.opens .play img{display:block}
.sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.sugg{list-style:none;margin:0;padding:0;border:0}.sugg:not(:empty){border:1px solid var(--line);border-top:0}.sugg li{margin:0;border-top:1px solid var(--line)}.sugg li:first-child{border-top:0}.sugg a{display:block;padding:.6rem .7rem;text-decoration:none;color:var(--ink)}.gres .gh{font-size:.9rem;font-weight:600;color:var(--muted);margin:1.3rem 0 .4rem}.gres .sugg a:hover,.gres .sugg a:focus-visible{background:var(--soft)}.gres .sugg a{padding:.7rem .8rem .15rem}.gres .sugg li{background:var(--card)}.find input:focus{outline:2px solid var(--accent);outline-offset:2px}.find .row{margin-bottom:.2rem}.find .said{margin:.5rem 0 0}.gres .gsep{font-size:.8rem;color:var(--muted);padding:.4rem .8rem;background:var(--soft)}.gres .sugg .tag{display:block;padding:0 .8rem .7rem;font-size:.85rem;color:var(--muted)}.mapline{margin:1rem 0 1.4rem}.mapline p{color:var(--muted)}.mapline .app{margin:0;display:block;text-align:center;flex:1}
.yb svg{display:block;width:100%;height:auto}.yb text{font-size:10px;fill:var(--muted)}.yb .o{fill:var(--open)}.yb .c{fill:var(--closed)}.yb ul{margin:.4rem 0 0}
.gv details{margin:.5rem 0}.gv summary{cursor:pointer;font-weight:600}.gv .wxfold,.gv .keyfold,.gv .fdfold{border-top:1px solid var(--line);padding-top:.4rem}.gv .keyfold summary,.gv .fdfold summary{font-weight:400;font-size:.9rem;color:var(--muted)}
.gv h2{font-size:1.1rem;margin:1.2rem 0 .3rem}
.warn{border-left:3px solid var(--accent);padding:.3rem .7rem;background:var(--soft)}
.gv #gauge-chart{margin:.4rem 0;min-height:550px}
.wx{border-collapse:collapse;width:100%;font-size:.9rem}.wx th,.wx td{text-align:left;padding:.25rem .4rem;border-bottom:1px solid var(--line)}
.tag{font-size:.8rem;color:var(--muted)}footer{border-top:1px solid var(--line);margin-top:2rem;padding:1rem;text-align:center;font-size:.9rem;color:var(--muted)}footer .stores{display:flex;flex-wrap:wrap;justify-content:center}footer .play img{display:block}footer .tm{margin:0 0 .8rem;font-size:.8rem}
`;

/** The page title, 60 characters at most: "<Water> fishing regulations, B.C. — Can I Fish This?", shortened by dropping words (the brand, then "fishing"); the name is never cut. */
export function titleOf(name: string, site: Site, qualifier = ""): string {
  const end = ` — ${site.name}`, q = qualifier ? ` (${qualifier})` : "";
  for (const mid of [" fishing regulations, B.C.", " fishing regulations", " regulations"]) {
    const t = `${name}${q}${mid}${end}`;
    if (t.length <= 60) return t;
  }
  // too long with the brand: drop it, then the "fishing"; a name that is itself too long is never cut (a cut name is how two
  // waters end up with one title), so such a title runs past 60 and a search result shortens it on its own
  for (const mid of [" fishing regulations, B.C.", " fishing regulations", " regulations"]) {
    const t = `${name}${q}${mid}`;
    if (t.length <= 60) return t;
  }
  return `${name}${q} regulations`;
}

/** (T1705) A list page's title with the app's name after it, where both fit 60 characters; else the title alone. The app's name
 *  is said whole or not at all (it was cut: "… — Can I Fish…"). */
export function branded(title: string, site: Site): string {
  const whole = `${title} — ${site.name}`;
  return whole.length <= 60 ? whole : clip(title, 60);
}

/** the most letters of a description a search engine shows */
export const DESCRIPTION_MAX = 155;
/** At most `max` characters, cut at a word. */
export function clip(s: string, max = DESCRIPTION_MAX): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[,;:\s]+$/, "")}…`;
}

/** (T1042) what a description says when the page holds no fact: shown in budget.json (`descriptionsWithoutFacts`), never silent */
export const FACTLESS_TAIL = "its season, what you can keep, gear and limits, from the B.C. synopsis.";
const FACTLESS_SHORT = "regulations from the B.C. synopsis.";
/** (T1704) the one fact of a water whose every part is tidal: its page says the B.C. freshwater rules do not apply */
export const TIDAL_FACT = "Tidal water: the federal (DFO) tidal fishing rules apply";
const DESC_MAX = 155;
/** a sentence naming the build day or a date: a description is written once a release (T622 G2), so these are never in it */
const DAY_WORDS = /\b(today|tomorrow|tonight|now|until|then)\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.? \d/i;

/** day index of the calendar year (0 = Jan 1, the strip's own order) as "Jun 15": the calendar's own BOOK_DAYS and month words */
function mdOf(i: number): string {
  const d = BOOK_DAYS[((i % 365) + 365) % 365]!;
  return `${MONTHS[d.month - 1]!.slice(0, 3)} ${d.day}`;
}

/**
 * (T1042, owner 2026-11-23 "Season windows") THE WINDOWS A PART IS OPEN TO FISHING, from its year strip (the presenter's own
 * closed / open runs over the calendar year; a run that ends Dec 31 and one that starts Jan 1 are one): "Jun 1–Jul 14".
 * null: no strip, or a run the strip does not know. The strip is the water's, not a species'.
 */
export function openWindows(runs: PartModel["year"]): string[] | null {
  if (!runs || runs.length === 0 || runs.some((r) => r.closed === null)) return null;
  const spans: { open: boolean; a: number; b: number }[] = [];
  let at = 0;
  for (const r of runs) { spans.push({ open: !r.closed, a: at, b: at + r.days - 1 }); at += r.days; }
  if (spans.length > 1 && spans[0]!.open === spans[spans.length - 1]!.open) { const last = spans.pop()!; spans[0]!.a = last.a - 365; }
  return spans.filter((x) => x.open).map((x) => (x.b - x.a >= 364 ? "all year" : x.a === x.b ? mdOf(x.a) : `${mdOf(x.a)}–${mdOf(x.b)}`));
}

/** The marks the strip holds on EVERY open day of the year ("fly fishing only", "bait ban"): the legend's marks whose bit every open run carries. */
function steadyMarks(p: PartModel): string[] {
  if (!p.yearBits) return [];
  const open = p.yearBits.filter((r) => r.bits === null || (r.bits & 1) === 0);
  if (open.length === 0 || open.some((r) => r.bits === null)) return [];
  return p.marks.filter((k) => k.bit > 1 && open.every((r) => ((r.bits ?? 0) & k.bit) !== 0)).map((k) => k.label);
}

/** The windows every part is open in, when they are the same for all of them; null: they differ, or one is not known. */
function openingsOf(m: Pick<WaterModel, "parts">): string[] | null {
  const wins = m.parts.map((p) => openWindows(p.year));
  return wins.length && wins.every((w) => w !== null) && new Set(wins.map((w) => w!.join("|"))).size === 1 ? wins[0]! : null;
}

/** One yes/no per book day, from runs. */
const daysOf = (runs: readonly { readonly closed: boolean | null; readonly days: number }[]): (boolean | null)[] =>
  runs.flatMap((r) => Array.from({ length: r.days }, () => r.closed));
const runsOf = (days: readonly (boolean | null)[]): { closed: boolean | null; days: number }[] => {
  const out: { closed: boolean | null; days: number }[] = [];
  for (const closed of days) { const l = out[out.length - 1]; if (l && l.closed === closed) l.days++; else out.push({ closed, days: 1 }); }
  return out;
};
/** (T1985) One part: what it says of a closure to anglers 16 and over, and the windows open to EVERY angler; null: it has none on a day it is open. */
function adultsOf(p: PartModel): { says: string; open: string[] } | null {
  if (!p.adultsClosed || !p.year) return null;
  const all = daysOf(p.year), adults = daysOf(p.adultsClosed);
  const open = openWindows(runsOf(all.map((c, i) => (c === null ? null : c || adults[i]!))));
  if (open === null || !all.some((c, i) => c === false && adults[i])) return null;
  const when = open.length === 0 ? null : openWindows(p.adultsClosed.map((r) => ({ closed: !r.closed, days: r.days })));
  return { says: SEARCH_RESULT_WORDS.closedToAdults(when), open };
}
/**
 * (T1985, owner 2026-12-25) A YOUTH/DISABLED ACCOMPANIED WATER, when every part is closed to anglers 16 and over on the same days: its
 * sentence (with the dates, unless it is so on every open day), and the windows open to EVERY angler. Those are the only days its text
 * may call open: "Open all year" sent adults to lakes they may not fish. Null: no such closure, or the parts differ.
 */
function closedToAdults(m: Pick<WaterModel, "parts">): { says: string; open: string[] } | null {
  const of = m.parts.map(adultsOf);
  return of.length && of.every((x) => x !== null) && new Set(of.map((x) => JSON.stringify(x))).size === 1 ? of[0]! : null;
}

/** (T1811) A part on land the public may not enter: the release's own tag ("No public access"), and whether that land is ALL of it. Null: none of it, or
 *  under 1%. */
export type AccessOf = (partIx: number) => { readonly tag: string; readonly all: boolean } | null;
const NO_LAND: AccessOf = () => null;
/** How the release's sentence starts for land that covers the whole subject (its words are Python's, `SHARE_ALL`; the strongest tag's sentence first). */
const ALL_OF_IT = /^All of this (part|water) /, HARDLY = /^Under 1% of this (part|water) /;
/**
 * The `AccessOf` of one water, from the release's tags (the ones its page draws); a release without the file knows none. The tag stands on
 * a part that only touches such land too ("Under 1% of this water": Hayward Lake), so the share in its sentence decides.
 */
export const accessOfWater = (file: AccessTagsFile | null, ord: number): AccessOf => (partIx) => {
  const f = file?.part(ord, [partIx]), tag = f?.tags.find((t) => t.tier === "no_access")?.tag ?? null;
  return f && tag !== null && !HARDLY.test(f.text) ? { tag, all: ALL_OF_IT.test(f.text) } : null;
};

const allTag = (access: AccessOf, p: PartModel): string | null => { const a = access(p.partIx); return a?.all ? a.tag : null; };
/** (T1812, owner 2026-12-23) some of the water, not all of it, is on land the public may not enter */
const somePartsBarred = (m: Pick<WaterModel, "parts">, access: AccessOf): boolean =>
  m.parts.some((p) => access(p.partIx) !== null) && !m.parts.every((p) => allTag(access, p) !== null);
const neverOpen = (m: Pick<WaterModel, "parts">): boolean => m.parts.length > 0 && m.parts.every((p) => openWindows(p.year)?.length === 0);
/** (T1812) nobody may fish any part of it on any day: each is closed all year or all on land the public may not enter */
const nobodyFishes = (m: Pick<WaterModel, "parts">, access: AccessOf): boolean =>
  m.parts.length > 0 && m.parts.every((p) => allTag(access, p) !== null || openWindows(p.year)?.length === 0);
/** (T1988) every part is shut by a closure that somebody may open: that closure's own words ("Closed unless opened by Parks Canada"); else null. */
const openerOf = (m: Pick<WaterModel, "parts">): string | null => {
  const of = new Set(m.parts.map((p) => p.opener));
  return neverOpen(m) && of.size === 1 ? [...of][0]! : null;
};
/** "Closed all year", when no part opens on any day of its strip, and by whom when one local authority closed every part, or who may open it; else null. */
function closedAllYear(m: Pick<WaterModel, "parts">): string | null {
  if (!neverOpen(m)) return null;
  const opener = openerOf(m);
  if (opener) return opener;
  const by = new Set(m.parts.map((p) => p.closedBy));
  return SEARCH_RESULT_WORDS.closed(by.size === 1 ? [...by][0]! : null);
}

/**
 * (T1811) What a page's text for search engines must hold, asked of every water page of a build: it never says a water is open when no
 * part of it can be fished on any day (closed all year, or on land nobody may enter), and says so first when that land is all of it, or when
 * it is closed all year (a long name must not push that out for a shorter fact).
 */
export function descriptionProblem(m: Pick<WaterModel, "parts">, access: AccessOf, description: string): string | null {
  const barred = m.parts.map((p) => allTag(access, p));
  const never = nobodyFishes(m, access);
  const says = description.slice(description.indexOf("): ") + 1);   // after the name and place: a creek may be named Open
  if (never && /\bOpen\b/.test(says)) return `says Open of a water nobody may fish: ${description}`;
  if (m.parts.length && barred.every((t) => t !== null) && !says.startsWith(`: ${barred[0]!}`)) return `does not say ${barred[0]!} first: ${description}`;
  const shut = openerOf(m) ?? SEARCH_RESULT_WORDS.closed(null);
  if (never && barred.some((t) => t === null) && !says.startsWith(`: ${shut}`)) return `does not say ${shut} first: ${description}`;
  const adults = never || barred.every((t) => t !== null) ? null : closedToAdults(m);
  // the only open days it may name are those open to every angler (none, where the parts differ)
  const open = /\bOpen ([^.;]*)/.exec(says)?.[1];
  if (open !== undefined && m.parts.some((p) => adultsOf(p)) && open !== adults?.open.join(", ")) return `says Open ${open} of a water closed to most adults: ${description}`;
  if (adults && !says.startsWith(`: ${adults.says}`)) return `does not say ${adults.says} first: ${description}`;
  if (open !== undefined && m.parts.some((p) => p.someClosed) && !says.includes(SEARCH_RESULT_WORDS.someClosed)) return `does not say ${SEARCH_RESULT_WORDS.someClosed} ${description}`;
  if (open !== undefined && m.parts.some((p) => p.hoursClosed) && !says.includes(SEARCH_RESULT_WORDS.hoursClosed)) return `does not say ${SEARCH_RESULT_WORDS.hoursClosed} ${description}`;
  if (somePartsBarred(m, access) && !says.includes(SEARCH_RESULT_WORDS.someBarred)) return `does not say ${SEARCH_RESULT_WORDS.someBarred} ${description}`;
  return null;
}

/**
 * (T1042) THE FACTS OF A PAGE, in the page's own words, each TRUE ON EVERY DAY OF THE YEAR (the independent review built the
 * fixture on 24 days: Other fish rows and the Hooks line are the build day's, so a description from them changed with the day).
 * What is year-stable and read here: the open windows (`openWindows`, the strip's year), the vessel rules (the Boats section,
 * the same on every day: site.days.slow.test.ts sweeps a whole year to prove it) and the strip's marks that hold on every open day.
 * Only what every part says, no dated line, no day word.
 */
export function factsOf(m: Pick<WaterModel, "parts">, access: AccessOf = NO_LAND): string[] {
  if (m.parts.length === 0) return [];
  if (m.parts.every((p) => p.status === "tidal")) return [TIDAL_FACT];
  const out: string[] = [];
  // (T1811, owner 2026-12-22: "yes" to “No public access” first) land nobody may enter, on every part: that, and who closed the water;
  // never the days it is "open", nor how to fish it
  const barred = m.parts.map((p) => allTag(access, p)), shut = closedAllYear(m);
  if (barred.every((t) => t !== null)) return [barred[0]!, ...(shut ? [shut] : [])];
  const trim = (t: string) => t.replace(/[.\s]+$/, "");
  // (T1985) closed to most adults: that first, and then only the days open to every angler
  // (a part closed to them and another not, or on other days: no days are said, since none are right for every part)
  const adults = closedToAdults(m), w = adults ? adults.open : m.parts.some((p) => adultsOf(p)) ? null : openingsOf(m);
  if (adults) out.push(adults.says);
  // (T1812) the Seymour River: one part closed all year, the other all watershed land. Nobody may fish it, and the text says closed
  if (!w && nobodyFishes(m, access)) out.push(SEARCH_RESULT_WORDS.closed(null));
  if (w) {
    if (w.length === 0) { if (!adults) out.push(shut!); }
    else if (w[0] === "all year") out.push("Open all year");
    else if (w.length <= 4) out.push(`Open ${w.join(", ")}`);
  }
  const boats = (p: PartModel) => p.sections.filter((s) => s.title === "Boats").flatMap((s) => s.items).filter((i) => !i.head && !i.dated && !DAY_WORDS.test(i.text)).map((i) => trim(i.text));
  const first = boats(m.parts[0]!).find((b) => m.parts.every((p) => boats(p).includes(b)));
  if (first) out.push(first);
  const marks = m.parts.map(steadyMarks);
  out.push(...marks[0]!.filter((k) => marks.every((x) => x.includes(k))));
  return out;
}

/**
 * The meta description of a water page (and its og:description). (T622 G2) NO DAY-RELATIVE WORD: it is written once a
 * release. (T1042) It was one template on every page, which Google ignores
 * (developers.google.com/search/docs/appearance/snippet: identical descriptions on every page are not helpful), so it took a
 * passage of the page instead, the licence quote. Now: the water's name and place, then `factsOf` while they fit in 155
 * characters, a whole fact or none. A long name drops "fishing regulations", then "B.C.", before it drops a fact; with no
 * fact the text says so in whole words (`descriptionHasFacts` is how the build counts them), and is never cut mid-sentence.
 */
export function descriptionOf(m: WaterModel, label: string = m.name, town: string | null = null,
                              sameName: string | null = null, access: AccessOf = NO_LAND): string {
  // (T1425 pick B) a shared name says the composer's line ("Cariboo · near 100 Mile House"), unique among its namesakes
  const where = sameName ? sameName : town ? `near ${town}, ${waterRegions(m)}` : waterRegions(m);
  const heads = [`${label} fishing regulations, B.C. (${where}): `, `${label}, B.C. (${where}): `, `${label} (${where}): `];
  const facts = factsOf(m, access), shut = closedAllYear(m);
  // (T1811, owner 2026-12-22) the book's days, then that a tap shows what changed since: a notice moves them between two releases
  const dated = openingsOf(m) !== null && !m.parts.every((p) => allTag(access, p) !== null);
  // (T1812, owner 2026-12-23) land nobody may enter on some of it: said whatever else is left out
  // (T1988, owner 2026-12-25) and so is a closure on some of a water whose text names the days it is open
  const some = (somePartsBarred(m, access) ? ` ${SEARCH_RESULT_WORDS.someBarred}` : "")
    + (facts.some((f) => f.startsWith("Open ")) && m.parts.some((p) => p.someClosed) ? ` ${SEARCH_RESULT_WORDS.someClosed}` : "")
    // (T2118) and the hours nobody may fish in: "Open" of a day speaks for the day only
    + (facts.some((f) => f.startsWith("Open ")) && m.parts.some((p) => p.hoursClosed) ? ` ${SEARCH_RESULT_WORDS.hoursClosed}` : "");
  const said = (head: string, from: readonly string[], more: string): string[] => {
    const got: string[] = [];
    for (const f of from) if ((head + [...got, f].join("; ")).length + 1 + more.length <= DESC_MAX) got.push(f);
    return got;
  };
  // the first fact (open, closed, no access) in the shortest head before it is given up; a closure drops who closed it before that (never who may open it)
  const plain = facts.map((f) => (f === shut && !openerOf(m) ? SEARCH_RESULT_WORDS.closed(null) : f));
  for (const from of [facts, plain]) for (const more of dated ? [`${some} ${SEARCH_RESULT_WORDS.inSeason}`, some] : [some]) for (const head of heads) {
    const got = said(head, from, more);
    if (got.length && got[0] === from[0]) return `${head}${got.join("; ")}.${more}`;
  }
  if (some) for (const head of heads) if ((head + some.trim()).length <= DESC_MAX) return head + some.trim();
  // (T2118) a name so long that no head holds them all: never the open days without their warnings; the land nobody may enter is still said
  const barred = some.includes(SEARCH_RESULT_WORDS.someBarred) ? SEARCH_RESULT_WORDS.someBarred : null;
  if (barred) for (const head of heads) if ((head + barred).length <= DESC_MAX) return head + barred;
  const bare = some ? facts.filter((f) => !f.startsWith("Open ")) : facts;
  for (const head of heads) { const got = said(head, bare, ""); if (got.length) return `${head}${got.join("; ")}.`; }
  for (const head of heads) for (const tail of [FACTLESS_TAIL, FACTLESS_SHORT]) if ((head + tail).length <= DESC_MAX) return head + tail;
  return clip(`${label} (${where})`);   // a name too long for any whole sentence: the name, cut at a word
}
/** does the description hold a fact (the build's count of those that do not) */
export const descriptionHasFacts = (m: Pick<WaterModel, "parts">): boolean => factsOf(m).length > 0;

export function aboutBody(site: Site, asOf: string): string {
  const contact = site.contact ? `<p>Contact: <a href="mailto:${esc(site.contact)}">${esc(site.contact)}</a></p>` : "";
  return `<nav class="crumbs"><a href="/">Home</a> › About</nav><h1>About ${esc(site.name)}</h1>` +
    `<p class="asof">Last built <time datetime="${esc(asOf)}">${esc(asOf)}</time>.</p>` +
    `<p>${esc(site.name)} is a free, non-profit app that tells you whether a BC freshwater water is open to fishing, and what you can keep, in plain words.</p>` +
    `<h2>Where the rules come from</h2><p>The rules are read from the Province of British Columbia’s Freshwater Fishing Regulations Synopsis. ` +
    `River gauges come from Environment and Climate Change Canada and the Water Survey of Canada; salmon notices from Fisheries and Oceans Canada; ` +
    `stocking records from the Freshwater Fisheries Society of BC.</p>` +
    `<p>Every page on this site is built from the same release as the app, so the two never disagree.</p>` +
    `<div class="legal" data-nosnippet><p>${esc(NOT_LEGAL)} <a href="${esc(SYNOPSIS_PDF)}" rel="noopener">Official B.C. Synopsis (PDF)</a>.</p></div>` +
    `<p>If a rule looks wrong, tell me; every report gets a reply and a fix.</p>${contact}` +
    `<p><a class="app" href="${esc(site.origin)}/">Open the app</a></p>`;
}

/** where privacy questions go: a placeholder until the owner sets the mailbox up (an owner ask in its ticket) */
export const PRIVACY_EMAIL = "privacy@canifishthis.ca";
export const PRIVACY_EFFECTIVE = "2027-01-02";   // T2171: an answer about how clear a river is; before: T1737: the phone's own backup can hold the spots (the planned go-live day); before: T1386: the phone tells my server when a map starts (the install id); before: T1122, phone imagery goes to Mapbox

/** (owner 2026-10-29) THE PRIVACY POLICY. Every claim here is checked against the code (see T268): change the app, change this. */
/** (T1572, owner 2026-12-14: "Add one line (Rec.)", reworded "Reword the line (Rec.)") what a shared spot's link holds and what our server sees when it is opened on our map (the area, never the spot's name or note) */
export const SHARE_SPOT_PRIVACY = "If you share a spot, its place, name and note go in the link you send. We do not keep them. If the person you sent it to opens it on our map, our server sees the area so it can draw the map.";

/** (T1100 item 3) THE OPEN-SOURCE LICENCES PAGE: the same list the app's Sources page draws (core `noticesVM`, generated from the lockfile), each row linking our copy of its licence text. */
export function licencesBody(site: Site, asOf: string): string {
  const v = noticesVM();
  return `<nav class="crumbs"><a href="/">Home</a> › Open-source licences</nav><h1>Open-source licences</h1>` +
    `<p class="asof">Page last built <time datetime="${esc(asOf)}">${esc(asOf)}</time>.</p>` +
    `<h2>${esc(v.title)}</h2><p>${esc(v.intro)}</p><ul>` +
    v.rows.map((r) => `<li>${esc(r.name)}: ${esc(r.licence)}. <a href="${esc(r.url)}" aria-label="${esc(NOTICE_WORDS.textFor(r.name))}">${esc(NOTICE_WORDS.text)}</a></li>`).join("") +
    `</ul><p>${esc(site.name)} also shows this list in the app, under More, Sources and licences.</p>`;
}

export function privacyBody(site: Site, asOf: string): string {
  const mail = `<a href="mailto:${PRIVACY_EMAIL}">${PRIVACY_EMAIL}</a>`;
  return `<nav class="crumbs"><a href="/">Home</a> › Privacy policy</nav><h1>Privacy policy</h1>` +
    `<p class="asof">Effective ${PRIVACY_EFFECTIVE}. Page last built <time datetime="${esc(asOf)}">${esc(asOf)}</time>.</p>` +
    `<p>${esc(site.name)} is a free, non-profit app and website that shows BC freshwater fishing regulations. ` +
    `It has no accounts, no ads and no tracking. This page says what the app and this website do with your information.</p>` +
    `<h2>The short version</h2><ul>` +
    `<li>The spots you save and their photos stay on your device, and in your phone’s own backup if you have it on. I never see either, unless you press “Tell us” on a visit (see Saved spots). Apart from that, the app never sends me your GPS position. Three things that can show roughly where you were do leave it, all explained below: a saved spot’s place, rounded to about 1 km, goes to a weather service; a problem report you choose to send includes the middle of the map you were looking at; and an answer about how clear a river is, if you choose to send one, can name the stretch of it you tapped, and the place if you marked it on the map or sent it from a saved visit, to about 100 m.</li>` +
    `<li>The app sends me five things: a problem report, only when you press Send; your answer about how clear a river is, with a photo if you add one, only when you press Send; unless you switch it off, a short error report when the app itself fails; on an iPhone with notifications on, a push token so I can tell the app to check for new data; and, in the phone app, its random install id each time the app starts or comes back to the front, so I can count installs and keep Mapbox’s cost in check (see Counting map users).</li>` +
    `<li>I do not sell or share your information, and I use no advertising. The website counts visits with Cloudflare Web Analytics, which sets no cookies and records no identifier; the phone app does not use it.</li></ul>` +
    `<h2>Location</h2><p>If you allow it, the app uses your location while it is open, to show where you are on the map, ` +
    `to show what is near you, and to pin a spot where you are standing. It is used on your device and is not sent to me, apart from the place of a spot you send with “Tell us”. Three things described below can show roughly where you were: the weather request for a spot you pinned where you stood, the map centre in a problem report you choose to send, and the river, the stretch and the place in a clarity answer you choose to send. ` +
    `The app never uses your location in the background. You can turn the permission off in your phone settings; the map still works.</p>` +
    `<h2>Camera and photos</h2><p>The app asks for the camera or your photos only so you can attach a picture to a spot you saved, or add one to your answer about how clear a river is. ` +
    `The pictures of your spots stay on your device and are never sent to me. Your phone’s own backup can keep a copy. The picture in an answer is sent to me when you press Send.</p>` +
    `<h2>Saved spots</h2><p>Spots, notes and photos are stored on your device, and there is no account. I never see them, unless you press “Tell us” on a visit to a river: then I get how clear the water was, the day and the place, to about 100 m, but not your notes or the visit’s photos. If you pinned the spot where you stood, that place is where you were. You can take it off before you send. ` +
    `If your phone’s own backup is on, it can keep a copy in your Google account or iCloud. ` +
    `If you delete the app or clear its data, they are gone from the device and I cannot recover them. Your phone’s backup may bring them back when you install the app again.</p>` +
    `<h2>Sharing a spot</h2><p>${SHARE_SPOT_PRIVACY}</p>` +
    `<h2>Weather for a spot</h2><p>To show the weather at a spot you saved, the app sends that spot’s coordinates, rounded to about 1 km, and the date to ` +
    `<a href="https://open-meteo.com" rel="noopener">Open-Meteo</a>, a weather service, and shows what comes back. ` +
    `If you pinned the spot where you were standing, that is roughly where you were. ` +
    `Open-Meteo’s servers see your device’s IP address as any website would; I do not control their records. ` +
    `Nothing else about you is sent with the request.</p>` +
    `<h2>Downloads from my servers</h2><p>The app downloads the regulations, the map and river-gauge readings (including past days’ flow) and salmon notices from my servers, ` +
    `which run on Cloudflare. Each request carries the app’s version and, from the phone app, your phone’s system name and version (so I can tell old versions from new) ` +
    `and, as with any web request, your IP address, which Cloudflare handles to serve the request. ` +
    `These downloads are the same for everyone and do not include your location, your spots or any identifier (the one exception is the phone app’s install id, described under Counting map users). ` +
    `My servers, not the app, fetch the underlying data from Environment and Climate Change Canada and Fisheries and Oceans Canada. ` +
    `Looking for a newer version of the app itself goes through the store it came from: on an iPhone from the App Store, the app asks Apple’s App Store which version is current, and Apple sees that request and your IP address as any website would; on Android from Google Play, the check is Google Play’s own.</p>` +
    `<h2>Visit counts on the website</h2><p>The website (not the phone app) loads Cloudflare Web Analytics, which counts page visits so I can see how the site is used. ` +
    `It sets no cookies, stores nothing on your device and records no identifier; Cloudflare sees your IP address as it does for any request. ` +
    `Cloudflare may also run a short bot check on the website to keep automated traffic away.</p>` +
    `<h2>Map and satellite imagery</h2><p>The map is drawn from files on my servers. Its fonts and symbols come from my servers too. When you turn satellite imagery on, the app asks for picture tiles of the area ` +
    `you are looking at. The phone app asks Mapbox; the website asks Esri. That company sees those requests and your IP address. Satellite imagery needs the internet, except areas you save for offline use. The phone app's map is made by Mapbox. Each time the map opens, the app tells Mapbox, with a random number for this install, so Mapbox can count its users. Mapbox's own location data collection is turned off. Saving a satellite area for offline use downloads it from Mapbox. ${IMAGERY_KEPT_PRIVACY} ${IMAGERY_SAVED_PRIVACY}</p>` +
    `<h2>Sharing and directions</h2><p>Share makes a link to the water you are viewing (the water, the view, the place on the map and the day) and hands it to the app you pick. Directions, in the phone app, opens the map app you choose from your phone’s own list, with a spot’s parking point. Both happen only when you tap them, and what the other app does with what it receives follows that app’s own policy.</p>` +
    `<h2>Reporting a problem</h2><p>Sending a report is your choice, and the form shows exactly what will go. A report holds:</p><ul>` +
    `<li>the kind of problem and the words you wrote;</li>` +
    `<li>the details under “Include with your report” that you leave switched on (the water, part and section you were viewing, the day, the screen, ` +
    `the map colouring, the map’s layer, forecast day, zoom and centre (the middle of the map you were looking at, to about 100 m; if the map was centred on you, that is about where you were), the app version, data release, platform, ` +
    `the install id described below, and recent app errors);</li>` +
    `<li>your email address, only if you type one. It is used only to reply, and only if you tick “You may contact me”. It is stored in the same record as the install id, so a report with an email can be connected to you (and, through the same install id, to the error reports that install sent).</li></ul>` +
    `<p>Reports are stored privately on Cloudflare, are read only by me, and are not published. ` +
    `I do not store your IP address with a report: to limit abuse I keep only a salted one-way hash of it, which cannot be turned back into an address. ` +
    `Reports are deleted automatically 180 days after they are received, including any email in them. ` +
    `To have your report or email deleted sooner, write to ${mail}.</p>` +
    // (T2171, owner 2027-01-01) the answer's fields are core `ClarityAnswer`
    `<h2>How clear is the water</h2><p>On a river’s Conditions page, and on a visit you saved, you can tell me how clear the water is. Sending an answer is your choice. An answer holds:</p><ul>` +
    `<li>the river, and the stretch of it you tapped on the map;</li>` +
    `<li>the place on the river, to about 100 m, if you marked it on the map or sent it from a visit to a saved spot;</li>` +
    `<li>the time you pressed Send, and the day you saw the water;</li>` +
    `<li>how clear you said the water is, and what you measured, if you typed it;</li>` +
    `<li>a photo, if you add one. Your phone makes it smaller first, and leaves out where and when it was taken and with what camera;</li>` +
    `<li>the app version and data release.</li></ul>` +
    `<p>It holds no name, no email, no install id and not your GPS position, unless it is a spot you pinned where you stood. The stretch, the place and the day can show where someone was, but not who. ` +
    `Answers are stored privately on Cloudflare and are read only by me. I use them to check and improve the water clarity map. I may publish the map, but not single answers or photos. ` +
    `To limit abuse I keep a salted one-way hash of your IP address for a day’s counting, apart from the answers. ` +
    `Because an answer is not connected to you, I can’t find yours to delete it. Please leave people out of a photo. If you are in one, write to ${mail} with the river and the day, and I delete it. I keep the answers for as long as the clarity map is in use.</p>` +
    `<h2>App errors (crash reports)</h2><p>When the app hits an error it did not expect, it sends one short report to my own server on Cloudflare. ` +
    `I use no third-party crash-reporting service. This is on by default and you can turn it off at any time in More → Settings → Privacy → “Send crash reports”; ` +
    `when it is off nothing is sent. An error report holds only:</p><ul>` +
    `<li>the app version, whether it is a test or live build, your phone’s system name and version (or “web”), and the data release the app was using;</li>` +
    `<li>the kind of screen you were on — map, conditions, runs, spots, menu or a water page — and, when a water was open, that water’s id number in my data ` +
    `and how its page was set (which view and part, whether the whole water was shown, whether a search or a spot was open), and, when a part of the app could not be drawn, which part it was (for example the map key, a panel or search); never the water’s name, where you were or what you searched for;</li>` +
    `<li>an install id: a random number the app makes once on your device, so I can tell whether several errors came from one install or from many. ` +
    `It is not your device’s identifier or advertising identifier and is made from nothing about you or your device; the same id goes with a problem report you send, and if you type an email address in that report it is stored with the id in one record (see Reporting a problem). ` +
    `Uninstalling the app (or clearing its data) deletes it, and a new one is made;</li>` +
    `<li>the error itself: its type, its message with any quoted text, web address, e-mail address, coordinates and long numbers removed, and the app’s own code trace (file names and line numbers);</li>` +
    `<li>whether the error stopped the app, whether the phone closed the app while it was in the background, and the time.</li></ul>` +
    `<p>On Android the app also asks the phone, the next time it starts, why its last run ended. If the answer was a crash, a freeze (“app not responding”), ` +
    `or the system closing the app for memory or resource use, the app sends that reason, how busy the app was (foreground or background), ` +
    `how much memory it was using, the exit code and the time. It reads no crash dump or memory contents, and no screen or water is named for it. ` +
    `When the phone closed the app in the background to free memory, the report says so and is not counted as a crash. ` +
    `This follows the same switch and the same rules below.</p>` +
    `<p>An iPhone keeps no such record for the app, so when the app itself crashes on an iPhone it writes a short note on the device at that moment: ` +
    `the kind of fault (its signal, or the error’s type and message), whether the app was in front, how much memory it was using and the time. ` +
    `The next time it starts, the app sends that note under the same switch and the same rules below; it holds no crash dump, memory contents, screen or water.</p>` +
    `<p>It never includes your location, spots, photos, notes, searches, e-mail address or any device or advertising identifier (only the random install id above). ` +
    `Each different error is sent once per time the app runs, and only while you are online; an error that happens offline is not saved to send later, ` +
    `except one that stops the app, which is kept on your device and sent the next time the app starts (and deleted from your device if you have switched crash reports off). ` +
    `I keep one stored record per kind of error, with a count, the app versions and the install ids it was seen in; I do not store your IP address, ` +
    `and to limit abuse I keep only a salted one-way hash of it for a day’s counting. Error records are deleted automatically 90 days after the error was last seen.</p>` +
    // (T739) the push token: the owner's 2026-11-15 line ("Yes to both"), then his 2026-11-20 09:39 pick "Claude's edit":
    // iPhone / Apple only (no Android push), "I/my", and what the server keeps said whole. Change the app, change this.
    // (T1386, owner 2026-12-11: "Random install id") the phone map's start, counted by my own server because Mapbox bills by its monthly users.
    `<h2>Counting map users (phone app)</h2><p>The phone app’s map is made by Mapbox, which charges by how many different people use the map in a month, and gives me no way to see that number. ` +
    `So each time the phone app starts or comes back to the front (at most once every 30 minutes), whether or not you open the map, it sends my server the install id, the same random number described under App errors. ` +
    `Once the phone has shown the map, it also sends “yes, this phone has shown the map before”, so that an install that already had the map keeps it if I limit the map to current users. ` +
    `It sends no location, no water, no spot, no search and no device or advertising identifier. ` +
    `My server uses it for three things: to count how many different installs asked each month, so I can limit the map before the cost grows (the count is never lower than Mapbox’s); ` +
    `to tell me when that count passes set points; and to answer whether the map is on for this install, because I can switch off satellite and offline satellite saves, stop the map for new installs, or pause the phone map for everyone, without a new version of the app. ` +
    `Rules, lists and water pages keep working. The phone keeps the last answer, so a phone without a connection goes on with it. ` +
    `My server keeps only a salted one-way hash of the id, never the id itself, with the month it was last used. It is kept in its own store, apart from reports, error records and email addresses, and I do not join them. ` +
    `A month’s list of which installs asked is deleted after 3 months, and an install’s hash is deleted when that install has not asked for 400 days. ` +
    `I do not store your IP address with it: to limit abuse I keep only a salted one-way hash of it for a day’s counting. It is not backed up. ` +
    `Uninstalling the app or clearing its data deletes the id on your phone; a new one is made if you install again, and the old hash ages out as described.</p>` +
    `<h2>Push token</h2><p>On an iPhone, when notifications are on and at least one is set (a gauge alert or “New regulations data”), the app sends my server a push token for this phone: an address Apple issues so a message can reach the app. ` +
    `With it I keep only whether it is for Apple’s test or live push service and when it was registered. ` +
    `I use it only to send, through Apple’s push service, a silent signal telling the app to check for new data and, when a new data release is out and your download setting allows it, to start downloading it; ` +
    `the signal carries no words, no waters and no location. I do not receive your alerts, the waters you watch or where you are. ` +
    `I do not store your IP address with it: to limit abuse I keep only a salted one-way hash of it for a day’s counting. ` +
    `The token is deleted when you turn notifications off, or when Apple tells me it no longer works. ` +
    // (T1098 g) owner 2026-11-25: option 2, built by T1116 (PR #194): the page may go live only with or after the 0.9.1 app and the feeds worker deploy of T1116.
    `From version 0.10.0, the app sends the token only while this phone lets it show notifications and at least one is on; if you turn notifications off for the app in the phone’s settings, the app tells my server to delete the token the next time you open it. A token the app has not sent again for 30 days is deleted (the app sends it again about once a week when you open it), and it is not used after those 30 days. ` +
    `It is not linked to you or to an account and is not backed up.</p>` +
    `<h2>This website</h2><p>The website serves plain pages. It sets no cookies and runs no advertising or tracking scripts; the scripts it runs are these: the visit counter described above (Cloudflare Web Analytics); on a river gauge page, the page’s own script, which reads that gauge’s latest flow and the weather forecast when the page opens, the script for its chart, which reads that gauge’s readings from my server, and the “Join the test” card’s script; on the river gauges page, a script for its gauge search, which reads the list of gauges from this website and the gauges’ latest readings from my server; and on a region page, a script for its water search, which reads that region’s list of water names from this website when you start typing; and on the shared-spot page (/spot/), a script that reads the spot from the part of the address after the # sign, which your browser never sends to my server, and draws it on the page without making any request (the visit counter described above does not run on that page). None of them sets a cookie or sends what you type or where you are; if one of them fails, a short error record (never what you typed) may be sent to my server, handled as the app’s error records described above. ` +
    `Cloudflare, which hosts it, sees ordinary request information such as your IP address.</p>` +
    `<h2>No selling, no sharing</h2><p>I do not sell your information, and I do not share it for advertising. ` +
    `The services named above (Cloudflare, Open-Meteo, Esri, Mapbox, Apple for push and for the App Store version check, and Google Play for its update check) receive only the requests described here.</p>` +
    `<h2>Children</h2><p>The app is not aimed at children under 13 and does not knowingly collect their information. ` +
    `It asks for none beyond the optional report.</p>` +
    `<h2>Changes</h2><p>If this policy changes, this page will carry the new text and a new effective date.</p>` +
    // (owner 2026-10-29) Google Play's "delete data URL": the app's name, the steps, what is deleted and what is kept
    `<h2 id="delete">Deleting your data (Can I Fish This?)</h2>` +
    `<p>Spots, their photos, notes and settings live on your device: delete them in the app, or uninstall the app, and they are gone from it. If your phone’s own backup is on, it can keep its last copy in your Google account or iCloud; you delete that copy there. Your recent searches stay on your device.</p>` +
    `<p>To delete a problem report you sent (and any email address in it): write to ${mail} from that address, or with the date ` +
    `and the words of the report, and ask for it to be deleted. I delete it within 30 days and reply to confirm.</p>` +
    `<p>Crash reports hold no name, email or place, only the random install id, which on its own I cannot connect to a person. The one way it can be connected is a problem report you send with your email address: that report holds the email and the same install id in one record. Crash reports are deleted automatically 90 days after the error was last seen. ` +
    `Problem reports I am not asked to delete are deleted automatically 180 days after they are received. I keep nothing else about you, except the salted hash of the phone app’s install id described under Counting map users.</p>` +
    `<h2>Contact</h2><p>Questions, or a request to delete a report: ${mail}.</p>` +
    `<p><a class="app" href="${esc(site.origin)}/">Open the app</a></p>`;
}

export function notFoundBody(site: Site, regions: readonly number[]): string {
  return `<h1>Page not found</h1><p>That page is not here. Try a region:</p><ul>` +
    regions.map((r) => `<li><a href="/region/${r}">${esc(regionLabel(r))}</a></li>`).join("") +
    `</ul><p><a class="app" href="${esc(site.origin)}/">Open the app</a></p>`;
}

export interface Shell {
  readonly title: string; readonly description: string; readonly path: string; readonly body: string;
  readonly jsonld?: string; readonly image?: string; readonly cssHref: string; readonly robots?: string;
  /** (T1633) false: the page has its own Get the app block (a gauge page, the spot page), so the foot has no Play badge */
  readonly getApp?: false;
}

/**
 * (T1633, owner 2026-12-18: "can we add link to website and anywhere else that needs link?") THE FOOT'S STORE LINKS: each
 * public store's own badge (core's STORE_BADGES, 64 px tall with its clear space, as the app draws them; the App Store
 * first, Apple's rule) and the trademark lines the stores ask for where there is room. None while no store page is public.
 */
export function footStores(): string {
  const W = WEB_SPOTS_WORDS;
  const stores = ([["iphone", appStoreLink(), W.appStoreButton, W.appStoreTrademark, "foot-app-store"],
                   ["android", playStoreLink(), W.playButton, W.playTrademark, "foot-play"]] as const).filter((s) => s[1] !== null);
  if (stores.length === 0) return "";
  const badges = stores.map(([store, url, alt, , id]) => {
    const { width: w, height: h } = badgeDrawn(store);
    return `<a class="play" id="${id}" href="${esc(url!)}"><img src="${esc(STORE_BADGES[store].path)}" alt="${esc(alt)}" width="${w}" height="${h}"></a>`;
  }).join("");
  return `<div class="stores">${badges}</div>` + stores.map((s) => `<p class="tm" data-nosnippet>${esc(s[3])}</p>`).join("");
}

/** The head's page tags: title, description, canonical, robots, social cards, verification, JSON-LD. */
export function headOf(s: Omit<Shell, "body" | "cssHref">, site: Site): string {
  const url = `${site.origin}${s.path === "/" ? "/" : s.path}`;
  const ver = [site.verification.google ? `<meta name="google-site-verification" content="${esc(site.verification.google)}">` : "",
               site.verification.bing ? `<meta name="msvalidate.01" content="${esc(site.verification.bing)}">` : ""].join("");
  // (T406) a water's card is a 1200 x 630 PNG (share.ts): its size and type said, so a preview need not fetch it to lay it out
  const img = s.image ? `<meta property="og:image" content="${esc(site.origin + s.image)}">` +
      (s.image.endsWith(".png") ? `<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="${SHARE_W}"><meta property="og:image:height" content="${SHARE_H}">` : "") +
      `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(site.origin + s.image)}">`
    : `<meta name="twitter:card" content="summary">`;
  return `<title>${esc(s.title)}</title><meta name="description" content="${esc(s.description)}">` +
    `<link rel="canonical" href="${esc(url)}"><meta name="robots" content="${s.robots ?? "index,follow"}">` +
    `<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(site.name)}">` +
    `<meta property="og:title" content="${esc(s.title)}"><meta property="og:description" content="${esc(s.description)}"><meta property="og:url" content="${esc(url)}">` +
    `${img}${ver}${s.jsonld ? `<script type="application/ld+json">${s.jsonld}</script>` : ""}`;
}

/** the whole document */
export function shell(s: Shell, site: Site): string {
  return `<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `${headOf(s, site)}<style>${CRITICAL}</style><link rel="stylesheet" href="${esc(s.cssHref)}"></head><body>` +
    `<header class="top"><div><a href="/">${esc(site.name)}</a><a href="/about">About</a></div></header>` +
    `<main>${s.body}</main><footer>${s.getApp === false ? "" : footStores()}<span data-nosnippet>${esc(NOT_LEGAL)}</span> <a href="/privacy">Privacy policy</a> <a href="/open-source">Open-source licences</a></footer></body></html>`;
}
