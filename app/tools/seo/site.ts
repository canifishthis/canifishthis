/**
 * T193-T195 — THE WHOLE SITE FROM ONE RELEASE: water pages (T269: the app's own regs pane, prerendered — `waterPage`), About, region hubs, "open this weekend", "opening and closing
 * dates", "rule changes", sitemap, robots, slug map, share cards and the snapshot the next release is diffed against.
 * Everything is returned as in-memory files (`write.ts` puts them on disk); the pages are built from the release bundle only.
 *
 * Gates that throw (the release fails): a water the app would answer differently (verify.ts), JSON-LD that says what the page
 * does not, a duplicate title or description, a water no hub links to, a page count that differs from the sitemap's.
 */
import { NEARBY_WORDS, regionPageName, regionPath, REGIONS_PATH } from "@app/core";
import { createHash } from "node:crypto";
import type { RegsStore } from "@app/data/regs";
import { fitQuery, HOME, reduce, routeSearch, slugShard, SLUG_SHARDS } from "@app/ui";
import { spotPageHtml, spotPageScript } from "./spotPageBuild";
import { accessOfWater, aboutBody, licencesBody, privacyBody, CSS, SHARE_FONT, SHARE_GROUND, SHARE_H, SHARE_INK, SHARE_W, clip, descriptionOf, descriptionProblem, esc, headOf, NOT_LEGAL, branded, notFoundBody, regionLabel, shell, titleOf, waterRegion, waterRegions, type Release, type Site } from "./html";
import { aboutLd, checkJsonLd, gaugeLd, pageLd, waterLd } from "./jsonld";
import { appPage, everywhereRules, formerNames, listWaterOrds, managementUnits, nearestTowns, regionBox, rulesKey, waterModel, type Box, type BuildDay, type SalmonOf, type WaterModel } from "./model";
import { TOPICS, topicReader, type TopicKey } from "./topics";
import { assignSlugs, type MovedSlugs, type SlugMap, type Steps } from "./slug";
import { hasRules } from "./prerender";
import { verifyAgainstApp } from "./verify";
import { regionYear, yearCardHtml } from "./regionYear";
import { pageSize, type PageSize } from "./budget";
import { dotPicture, namesFile, regionLead } from "./regionMap";
import { isoDayWords, MORE_WORDS, type AccessTagsFile, type IndexPlace, type IndexWater, type SearchIndexData } from "@app/core";
import { gaugeSearchFile } from "./gaugeSearch";
import { gaugeFindScript, gaugeWordsProblems, searchGauges, chartInputsOf, chartScript, clientScript, findScript, LIVE, gaugeBody, gaugeDescription, gaugeModels, gaugesIndexBody, gaugeTitle, siteGaugeCardSvg, stationsFile, type GaugeModel, type GaugeRows } from "./gauges";
import type { StationClim } from "@app/data";

export interface PageRec {
  readonly path: string; readonly kind: "water" | "region" | "letter" | "topic" | "changes" | "about" | "privacy" | "licences" | "gauge" | "gauges" | "regions";
  /** the page; "" for a water page the build wrote out itself (T279: compressed, by a render thread; 19,000 panes are not held) */
  readonly html: string; readonly hash: string;
  readonly title: string; readonly description: string; readonly size: PageSize;
}
/**
 * (T279) A water page as made: its HTML (kept in `files`, checked here) — or, written out by a render thread (compressed),
 * only its numbers and what the thread's gates found (the same `checkWaterPage`).
 */
export type WaterMade = { readonly html: string } | { readonly html: null; readonly size: PageSize; readonly problems: readonly string[] };
/**
 * The gate a water page's HTML must pass: (T1643) its rules are on it, and its JSON-LD is held to the page (a water page, the
 * app's pane, carries no breadcrumb).
 */
export const checkWaterPage = (html: string, origin: string): string[] =>
  [...(hasRules(html) ? [] : ["the page has no rules on it"]), ...checkJsonLd(html, origin, ["WebPage", "Place"])];

export interface Snapshot {
  readonly release: string; readonly asOf: string;
  readonly pages: Readonly<Record<string, { readonly hash: string; readonly lastmod: string }>>;
  /** `hash`: the water's page words (lastmod); `rules`: what an angler must do there (`rulesKey`, T490: /changes) */
  readonly waters: Readonly<Record<string, { readonly slug: string; readonly name: string; readonly hash: string; readonly rules: string }>>;
  /** (T2159) the rules for all of B.C. by name, once: `rules` its content's hash, and the words /changes says of it */
  readonly everywhere: Readonly<Record<string, { readonly rules: string; readonly says: string; readonly page: number | null }>>;
}
/** (T2159) the snapshot's rules for all of B.C. */
export const everywhereSnapshot = async (store: RegsStore): Promise<Snapshot["everywhere"]> =>
  Object.fromEntries([...await everywhereRules(store)].map(([name, r]) => [name, { rules: rulesSha(r.key), says: r.says, page: r.page }]));

/** What makes a kept snapshot unfit to compare with, or null. (T490, T2159) Refused, never read as "every water changed". */
export function staleSnapshot(prev: Snapshot): string | null {
  const why = Object.values(prev.waters).some((w) => typeof w.rules !== "string") ? "has no rules hash (made before T490)"
    : !prev.everywhere ? "has no rules for all of B.C. (made before T2159)" : null;
  return why && `seo: the previous snapshot (${prev.release}) ${why}; rewrite it, keeping its pages: ` +
    `node tools/build-seo.mjs --release-dir <${prev.release} folder> --snapshot-only --keep-pages`;
}

/** (T2159) A rule for all of B.C. whose content moved. One that is new, gone, or no longer for all of B.C. moves every water's own key instead. */
export interface EverywhereChange { readonly says: string; readonly was: string; readonly page: number | null }
export function everywhereChanges(was: Snapshot["everywhere"], now: Snapshot["everywhere"]): EverywhereChange[] {
  return Object.keys(now).sort().filter((n) => n in was && was[n]!.rules !== now[n]!.rules)
    .map((n) => ({ says: now[n]!.says, was: was[n]!.says, page: now[n]!.page }));
}
/** The lines /changes says them with, above the list of waters; nothing when none changed. */
export function everywhereHtml(xs: readonly EverywhereChange[]): string {
  if (!xs.length) return "";
  return `<h2>Rules for all of B.C. changed (${xs.length})</h2><ul>${xs.map((x) => `<li><p>Now: ${esc(x.says)}${x.page === null ? "" : ` (Synopsis page ${x.page})`}</p>` +
    `<p>${x.was === x.says ? "This sentence is the same as before. A detail of the rule changed." : `Before: ${esc(x.was)}`}</p></li>`).join("")}</ul>`;
}
/**
 * (T529) The /changes split, one function for the page and for the cheap pre-check (`build-seo.mjs --check-changes`): a water
 * whose rules key (`rulesKey`: what applies where) moved, a water the previous release did not list, one it listed and this
 * one does not.
 */
