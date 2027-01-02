/**
 * T269 — THE WATER PAGE IS THE APP: one named water's regs pane, drawn by the app's OWN components (the real `Shell`, in
 * water mode on the Regulations view, exactly as a tap or `?regs=<item>` opens it) through react-native-web's server
 * render, so `/water/<slug>` paints the pane a tap paints before the app's script has run. No second template: every
 * element and word on the page is the Shell's; this file only wires it the way `apps/mobile` App.tsx does (layout width,
 * the safe-area view, the palette, the fish pictures) and answers the hooks' questions before rendering
 * (`setPrerenderAnswers`, @app/ui async.ts). `prerender.ts` makes the renders one document.
 *
 * Per water: a render per layout class (phone, tablet, desktop) and per theme (light, dark); the two themes of a layout
 * merge into one markup over CSS variables (`mergeThemes`).
 *
 * Loaded by tools/build-seo.mjs through vite-node (the TSX and react-native-web need vitest's own module handling).
 */
import "./globals";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { AppRegistry, Dimensions, View } from "react-native";
import { FACES_REQUIRED, preloadParts, Shell, StripWidthHint, THEMES, type FishImages } from "@app/ui-native";
// react-native-web's record of pictures already loaded: a server render draws a picture only when it is in there
import { ImageUriCache } from "react-native-web/dist/modules/ImageLoader";
import { HOME, LayoutWidthContext, loadRegsStore, openWater, reduce, setPrerenderAnswers, type Async, type LayoutClass } from "@app/ui";
import { placeReads, plainLandsOnMap } from "@app/ui/place";
import { bcNow, setFailureSink } from "@app/core";
import type { ItemId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { bcNoon, pinClock } from "./buildClock";
import { asOf, asOn, dateOf, daysBlock, editsOf, isoOf, turnsOf, type Version } from "./days";
import { layoutCss, LayoutStyles, mergeLayouts } from "./layouts";
import { signCss } from "./stillSign";
import { dayWord, hasMap, hasRules, keptTab, withKept, LAYOUTS, linkHeader, mergeThemes, partsFailed, PRERENDER_CSS, ThemeVars } from "./prerender";

/** A width inside each layout class (`LAYOUT_BREAKPOINTS`): the width that class's render is drawn at. */
export const CLASS_WIDTH: Readonly<Record<LayoutClass, number>> = { phone: 390, tablet: 1024, desktop: 1440 };
/** the window the kept tabs are drawn for (`kept`) */
const PHONE_HEIGHT = 844;
/**
 * The year bars' width at each class (measured in the app, 2026-10-29): a phone's column less its two 16 px gutters (a
 * phone's scroll bar takes no room); the tablet's and desktop's reading column, 528. Other widths scale the bar to fit.
 */
const STRIP_WIDTH: Readonly<Record<LayoutClass, number>> = { phone: CLASS_WIDTH.phone - 32, tablet: 528, desktop: 528 };

export interface PaneInputs {
  readonly source: WaterSource; readonly loader: ReleaseLoader;
  /** the app's fish pictures (`apps/mobile` fishImages.generated.ts), as the web export serves them */
  readonly fishImages?: FishImages;
  /** (T1643) tests: a release that lacks files a pane asks for (the fixture's). A failed answer or part is drawn as the app draws it, not refused */
  readonly gaps?: boolean;
}

/** the view a version is drawn on; `info` and `conditions`: tabs kept in the page behind the view it opens on (`kept`) */
type PaneView = "regs" | "map" | "info" | "conditions";

/** react-native-web's server render goes through its app registry: one key, drawing whichever tree is being rendered */
const APP_KEY = "cift-pane";
/** react-native-web's registry (react-native's types do not name its server render) */
const registry = AppRegistry as unknown as typeof AppRegistry & {
  getApplication(key: string, params: object): { element: ReactElement; getStyleElement(): ReactElement };
};
let drawn: ReactElement | null = null;
AppRegistry.registerComponent(APP_KEY, () => () => drawn);

/** no answer in time (`answer`) */
const LATE = Symbol("late");
/** the one report that is no failure here: a render thread has no browser Worker, so the app inflates the rules itself (rulesDecode.web.ts) */
export const expectedReport = (e: unknown): boolean => e instanceof Error && e.message.startsWith("regs rules: this browser has no Web Worker;");
const NOOP = () => {};
const NO_TILES = { pmtiles: "", basemap: "", glyphs: "", sprite: "" } as never;

/** The app's tree for one water, as App.tsx draws it once booted: its wrappers, then the Shell on that water. */
function tree(p: PaneInputs, item: ItemId, layout: LayoutClass, theme: "light" | "dark", view: PaneView): ReactElement {
  const palette = THEMES[theme], width = CLASS_WIDTH[layout];
  // App.tsx's SafeAreaView is this box on the web (a browser window has no insets to pad)
  return createElement(StripWidthHint.Provider, { value: STRIP_WIDTH[layout] }, createElement(LayoutWidthContext.Provider, { value: width },
      createElement(View, { style: { flex: 1, backgroundColor: palette.card } },
        createElement(Shell, {
          source: p.source, palette, loader: p.loader, theme, themeName: theme, onTheme: NOOP, tiles: NO_TILES,
          fishImages: p.fishImages,
          // a tap's route: the water on its Regulations view, opened from the map (the start link's `?regs=<item>`)
          initialRoute: reduce(HOME, openWater(view === "map" ? { item, view, parts: true } : { item, part: null, view })), initialDay: null,
        }))));
}

export class PaneRenderer {
  /** every hook's answer, shared across waters (the store and the release's files are asked once for the build) */
  private answers = new Map<string, Async<unknown>>();
  readonly vars = new ThemeVars();
  readonly layoutStyles = new LayoutStyles();
  /** waters whose two themes did not merge (shipped twice instead): reported in budget.json */
  readonly unmerged: string[] = [];
  /** the answers every water shares (the store, the release's files): kept; a water's own are dropped after it (memory) */
  private shared: Set<string> | null = null;
  /** (T1739) the same two, for each later day drawn: an answer of one day is never read on another */
  private readonly later = new Map<string, { answers: Map<string, Async<unknown>>; shared: Set<string> | null }>();
  constructor(private readonly p: PaneInputs, private readonly waitMs = 60_000) {
    // the pictures are the web export's files, which the page loads like any other: drawn as loaded, as the app draws them
    // (T405) a row draws a picture's thumbnail; the full picture is the fish sheet's, never in a prerendered pane
    const uris = Object.values(p.fishImages ?? {}).flat().map((f) => f.thumb)
      .map((s) => (s && typeof s === "object" && "uri" in s ? (s as { uri?: string }).uri : undefined));
    for (const u of uris) if (u) ImageUriCache.add(u);
  }

  /**
   * One version of the page (a layout in light or dark), as react-native-web's own server render makes it (its app container,
   * its class names): drawn until it asks nothing new, each pass answering what the last asked (the hooks' own `run`s), and
   * the first drawing with no open question is the page. (T1643) That drawing was thrown away and made again: a third of the time.
   */
  private async render(item: ItemId, layout: LayoutClass, theme: "light" | "dark", view: PaneView): Promise<string> {
    const at = `${item} (${layout}, ${theme})`;
    // (T910) the water's Regulations page is a lazy part on the web (ui-native `part`, later.ts): the server render asks
    // for it first, so the pane is the page, never its loading face
    await preloadParts();
    drawn = tree(this.p, item, layout, theme, view);
    // (T1140) the Map's part, said by the view and drawn by the bar above it on the next pass: this version's own
    const place: { value: string | null } = { value: null };
    for (let i = 0; i < 12; i++) {
      const asked = new Map<string, () => Promise<unknown>>();
      const app = registry.getApplication(APP_KEY, {});
      const barSays = place.value;
      let html: string;
      setPrerenderAnswers({ answers: this.answers, asked, place });
      try { html = renderToString(app.element); } finally { setPrerenderAnswers(null); }
      if (!asked.size) {
        if (place.value !== barSays) continue;   // the bar was drawn before the view said its part: once more, with it
        if (view === "map" ? !hasMap(html) : view === "regs" && !hasRules(html)) throw new Error(`seo: ${at} was drawn without its ${view === "map" ? "Map's part" : "rules"}; the build stops`);
        const failed = partsFailed(html);
        if (failed.length && !this.p.gaps) throw new Error(`seo: ${at} was drawn with a part that did not load (${failed.join(", ")}); the build stops`);
        return html;
      }
      await Promise.all([...asked].map(([k, run]) => this.answer(at, k, run)));
    }
    throw new Error(`seo: ${at} kept asking new questions after 12 renders`);
  }

  /**
   * A question the page asked, answered. (T1643) One with no answer in `waitMs` stops the build: until 2026-12-22 it was kept
   * as "still loading" after 4 s, so on a slow start the first pages went out with the water's name and no rules. One that failed
   * stops it too: the page would say "could not load" to everyone who opens it.
   */
  private async answer(at: string, key: string, run: () => Promise<unknown>): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<typeof LATE>((r) => { timer = setTimeout(() => r(LATE), this.waitMs); });
    let v: unknown;
    try { v = await Promise.race([run(), late]); }
    catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      if (!this.p.gaps) throw new Error(`seo: ${at} asked "${key}" and it failed: ${error.message}; the build stops`, { cause: e });
      this.answers.set(key, { state: "failed", value: null, error });
      return;
    }
    finally { clearTimeout(timer); }
    if (v === LATE) throw new Error(`seo: ${at} asked "${key}" and had no answer in ${this.waitMs / 1000} s; the build stops`);
    this.answers.set(key, { state: "ready", value: v, error: null });
  }

  /** The water's pane: every layout as one tree (layouts.ts), themes merged, the header's ‹ and × linked to the map at this water. */
  async water(item: ItemId): Promise<string> {
    // (T1643) a failure the app catches, shows and reports (core `reportFailure`) has nobody to report to here: it stops the build
    const failures: unknown[] = [], undo = setFailureSink((e) => { if (!expectedReport(e)) failures.push(e); });
    let html: string;
    try {
      const kept = { info: await this.kept(item, "info"), conditions: await this.kept(item, "conditions") };   // first: `withDays` settles which answers every water shares (`drop`), and these are among them
      html = withKept(await this.withDays(item), kept);
    } finally { undo(); }
    if (failures.length && !this.p.gaps) throw new Error(`seo: ${item}: the app reported a failure while its page was drawn: ${String(failures[0])}; the build stops`, { cause: failures[0] });
    return html;
  }
  /**
   * (T1152) THE WATER'S FACTS TAB, and what stays true of its Conditions (`LastingConditions`; none without a gauge), kept in its page behind the view it opens on: a search engine reads what makes this water different from the
   * next, and the app shows this same drawing when Facts is pressed, until its own is read (ui-native `keptTab.web.tsx`). It is the app's tab
   * drawn by the app, so a new look of the tab is in the pages with the next build. It says nothing of the day (ui-native `info/`, `isPrerendering`).
   */
  private async kept(item: ItemId, view: "info" | "conditions"): Promise<string | null> {
    const was = Dimensions.get("window");
    Dimensions.set({ window: { ...was, width: CLASS_WIDTH.phone, height: PHONE_HEIGHT } });   // the tab's own rows go by the window (two figures in a row)
    try { return await this.drawKept(item, view); } finally { Dimensions.set({ window: was }); }
  }
  private async drawKept(item: ItemId, view: "info" | "conditions"): Promise<string | null> {
    const drawnLight = await this.render(item, "phone", "light", view), name = view === "info" ? "Facts" : "Conditions";
    if (view === "conditions" && !drawnLight.includes('data-testid="lasting-gauge"')) return null;
    const [light, dark] = [keptTab(drawnLight), keptTab(await this.render(item, "phone", "dark", view))];
    const one = light !== null && dark !== null ? mergeThemes(light, dark, this.vars) : null;
    if (one === null && !this.p.gaps) throw new Error(`seo: ${item}: its ${name} tab ${light === null ? "was not drawn" : "differs in light and dark beyond colour"}; the build stops`);
    const day = one === null ? null : dayWord(one);
    if (day !== null) throw new Error(`seo: ${item}: its ${name} tab says "${day}", which is true on one day only; the build stops`);
    return one;
  }
  /** (T1739) The pane of the build's day, and beside it what is different on each later day its answers change (days.ts). */
  private async withDays(item: ItemId): Promise<string> {
    const day = isoOf(bcNow()), today = await this.pane(item), base = asOf(today, day);
    const { dates, end } = await turnsOf(this.p.loader, item, day);
    const versions: Version[] = [];
    const first = this.light;
    this.drop();
    let now = first;
    for (const from of dates) await this.on(from, async () => {
      // most dates change nothing here (another region's, another part's): one drawing tells, before all six are made
      const then = asOn(await this.sketch(item), from, first, day);
      if (then === now) return;
      now = then;
      versions.push({ from, edits: editsOf(base, asOf(asOn(await this.pane(item), from, today, day), day)) });
    });
    return base + daysBlock(base, day, end, versions);
  }
  /** Whether the app lands this water on its Map: the app's own rule. */
  private async onItsMap(item: ItemId): Promise<boolean> {
    return plainLandsOnMap(placeReads(await loadRegsStore(this.p.loader), this.p.loader), item);
  }
  /** One light drawing of each view the page has: what it says, without the other layouts and the dark theme. */
  private async sketch(item: ItemId): Promise<string> {
    const several = await this.onItsMap(item);
    return (await this.render(item, "desktop", "light", "regs")) + (several ? await this.render(item, "phone", "light", "map") : "");
  }
  /** `draw`, with the app's clock at noon of `day` and that day's own answers. */
  private async on(day: string, draw: () => Promise<void>): Promise<void> {
    const was = { answers: this.answers, shared: this.shared }, back = pinClock(bcNoon(dateOf(day)));
    ({ answers: this.answers, shared: this.shared } = this.later.get(day) ?? { answers: new Map<string, Async<unknown>>(), shared: null });
    try { await draw(); this.drop(); } finally {
      this.later.set(day, { answers: this.answers, shared: this.shared });
      ({ answers: this.answers, shared: this.shared } = was);
      back();
    }
  }
  /** The first water's answers are kept (every water shares most of them); a later water's own are dropped once it is drawn. */
  private drop(): void {
    if (!this.shared) this.shared = new Set(this.answers.keys());
    else for (const k of [...this.answers.keys()]) if (!this.shared.has(k)) this.answers.delete(k);
  }
  /** the last pane's `sketch`: the same drawings, made on the way */
  private light = "";
  private async pane(item: ItemId): Promise<string> {
    const byLayout = new Map<LayoutClass, string>(), drawnLight = new Map<LayoutClass, string>();
    // (T1140) the app lands a water of several parts on its Map, and a phone or tablet has the Map as a view of its own
    const several = await this.onItsMap(item);
    for (const layout of LAYOUTS) {
      const view = several && layout !== "desktop" ? "map" : "regs";
      const [light, dark] = [await this.render(item, layout, "light", view), await this.render(item, layout, "dark", view)];
      drawnLight.set(layout, light);
      let one = mergeThemes(light, dark, this.vars);
      if (one === null) {
        this.unmerged.push(`${item}:${layout}`);
        one = `<div class="th th-light">${light}</div><div class="th th-dark">${dark}</div>`;
      }
      byLayout.set(layout, one);
    }
    this.light = drawnLight.get("desktop")! + (several ? drawnLight.get("phone")! : "");
    return linkHeader(mergeLayouts(byLayout, this.layoutStyles), item);
  }

  /**
   * What this renderer's pages need of the shared stylesheet (T279: each build thread has its own renderer; the build
   * merges their parts into one sheet with `paneCss`): react-native-web's sheet (the classes its renders used), the colour
   * pairs and the per-layout styles met.
   */
  parts(): PaneCssParts {
    const app = registry.getApplication(APP_KEY, {});
    this.vars.name(THEMES.light.card, THEMES.dark.card);   // the page's ground
    return { rnw: renderToStaticMarkup(app.getStyleElement()).replace(/^<style[^>]*>/, "").replace(/<\/style>$/, ""),
             vars: this.vars.keys(), styles: this.layoutStyles.keys(), unmerged: [...this.unmerged] };
  }

  /** The inlined part: the box the pane stands in. */
  static critical(): string { return PRERENDER_CSS; }
}