export function changesOf(was: Snapshot["waters"], ids: readonly string[], rules: ReadonlyMap<string, string>):
    { added: Set<string>; changed: Set<string>; gone: string[] } {
  const now = new Set(ids);
  return { added: new Set(ids.filter((id) => !(id in was))), changed: new Set(ids.filter((id) => id in was && was[id]!.rules !== rules.get(id))),
           gone: Object.keys(was).filter((id) => !now.has(id)) };
}
export interface BuildOpts {
  readonly store: RegsStore; readonly site: Site; readonly release: Release; readonly on: BuildDay;
  readonly slugMap: SlugMap; readonly previous: Snapshot | null;
  /** (T1837) addresses that open another water's page (moved-slugs.json); absent: none */
  readonly moved?: MovedSlugs;
  /** (T2126) what the release says a gone id became (`item_alias`), or null; absent: not asked */
  readonly becomes?: (id: string) => Promise<string | null>;
  /** (T1811) the release's access tags, for the text search engines show; null: a release (the regs fixture) that ships none */
  readonly access: AccessTagsFile | null;
  /** the release's salmon, for DFO's closures to all fishing (T1780, model.ts `appPage`) and the salmon list (T1705, topics.ts); null: the
   *  release has none */
  readonly salmon: SalmonOf;
  /** a region with more waters than this lists them on A-Z pages, not on its hub (default 400) */
  readonly hubSplitAt?: number;
  /** (T1987) a topic's list with more waters than this has a page per letter (default `LIST_SPLIT_AT`) */
  readonly listSplitAt?: number;
  /**
   * (T269) THE WATER PAGE: the app's own document with the water's regs pane prerendered in it (build.ts over pane.tsx and
   * prerender.ts), given the page's head tags and (T1152) every page's slug by its water, for the box of nearby waters. There is no other water page.
   */
  readonly waterPage: (m: WaterModel, head: string, file: string, slugs: ReadonlyMap<string, string>) => Promise<WaterMade>;
  /** (T1643) called for each water as it is read: its pane can be drawn now, before its page's head is known (panePool.ts `draw`) */
  readonly drawAhead?: (id: string) => void;
  /** (T1643) the caller's own checks that need no water page, asked before the pages are waited for: [] = none failed */
  readonly early?: (made: { readonly files: ReadonlyMap<string, string>; readonly pages: readonly PageRec[]; readonly gauges: readonly GaugeModel[] }) => readonly string[];
  /** build only these waters (item ids): a sample to look at, never a release's site */
  readonly only?: ReadonlySet<string>;
  /** (T487) the release's gauges and the waters each serves (gauges.ts `readGaugeRows`); null: the release has none */
  readonly gauges?: GaugeRows | null;
  /** (T1039) each station's climatology from the same release (gauges.ts `readGaugeClim`), written into its page for the chart */
  readonly gaugeClim?: ReadonlyMap<string, readonly StationClim[]> | null;
  /**
   * (T1107) the release's whole search index data (`WaterSource.searchIndex`), cut for the /gauges search (gaugeSearch.ts).
   * Absent: the unit-test shape of a build, whose /gauges page has the list alone.
   */
  readonly gaugeSearch?: SearchIndexData<IndexWater, IndexPlace> | null;
  /** (T1039) the app's faces as `@font-face` rules (pane.tsx `fontFaceCss`), for the chart's words; absent: no app export */
  readonly gaugeFonts?: string | null;
  /**
   * (T1425 pick B) the composer's shared-name lines (`sameNameOfIndex`: item -> "Cariboo · near 100 Mile House"), for the
   * titles and descriptions. Absent or empty: a release cut before `item_place`, whose titles keep the old "near <town>" /
   * "no. k".
   */
  readonly sameNames?: { readonly lines: ReadonlyMap<string, string> } | null;
}
export interface SiteBuild {
  readonly files: ReadonlyMap<string, string>; readonly pages: readonly PageRec[];
  /** (T1039) the binary files the site build itself makes: the gauge chart's pictures */
  readonly binary: ReadonlyMap<string, Uint8Array>;
  readonly slugSteps: Steps; readonly slugMap: SlugMap; readonly removed: readonly { id: string; slug: string; region: number }[];
  /** (T1837) the moved addresses and the path each opens; kept addresses that hold another water's name */
  readonly moved: readonly { slug: string; to: string }[]; readonly misnamed: readonly string[];
  readonly snapshot: Snapshot; readonly models: readonly WaterModel[]; readonly cssHref: string; readonly regions: readonly number[];
  /** (T1987) the addresses of the regions' topic lists that hold no water: they have no page, and open the region's */
  readonly noList: readonly string[];
  /** (T487) the gauge pages built */
  readonly gauges: readonly GaugeModel[];
}

/** (T1673) a count of waters in words: "1 water", "12 waters" */
export const watersOf = (n: number) => `${n} ${n === 1 ? "water" : "waters"}`;
const sha = (s: string, n = 16) => createHash("sha256").update(s).digest("hex").slice(0, n);
/** (T529) a water's rules key as the snapshot keeps it */
export const rulesSha = (key: string): string => sha(key);
/** A topic page's description in a search result: whose rules it links to (the salmon list's are DFO's). */
export const topicDescription = (key: string, hub: string, total: number): string =>
  clip(`${hub} for ${total} B.C. freshwater ${total === 1 ? "water" : "waters"}, by region, each linking to the rule in plain words from ${key === "salmon" ? "Fisheries and Oceans Canada (DFO)" : "the provincial synopsis"}.`);
const outFile = (path: string) => `${path.slice(1)}/index.html`;
/**
 * (T605, owner 2026-11-10) THE LIST PAGES CARRY NAMES AND LINKS, never an open / closed word: the site is built once a
 * release, so a day-relative word is right only on the day it was built. The app (the map, a water's page) works out open
 * and closed for the day itself. The pages that were all about "today" (what is open this weekend, waters
 * opening and closing soon) are gone: hosting.ts `REMOVED_PAGES` 301s their addresses to the region page, and they are in no sitemap.
 */
/**
 * the live app's map: it opens on the current day (a link carries no `date`) and works out open / closed itself; (T1010, owner
 * 2026-11-22) framed on `box` — a region page's waters (`regionBox`), read from the release — by the start link's `fit`
 */
export const mapLink = (site: Site, box: Box): string => `${site.origin}/${fitQuery(box)}`;

/**
 * (T1987) The most names one page lists. Region 7's trout list (3,176 names) was 35,704 B gzip, over the page limit (`BUDGET.htmlGzipBytes`, 30,720),
 * and the build stopped; a name is about 11 B, so this many are about 23 KB.
 */
export const LIST_SPLIT_AT = 2000;

/** A-Z buckets of a region's waters ("0" = a name that does not start with a letter), in letter order */
function groupByLetter(ws: readonly WaterModel[]): Map<string, WaterModel[]> {
  const g = new Map<string, WaterModel[]>();
  for (const m of ws) { const c = m.name.normalize("NFKD").trim()[0]?.toUpperCase() ?? "0", k = /[A-Z]/.test(c) ? c : "0"; g.set(k, [...(g.get(k) ?? []), m]); }
  return new Map([...g].sort((a, b) => (a[0] === "0" ? 1 : b[0] === "0" ? -1 : a[0] < b[0] ? -1 : 1)));
}

/** stable under a changed date: the "as of" times, and (T1705) the same date in the JSON-LD, are what a rebuild on another day moves */
const stable = (html: string) => html.replace(/<time [^>]*>[^<]*<\/time>/g, "<time/>").replace(/"dateModified":"[^"]*"/g, '"dateModified":""');