/** the faces the app loads (T409: build.ts makes their WOFF2 urls; @app/ui-native needs ./globals first, so it is had here) */
export { FACES_REQUIRED };

/** The @font-face rules for the app's faces (`font` maps a face to its served path: T409, the WOFF2 `webFonts` serves). */
export function fontFaceCss(font: (face: string) => string | null): { css: string; missing: string[] } {
  const missing: string[] = [];
  const css = FACES_REQUIRED.map((f) => {
    const url = font(f);
    if (!url) { missing.push(f); return ""; }
    return `@font-face{font-family:"${f}";src:url(${url}) format("woff2");font-display:swap}`;
  }).join("");
  return { css, missing };
}

export interface PaneCssParts { readonly rnw: string; readonly vars: readonly string[]; readonly styles: readonly string[]; readonly unmerged: readonly string[] }

/**
 * react-native-web's sheets from several renderers as one: its rules come in ordered groups (`[stylesheet-group="N"]{}`,
 * a later group wins), so each group keeps every rule any sheet had, first seen first, and the groups their order.
 */
export function mergeRnwSheets(sheets: readonly string[]): string {
  const groups = new Map<number, string[]>(), seen = new Set<string>();
  for (const sheet of sheets) {
    let g = -1;
    for (const line of sheet.split("\n")) {
      const m = /^\[stylesheet-group="(\d+)"\]\{\}$/.exec(line);
      if (m) { g = Number(m[1]); if (!groups.has(g)) groups.set(g, []); continue; }
      if (!line || seen.has(`${g}|${line}`)) continue;
      seen.add(`${g}|${line}`);
      (groups.get(g) ?? groups.set(g, []).get(g)!).push(line);
    }
  }
  return [...groups].sort((a, b) => a[0] - b[0]).map(([g, rules]) => [`[stylesheet-group="${g}"]{}`, ...rules].join("\n")).join("\n");
}