/** (T622 G2) what a water's share picture says under its name: nothing that depends on the day it was drawn */
export const SHARE_LINE = "Season, what you can keep, gear and limits";
/** (T1837, r33-site-2, Dawson 2026-12-24: "yes") every region the water runs through, as the description beside the picture says */
export function shareSvg(m: Pick<WaterModel, "name" | "focus" | "region" | "regions">, site: Pick<Site, "name" | "origin">): string {
  const words = m.name.split(" "), lines: string[] = [""];
  for (const w of words) { if ((lines.at(-1) + " " + w).trim().length > 26 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = (lines.at(-1) + " " + w).trim(); }
  const t = lines.slice(0, 3).map((l, i) => `<text x="64" y="${190 + i * 84}" font-size="72" font-weight="700">${esc(l)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHARE_W}" height="${SHARE_H}" viewBox="0 0 ${SHARE_W} ${SHARE_H}" font-family="${SHARE_FONT}">` +
    `<rect width="${SHARE_W}" height="${SHARE_H}" fill="${SHARE_GROUND}"/><g fill="${SHARE_INK}">${t}` +
    `<text x="64" y="470" font-size="40">${esc(SHARE_LINE)}</text>` +
    `<text x="64" y="560" font-size="34" opacity=".85">${esc(site.name)} · ${esc(waterRegions(m))} · ${esc(site.origin.replace("https://", ""))}</text></g></svg>`;
}

export async function buildSite(o: BuildOpts): Promise<SiteBuild> {
  const { store, site, release, on } = o;
  const asOf = on.iso;
  // ── the waters ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const models: WaterModel[] = [];
  for (const ord of await listWaterOrds(store)) {
    const m = await waterModel(store, o.salmon, ord, on);
    if (m && m.region >= 1 && (!o.only || o.only.has(m.id))) { models.push(m); o.drawAhead?.(m.id); }
    // a turn between waters: the reads answer at once, and the render threads' messages would wait for the last water
    if (o.drawAhead) await new Promise((turn) => setImmediate(turn));
  }
  // every water's model held to the app's own pages (verify.ts); (T917) run while the render threads draw the water pages
  // (it was ~70 s of the main thread before the first page was asked for), and gated before any page is awaited
  const verifyApp = async (): Promise<void> => {
    const differ: string[] = [];
    for (const m of models) {
      if (o.drawAhead) await new Promise((turn) => setImmediate(turn));   // as above
      const pages = await Promise.all(m.parts.map((p) => appPage(store, o.salmon, m.id, p.partIx, on)));
      differ.push(...verifyAgainstApp(m, pages));
    }
    if (differ.length) throw new Error(`seo: ${differ.length} page(s) differ from the app:\n${differ.slice(0, 20).join("\n")}`);
  };
  const bad: string[] = [];

  const towns = await nearestTowns(store), units = await managementUnits(store);
  // (T1011) a renamed water's former names ("formerly Chilko Lake"): in its title, description and JSON-LD, so a search for the old name finds it
  const formerly = await formerNames(store);
  const { map: slugMap, removed: gonePages, steps: slugSteps, misnamed } = assignSlugs(models.map((m) => ({ id: m.id, name: m.name, region: m.region, town: towns.get(m.id) ?? null, mus: units.get(m.id) ?? [] })), o.slugMap, o.moved);
  const slugOf = (id: string) => slugMap.waters[id]!.slug;
  const byName = (a: WaterModel, b: WaterModel) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  const regions = [...new Set(models.flatMap((m) => m.regions))].sort((a, b) => a - b);
  const regionMemo = new Map<number, WaterModel[]>();
  const inRegion = (r: number) => { let l = regionMemo.get(r); if (!l) regionMemo.set(r, l = models.filter((m) => m.regions.includes(r)).sort(byName)); return l; };
  const cssHref = `/assets/site.${sha(CSS, 10)}.css`;
  const waterPath = (m: WaterModel) => `/water/${slugOf(m.id)}`;
  // (T1837) a moved address opens its water's page, or that water's region once the water has none; never a page of the site
  const live = new Map(models.map((m) => [m.id, slugOf(m.id)])), liveSlugs = new Set(live.values());
  const moved = Object.entries(o.moved ?? {}).map(([slug, id]) => {
    const e = slugMap.waters[id];
    if (!e) throw new Error(`seo: moved-slugs.json sends ${slug} to ${id}, which has no address in slug-map.json`);
    if (liveSlugs.has(slug)) throw new Error(`seo: moved-slugs.json moves ${slug}, which is the address of a page`);
    return { slug, to: live.has(id) ? `/water/${e.slug}` : `/region/${e.region}` };
  });
  // (T2126) a gone water that is part of another one now opens that one: the 35 Okanagan oxbows that were pages of their own
  const became = new Map<string, string>();
  for (const r of gonePages) {
    if (r.slug in (o.moved ?? {})) continue;
    const now = await o.becomes?.(r.id) ?? null;
    if (now !== null && live.has(now)) became.set(r.slug, `/water/${live.get(now)!}`);
  }
  moved.push(...[...became].map(([slug, to]) => ({ slug, to })));
  const removed = gonePages.filter((r) => !(r.slug in (o.moved ?? {})) && !became.has(r.slug));

  const pages: PageRec[] = [];
  const files = new Map<string, string>(), binary = new Map<string, Uint8Array>();
  const add = (kind: PageRec["kind"], path: string, html: string, hash = sha(stable(html))) => {
    // the gates that read a page's HTML run here, as it is made: JSON-LD held to the page, its title and description
    bad.push(...(kind === "water" ? checkWaterPage(html, site.origin) : checkJsonLd(html, site.origin)).map((x) => `${path}: ${x}`));
    const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "", description = /<meta name="description" content="([^"]*)">/.exec(html)?.[1] ?? "";
    pages.push({ path, kind, html, hash, title, description, size: pageSize(path, html) });
    files.set(outFile(path), html);
  };
  const shellOf = (path: string, title: string, description: string, body: string, ld: string, image?: string, regionNav = true, getApp?: false) =>
    shell({ title, description, path, body: body + (regionNav ? regionFooter() : ""), jsonld: ld, cssHref, ...(image ? { image } : {}), ...(getApp === false ? { getApp } : {}) }, site);
  /** the build date is shown (the JSON-LD `dateModified` must be on the page); it is a date, never "today" */
  /** (T1737) the rule book's last day beside it, in the words the app's sources page has: a page still up after the book ended says so */
  const validTo = isoDayWords(release.validUntil);
  const built = () => `Rules built <time datetime="${asOf}">${asOf}</time>.${validTo ? ` ${esc(MORE_WORDS.data.when.validTo(validTo))}.` : ""}`;
  const regionFooter = () => regions.length
    ? `<nav class="small" aria-label="Regions"><p>Browse by region: ${regions.map((r) => `<a href="${regionPath(r)}">${esc(regionLabel(r))}</a>`).join(" · ")}</p></nav>` : "";

  // ── water pages ────────────────────────────────────────────────────────────────────────────────────────────────────
  const titles = new Map<string, string>(), descriptions = new Map<string, string>();
  const unique = (what: Map<string, string>, v: string, path: string) => {
    const was = what.get(v);
    if (was) bad.push(`${path} and ${was} share a ${what === titles ? "title" : "description"}: ${v}`);
    what.set(v, path);
  };
  const byId = new Map(models.map((m) => [m.id, m]));
  const gauges = o.gauges ? gaugeModels(o.gauges, (item) => { const m = byId.get(item); return m ? { id: m.id, name: m.name, path: waterPath(m) } : null; }, o.gaugeClim) : [];
  const waterHash = new Map<string, string>(), waterRules = new Map<string, string>();
  const made: { path: string; hash: string; title: string; description: string; page: Promise<WaterMade> }[] = [];
  /** (T1705) each water's topics, region by region: what its parts in that region have */
  const waterTopics = new Map<string, ReadonlyMap<number, ReadonlySet<TopicKey>>>();
  const topicsOf = topicReader(store, on, o.salmon ? await o.salmon.salmon() : null);
  const nameCount = new Map<string, number>(), sameQual = new Map<string, WaterModel[]>();
  for (const m of models) {
    nameCount.set(m.name, (nameCount.get(m.name) ?? 0) + 1);
  }
  const composed = !!o.sameNames?.lines.size;
  const qualOf = (x: WaterModel) => ((nameCount.get(x.name) ?? 0) > 1 ? (towns.get(x.id) ? `near ${towns.get(x.id)}` : waterRegion(x)) : "");
  for (const m of models) { const k = `${m.name}|${qualOf(m)}`; const l = sameQual.get(k); if (l) l.push(m); else sameQual.set(k, [m]); }
  for (const m of models) {
    const path = waterPath(m);
    // two waters with one name keep distinct titles: where they are (nearest town, else the region), then "no. k" if that repeats
    const town = towns.get(m.id) ?? null;
    const qual0 = (x: WaterModel) => ((nameCount.get(x.name) ?? 0) > 1 ? (towns.get(x.id) ? `near ${towns.get(x.id)}` : waterRegion(x)) : "");
    const twins = [...(sameQual.get(`${m.name}|${qual0(m)}`) ?? [])].sort((x, y) => x.id.localeCompare(y.id));
    const was = formerly.get(m.id) ?? [], wasWords = was.length ? `formerly ${was.join(" / ")}` : "";
    // (T1425 pick B) the one composer's line where the release ships the points; a water SEO counts as shared that the
    // composer gave no line is a defect by name. A release before `item_place`: the old qualifier.
    const line = composed ? o.sameNames!.lines.get(m.id) ?? null : undefined;
    if (line === null && (nameCount.get(m.name) ?? 0) > 1) bad.push(`${path}: ${m.name} shares its name but has no shared-name line (T1425)`);
    const qual = line !== undefined ? line ?? ""
      : qual0(m) && twins.length > 1 ? `${qual0(m)}, no. ${twins.indexOf(m) + 1}` : qual0(m);
    const title = titleOf(m.name, site, [wasWords, qual].filter(Boolean).join(", "));
    const label = line !== undefined ? m.name : `${m.name}${/no\. \d+$/.exec(qual)?.[0] ? ` ${/no\. \d+$/.exec(qual)![0]}` : ""}`;
    const access = accessOfWater(o.access, m.ord);
    const description = descriptionOf(m, `${label}${wasWords ? ` (${wasWords})` : ""}`, town, line ?? null, access);
    const wrong = descriptionProblem(m, access, description);
    if (wrong) bad.push(`${path}: the text for search engines ${wrong}`);
    unique(titles, title, path); unique(descriptions, description, path);
    const hash = sha(JSON.stringify(m.parts.map((p) => [p.label, p.sections.filter((s) => s.title !== "Why it is closed").map((s) => [s.title, s.items.filter((i) => !i.dated)])])));
    waterHash.set(m.id, hash);
    waterRules.set(m.id, rulesSha(await rulesKey(store, m.ord)));
    const head = headOf({ title, description, path, jsonld: waterLd(m, path, title, site, was), image: `/share/${slugOf(m.id)}.png` }, site);
    // (T279) asked at once, all of them: the build's render threads take them in parallel; kept in order below
    const page = o.waterPage(m, head, outFile(path), live);
    page.catch(() => {});   // said by `waterPages`, below
    made.push({ path, hash, title, description, page });
    // (T406) the card's source: build.ts draws it as `share/<slug>.png` (share.ts) and ships the PNG only
    files.set(`share/${slugOf(m.id)}.svg`, shareSvg(m, site));
  }
  // (T1643) a page that cannot be made, or that a check refuses, stops the build when it happens, not after the last page
  const waterPages = Promise.all(made.map(async (w) => {
    const p = await w.page;
    if (p.html === null && p.problems.length) throw new Error(`seo: the build stopped at the first page refused (others may have the same):\n${p.problems.map((x) => `${w.path}: ${x}`).join("\n")}`);
    return p;
  }));
  waterPages.catch(() => {});   // awaited below: said there

  // ── topic hubs: waters by what their rules say (steelhead, salmon, trout, bait ban, fly only, closed, boats) ──────────────────
  for (const m of models) {
    if (o.drawAhead) await new Promise((turn) => setImmediate(turn));   // as above: the render threads are drawing
    const parts = await topicsOf(m.ord, m.id, m.parts);
    waterTopics.set(m.id, new Map(m.regions.map((r) => [r, new Set(m.parts.filter((p) => p.regions.includes(r)).flatMap((p) => [...parts.get(p.partIx)!]))])));
  }
  const topicWaters = (r: number, k: TopicKey) => inRegion(r).filter((m) => waterTopics.get(m.id)?.get(r)?.has(k));

  // ── region hubs (T195) ─────────────────────────────────────────────────────────────────────────────────────────────
  // (T1010) every region's box, from its waters' parts in the release; a region with none cannot be framed: the build stops
  const boxOf = new Map<number, Box>();
  for (const r of regions) { const b = regionBox(models, r); if (b) boxOf.set(r, b); else bad.push(`${regionPath(r)}: no part of its waters has a place to frame the map on`); }
  /** (T1010) the region's "Open the map" card: the app framed on the region */
  const mapCard = (r: number) => boxOf.has(r)
    ? `<div class="card"><p>To see which waters are open, open the map. It opens on the current day and colours every water for it.</p>` +
      `<a class="app" href="${esc(mapLink(site, boxOf.get(r)!))}">Open the map of ${esc(regionLabel(r))}</a></div>` : "";
  /** (T1011) a water in a list, with its former name where it was renamed ("Tŝilhqox Biny, formerly Chilko Lake") */
  const tagged = (s: string) => ` <span class="tag">${esc(s)}</span>`;
  /** (T1705) and, where several waters have its name, the shared-name line its title carries ("Cariboo · near 100 Mile House") */
  const whereOf = (m: WaterModel) => o.sameNames?.lines.get(m.id) ?? null;
  const listItem = (m: WaterModel) => `<li><a href="${waterPath(m)}">${esc(m.name)}</a>` +
    `${formerly.has(m.id) ? tagged(`formerly ${formerly.get(m.id)!.join(" / ")}`) : ""}${whereOf(m) ? tagged(whereOf(m)!) : ""}</li>`;
  const findJs = findScript(), findHref = `/assets/region-find.${sha(findJs, 10)}.js`;
  files.set(findHref.slice(1), findJs);
  for (const r of regions) {
    const ws = inRegion(r), path = regionPath(r), name = regionLabel(r), full = regionPageName(r);
    const list = (xs: readonly WaterModel[]) => `<ul class="cols">${xs.map(listItem).join("")}</ul>`;
    const letters = ws.length > (o.hubSplitAt ?? 400) ? groupByLetter(ws) : null;
    // (T1152) the number first (people search "region 2 fishing regulations"), then the name; the site's name where it fits
    const title = branded(`${full} fishing regulations, B.C.`, site);
    // (T1010, owner 2026-11-22: option B) the first screen: a dot picture of the region's waters, the "Open the map" button under
    // it (the app, framed on the region), and a search for a water; the crawlable lists below
    const pic = boxOf.has(r) ? dotPicture(models, r, boxOf.get(r)!) : null;
    let lead = mapCard(r);
    if (pic) {
      const names = namesFile(ws, waterPath, formerly, whereOf), namesHref = `/assets/region-${r}.${sha(names, 10)}.json`;
      files.set(namesHref.slice(1), names);
      lead = regionLead(name, pic, `<a class="app" href="${esc(mapLink(site, boxOf.get(r)!))}">Open the map of ${esc(name)}</a>`, namesHref, findHref, { crash: LIVE.crash, env: LIVE.env, release: release.id });
    } else if (boxOf.has(r)) bad.push(`${path}: no water has a place to draw the picture of the region`);
    const body = `<nav class="crumbs"><a href="/">Home</a> › ${esc(name)}</nav><h1>${esc(full)} fishing regulations</h1>` +
      // (owner 2026-11-10, T605) the live map, opening on the current day: the app says open or closed; (T1010) framed on the region
      lead +
      `<p>${watersOf(ws.length)} in ${esc(full)}, B.C., with the full rules in plain words.</p>` +
      `<ul>` +
      TOPICS.filter((t) => topicWaters(r, t.key).length).map((t) => `<li><a href="${path}/${t.key}">${esc(t.hub)} in ${esc(name)}</a> (${topicWaters(r, t.key).length})</li>`).join("") + `</ul>` +
      yearCardHtml(name, regionYear(ws, r)) +
      (letters ? `<h2>Waters in ${esc(name)} by first letter</h2><ul class="cols">${[...letters].map(([l, xs]) => `<li><a href="${path}/waters-${l.toLowerCase()}">${l === "0" ? "Other" : l} (${xs.length})</a></li>`).join("")}</ul>`
        : `<h2>All waters in ${esc(name)}</h2>${list(ws)}`) +
      `<div class="legal" data-nosnippet><p>${built()} This is not a legal document. Check the official B.C. Synopsis before you fish.</p></div>`;
    const description = clip(`Full BC freshwater fishing regulations for ${watersOf(ws.length)} in ${full}: what you can keep and when each water is open, in plain words.`);
    unique(titles, title, path); unique(descriptions, description, path);
    add("region", path, shellOf(path, title, description, body, pageLd(site, path, title, asOf, [["Home", "/"], [name, path]])));
    for (const [l, xs] of letters ?? []) {
      const lp = `${path}/waters-${l.toLowerCase()}`, lname = l === "0" ? "other names" : `names starting with ${l}`;
      const lt = branded(`${name} waters, ${l === "0" ? "other" : l}`, site);
      const ld = clip(`${watersOf(xs.length)} in ${name} with ${lname}: the full rules for each, in plain words.`);
      const lb = `<nav class="crumbs"><a href="/">Home</a> › <a href="${path}">${esc(name)}</a> › ${l === "0" ? "Other" : l}</nav><h1>${esc(name)} waters: ${esc(lname)}</h1>` +
        `<p>${watersOf(xs.length)}.</p>${mapCard(r)}${list(xs)}` +
        `<div class="legal" data-nosnippet><p>${built()} This is not a legal document. Check the official B.C. Synopsis before you fish.</p></div>`;
      unique(titles, lt, lp); unique(descriptions, ld, lp);
      add("letter", lp, shellOf(lp, lt, ld, lb, pageLd(site, lp, lt, asOf, [["Home", "/"], [name, path], [l === "0" ? "Other" : l, lp]])));
    }
  }

  // (T1152, owner 2027-01-01) every region on one plain page: where the app's first-visit notice links ("Waters by region")
  if (regions.length) {
    const path = REGIONS_PATH, h1 = NEARBY_WORDS.regions, title = branded(`${h1}, B.C.`, site);
    const body = `<nav class="crumbs"><a href="/">Home</a> › ${esc(h1)}</nav><h1>${esc(h1)}</h1>` +
      `<ul>${regions.map((r) => `<li><a href="${regionPath(r)}">${esc(regionPageName(r))}</a> (${inRegion(r).length})</li>`).join("")}</ul>` +
      `<div class="legal" data-nosnippet><p>${built()} This is not a legal document. Check the official B.C. Synopsis before you fish.</p></div>`;
    const description = clip(`The rivers and lakes of B.C. in ${regions.length} fishing regions, with the full rules for each water in plain words.`);
    unique(titles, title, path); unique(descriptions, description, path);
    // no second list of the regions under this one
    add("regions", path, shellOf(path, title, description, body, pageLd(site, path, title, asOf, [["Home", "/"], [h1, path]]), undefined, false));
  }

  const noList = regions.flatMap((r) => TOPICS.filter((t) => !topicWaters(r, t.key).length).map((t) => `${regionPath(r)}/${t.key}`));
  for (const t of TOPICS) {
    const rows = regions.map((r) => [r, topicWaters(r, t.key)] as const).filter(([, w]) => w.length);
    if (!rows.length) continue;
    const ipath = `/topic/${t.key}`, ititle = branded(`${t.hub} in B.C.`, site);
    const total = new Set(rows.flatMap(([, w]) => w.map((m) => m.id))).size;   // (T1705) a water in two regions is one water
    const idesc = topicDescription(t.key, t.hub, total);
    const ibody = `<nav class="crumbs"><a href="/">Home</a> › ${esc(t.hub)}</nav><h1>${esc(t.hub)} in B.C.</h1>` +
      `<p>${watersOf(total)} ${total === 1 ? "has" : "have"} a rule on this, listed by region. Each water page has the full rule.</p>` +
      `<ul>${rows.map(([r, w]) => `<li><a href="${regionPath(r)}/${t.key}">${esc(regionLabel(r))}</a> (${w.length})</li>`).join("")}</ul>` +
      `<div class="legal" data-nosnippet><p>${built()} ${esc(NOT_LEGAL)}</p></div>`;
    unique(titles, ititle, ipath); unique(descriptions, idesc, ipath);
    add("topic", ipath, shellOf(ipath, ititle, idesc, ibody, pageLd(site, ipath, ititle, asOf, [["Home", "/"], [t.hub, ipath]])));
    for (const [r, ws] of rows) {
      const p = `${regionPath(r)}/${t.key}`, nm = regionLabel(r);
      const title = branded(`${t.hub} in ${nm}, B.C.`, site);
      const desc = clip(`${t.hub} in ${nm}: ${watersOf(ws.length)} with a rule on this, each linking to the rule in plain words.`);
      // (T1920, r45-website-2, Dawson 2026-12-24: "yes") every name, under its first letter where they are many: the first 600 left the Skeena River out
      const letters = ws.length > (o.hubSplitAt ?? 400) ? [...groupByLetter(ws)].map(([l, xs]) => ({ id: `waters-${l.toLowerCase()}`, name: l === "0" ? "Other" : l, xs })) : null;
      const ul = (xs: readonly WaterModel[]) => `<ul class="cols">${xs.map(listItem).join("")}</ul>`;
      // (T1987) a longer list has a page per letter, as the region's own waters have
      const own = letters && ws.length > (o.listSplitAt ?? LIST_SPLIT_AT);
      const body = `<nav class="crumbs"><a href="/">Home</a> › <a href="${regionPath(r)}">${esc(nm)}</a> › ${esc(t.hub)}</nav><h1>${esc(t.hub)} in ${esc(nm)}, B.C.</h1>` +
        `<p>${watersOf(ws.length)} in ${esc(nm)}. Each water page has the rule in full.</p>` +
        mapCard(r) + (letters ? `<h2>Waters by first letter</h2><ul class="cols">${letters.map((x) => `<li><a href="${own ? `${p}/` : "#"}${x.id}">${x.name} (${x.xs.length})</a></li>`).join("")}</ul>` +
          (own ? "" : letters.map((x) => `<h2 id="${x.id}">${x.name}</h2>${ul(x.xs)}`).join("")) : ul(ws)) +
        `<p><a href="${ipath}">${esc(t.hub)} in all regions</a></p>` +
        `<div class="legal" data-nosnippet><p>${built()} ${esc(NOT_LEGAL)}</p></div>`;
      unique(titles, title, p); unique(descriptions, desc, p);
      add("topic", p, shellOf(p, title, desc, body, pageLd(site, p, title, asOf, [["Home", "/"], [nm, regionPath(r)], [t.hub, p]])));
      for (const x of own ? letters : []) {
        const lp = `${p}/${x.id}`, lname = x.name === "Other" ? "other names" : `names starting with ${x.name}`;
        const lt = branded(`${t.hub} in ${nm}, ${x.name === "Other" ? "other" : x.name}`, site);
        const ld = clip(`${t.hub} in ${nm}: ${watersOf(x.xs.length)} with ${lname}, each linking to the rule in plain words.`);
        const lb = `<nav class="crumbs"><a href="/">Home</a> › <a href="${regionPath(r)}">${esc(nm)}</a> › <a href="${p}">${esc(t.hub)}</a> › ${x.name}</nav>` +
          `<h1>${esc(t.hub)} in ${esc(nm)}: ${esc(lname)}</h1><p>${watersOf(x.xs.length)}. Each water page has the rule in full.</p>${mapCard(r)}${ul(x.xs)}` +
          `<div class="legal" data-nosnippet><p>${built()} ${esc(NOT_LEGAL)}</p></div>`;
        unique(titles, lt, lp); unique(descriptions, ld, lp);
        add("letter", lp, shellOf(lp, lt, ld, lb, pageLd(site, lp, lt, asOf, [["Home", "/"], [nm, regionPath(r)], [t.hub, p], [x.name, lp]])));
      }
    }
  }

  // ── what changed since the last release (only with a previous snapshot to compare) ────────────────────────────────────
  const prev = o.previous, everywhere = await everywhereSnapshot(store);
  if (prev && prev.release !== release.id) {
    const was = prev.waters;
    const stale = staleSnapshot(prev);
    if (stale) throw new Error(stale);
    const wide = everywhereChanges(prev.everywhere, everywhere);
    const split = changesOf(was, models.map((m) => m.id), waterRules);
    const added = models.filter((m) => split.added.has(m.id)), changed = models.filter((m) => split.changed.has(m.id));
    // the words moved, the rules did not (a wording release): one line, never a list of every water as "changed"
    const reworded = models.filter((m) => m.id in was && was[m.id]!.rules === waterRules.get(m.id) && was[m.id]!.hash !== waterHash.get(m.id)).length;
    const gone = split.gone.map((id) => was[id]!.name).sort();
    // nothing differs (two cuts of the same rules): no page — an empty "changes" page is thin content, not news
    if (changed.length + added.length + gone.length + reworded + wide.length > 0) {
    const ul = (xs: readonly WaterModel[]) => `<ul class="cols">${xs.map((m) => `<li><a href="${waterPath(m)}">${esc(m.name)}</a></li>`).join("")}</ul>`;
    const path = "/changes", title = branded(`BC fishing regulation changes this release`, site);
    const body = `<nav class="crumbs"><a href="/">Home</a> › Changes</nav><h1>Fishing regulation changes in this release</h1>` +
      `<p class="asof">As of <time datetime="${asOf}">${asOf}</time>: release ${esc(release.id)} compared with release ${esc(prev.release)} (<time datetime="${prev.asOf}">${prev.asOf}</time>).</p>` +
      everywhereHtml(wide) +
      `<h2>Rules changed (${changed.length})</h2>${ul(changed)}<h2>New waters (${added.length})</h2>${ul(added)}` +
      `<h2>Waters no longer listed (${gone.length})</h2><ul class="cols">${gone.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` +
      (reworded ? `<p>Wording updated on ${reworded} ${reworded === 1 ? "water" : "waters"}: ${wide.length ? "apart from the rules for all of B.C., " : ""}the rules there are the same.</p>` : "") +
      `<div class="legal" data-nosnippet><p>This is not a legal document. Check the official B.C. Synopsis before you fish.</p></div>`;
    const description = clip(`${wide.length ? `${wide.length} ${wide.length === 1 ? "rule" : "rules"} for all of B.C. changed. ` : ""}${watersOf(changed.length)} with changed rules, ${added.length} new and ${gone.length} removed since release ${prev.release}.`);
    unique(titles, title, path); unique(descriptions, description, path);
    add("changes", path, shellOf(path, title, description, body, pageLd(site, path, title, asOf, [["Home", "/"], ["Changes", path]])));
    }
  }

  // ── gauge pages (T487): one per station serving a water with a page; their live half reads the feed in the browser ──
  if (gauges.length) {
    const client = clientScript(), clientHref = `/assets/gauge.${sha(client, 10)}.js`;
    files.set(clientHref.slice(1), client);
    // (T1039) the app's own chart, one deferred script for every gauge page; each page carries its station's climatology
    const chart = await chartScript(), chartHref = `/assets/gauge-chart.${sha(chart.js, 10)}.js`;
    files.set(chartHref.slice(1), chart.js);
    for (const [name, bytes] of chart.assets) binary.set(name, bytes);
    const gaugeCrumbs = (g: GaugeModel): [string, string][] => [["Home", "/"], ["River gauges", "/gauges"], [g.name, g.path]];
    for (const g of gauges) {
      const title = gaugeTitle(g), description = gaugeDescription(g);
      unique(titles, title, g.path); unique(descriptions, description, g.path);
      const body = gaugeBody(g, release.id, clientHref, asOf, chartHref, chartInputsOf(o.gaugeClim, g.station, o.gaugeFonts ?? null));
      bad.push(...gaugeWordsProblems(g, title, description, body).map((x) => `${g.path}: ${x}`));
      // lastmod moves with what the build wrote (name, waters, place), not with the release id the live half names
      add("gauge", g.path, shellOf(g.path, title, description, body, gaugeLd(site, g, title, asOf, gaugeCrumbs(g)),
          `/gauge/${g.station}/card.png`, false, false), sha(JSON.stringify(g)));   // (T908, owner 2026-11-19) no "Browse by region": it leads to the hidden site map
    }
    const title = branded(`River levels and flow in BC: ${gauges.length} river gauges`, site);
    const description = clip(`Search ${gauges.length} BC river gauges by town, river or lake for the nearest: live flow and level, this year's record, forecasts and weather, with the fishing regulations of each water.`);
    // (T1107) the search: core's index over the gauge file, loaded by the page on first use
    let find: Parameters<typeof gaugesIndexBody>[2] = null;
    if (o.gaugeSearch) {
      const file = JSON.stringify(gaugeSearchFile(o.gaugeSearch, searchGauges(gauges), release.id));
      const indexHref = `/assets/gauges-search.${sha(file, 10)}.json`, js = await gaugeFindScript(), scriptHref = `/assets/gauges-find.${sha(js, 10)}.js`;
      files.set(indexHref.slice(1), file); files.set(scriptHref.slice(1), js);
      find = { index: indexHref, script: scriptHref, cfg: { crash: LIVE.crash, env: LIVE.env, release: release.id, live: `${LIVE.data}/feeds/live/index.json` },
               conditions: `${site.origin}/${routeSearch(reduce(HOME, { type: "tab", tab: "conditions" }))}` };
    }
    unique(titles, title, "/gauges"); unique(descriptions, description, "/gauges");
    add("gauges", "/gauges", shellOf("/gauges", title, description, gaugesIndexBody(gauges, asOf, find), pageLd(site, "/gauges", title, asOf, [["Home", "/"], ["River gauges", "/gauges"]]), "/share/gauge.png"),
        sha(JSON.stringify([gauges.map((g) => [g.station, g.name, g.path]), find])));
    files.set("gauge/stations.json", stationsFile(gauges, release.id));
    // (T487) the fixed card a gauge without its own is answered with; build.ts draws it as share/gauge.png
    files.set("share/gauge.svg", siteGaugeCardSvg(site));
  }

  // ── About ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    const title = `About ${site.name}`, description = `${site.name} is a free, non-profit app that says whether a BC freshwater water is open and what you can keep, from the provincial synopsis.`;
    unique(titles, title, "/about"); unique(descriptions, description, "/about");
    add("about", "/about", shellOf("/about", title, description, aboutBody(site, asOf), aboutLd(site, title, asOf)));
  }

  // ── Privacy policy (owner 2026-10-29; Google Play's required URL) ──────────────────────────────────────────────────
  {
    const title = "Privacy policy", description = `What ${site.name} does and does not do with your information: no accounts, no ads, no tracking; location, photos and spots stay on your device.`;
    unique(titles, `${title} · ${site.name}`, "/privacy"); unique(descriptions, description, "/privacy");
    add("privacy", "/privacy", shellOf("/privacy", `${title} · ${site.name}`, description, privacyBody(site, asOf), pageLd(site, "/privacy", `${title} · ${site.name}`, asOf, [["Home", "/"], ["Privacy policy", "/privacy"]])));
  }

  // ── Open-source licences (T1100 item 3): the app's Sources list, as a page ─────────────────────────────────────────
  {
    const title = "Open-source licences", description = `The open-source code and fonts ${site.name} is built with, each with its licence and a copy of the licence text.`;
    unique(titles, `${title} · ${site.name}`, "/open-source"); unique(descriptions, description, "/open-source");
    add("licences", "/open-source", shellOf("/open-source", `${title} · ${site.name}`, description, licencesBody(site, asOf), pageLd(site, "/open-source", `${title} · ${site.name}`, asOf, [["Home", "/"], ["Open-source licences", "/open-source"]])));
  }

  // ── gates over the HTML ────────────────────────────────────────────────────────────────────────────────────────────
  // a water page (the app's pane) carries no breadcrumb: the pane draws none, and the JSON-LD says only what the page shows
  const linked = new Set(pages.filter((p) => p.kind === "region" || p.kind === "letter").flatMap((p) => [...p.html.matchAll(/href="(\/water\/[^"]+)"/g)].map((x) => x[1]!)));
  for (const m of models) if (!linked.has(waterPath(m))) bad.push(`${waterPath(m)} is linked from no region hub`);
  const refuse = () => { if (bad.length) throw new Error(`seo: ${bad.length} problem(s):\n${bad.slice(0, 20).join("\n")}`); };
  // (T1643) everything that needs no water page is checked by now (titles, hubs, gauges, links): refused here, before the long wait
  bad.push(...(o.early?.({ files, pages, gauges }) ?? []));
  refuse();
  const others = pages.splice(0);   // the water pages are listed first
  await Promise.race([verifyApp(), waterPages.then(() => new Promise<never>(() => {}))]);
  for (const [i, p] of (await waterPages).entries()) {
    const w = made[i]!;
    if (p.html !== null) { add("water", w.path, p.html, w.hash); continue; }
    pages.push({ path: w.path, kind: "water", html: "", hash: w.hash, title: w.title, description: w.description, size: p.size });
  }
  pages.push(...others);
  refuse();

  // ── lastmod: moves only when a page's content hash moved ────────────────────────────────────────────────────────────
  const lastmod = (path: string, hash: string) => { const w = o.previous?.pages[path]; return w && w.hash === hash ? w.lastmod : asOf; };
  const snapPages: Record<string, { hash: string; lastmod: string }> = { "/": { hash: release.id, lastmod: lastmod("/", release.id) } };
  for (const p of pages) snapPages[p.path] = { hash: p.hash, lastmod: lastmod(p.path, p.hash) };
  const urls = Object.keys(snapPages).sort();
  const chunks: string[][] = [];
  for (let i = 0; i < urls.length; i += 50000) chunks.push(urls.slice(i, i + 50000));
  const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`;
  chunks.forEach((c, i) => files.set(`sitemap-${i + 1}.xml`, xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${c.map((u) =>
    `<url><loc>${esc(site.origin)}${esc(u)}</loc><lastmod>${snapPages[u]!.lastmod}</lastmod></url>`).join("")}</urlset>`)));
  files.set("sitemap.xml", xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${chunks.map((_, i) =>
    `<sitemap><loc>${esc(site.origin)}/sitemap-${i + 1}.xml</loc><lastmod>${asOf}</lastmod></sitemap>`).join("")}</sitemapindex>`));
  files.set("robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /data/\n\nSitemap: ${site.origin}/sitemap.xml\n`);
  // (T1572) a shared spot's page: a static file whose script draws the spot from the link's fragment; no sitemap line, noindex
  {
    const js = await spotPageScript(), href = `/assets/spot.${sha(js, 10)}.js`;
    files.set(href.slice(1), js);
    files.set("spot/index.html", spotPageHtml(site, cssHref, href));
  }
  files.set("404.html", shell({ title: `Page not found — ${site.name}`, description: "That page is not here.", path: "/404", body: notFoundBody(site, regions), cssHref, robots: "noindex" }, site));
  files.set(cssHref.slice(1), CSS);
  files.set("slug-map.json", `${JSON.stringify(slugMap, null, 1)}\n`);
  // (T269) the app's address bar: item id -> slug, in the shards the app reads one at a time (@app/ui `slugShardPath`)
  const shards = Array.from({ length: SLUG_SHARDS }, () => ({} as Record<string, string>));
  for (const m of models) shards[slugShard(m.id)]![m.id] = slugOf(m.id);
  shards.forEach((sh, i) => files.set(`water-slugs/${i}.json`, JSON.stringify(sh)));
  const snapshot: Snapshot = {
    release: release.id, asOf, pages: snapPages, everywhere,
    waters: Object.fromEntries(models.map((m) => [m.id, { slug: slugOf(m.id), name: m.name, hash: waterHash.get(m.id)!, rules: waterRules.get(m.id)! }])),
  };
  files.set("snapshot.json", `${JSON.stringify(snapshot, null, 1)}\n`);
  return { files, binary, pages, slugSteps, slugMap, removed, moved, misnamed, snapshot, models, cssHref, regions, noList, gauges };
}