/** THE SHARED STYLESHEET of every water page: the faces, the theme variables, the page ground, react-native-web's rules, the layout switch. */
export function paneCss(fontFaces: string, parts: readonly PaneCssParts[]): string {
  const vars = new ThemeVars(), styles = new LayoutStyles();
  for (const p of parts) { vars.add(p.vars); styles.add(p.styles); }
  const bg = vars.name(THEMES.light.card, THEMES.dark.card), ink = vars.name(THEMES.light.ink, THEMES.dark.ink);
  const [live, line, lift] = [[THEMES.light.live, THEMES.dark.live], [THEMES.light.line, THEMES.dark.line], [THEMES.light.lift.boxShadow, THEMES.dark.lift.boxShadow]].map(([l, d]) => `var(${vars.name(l!, d!)})`) as [string, string, string];
  return `${fontFaces}${vars.css()}:root{--cift-bg:var(${bg});--cift-ink:var(${ink})}html,body{background:var(--cift-bg)}` +
    `.th{display:flex;flex:1;min-width:0}.th-dark{display:none}@media (prefers-color-scheme:dark){.th-light{display:none}.th-dark{display:flex}}\n` +
    `${mergeRnwSheets(parts.map((p) => p.rnw))}\n${layoutCss()}${styles.css()}` +
    signCss({ card: `var(${bg})`, ink: `var(${ink})`, live, line, lift });
}
