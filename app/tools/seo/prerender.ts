/**
 * T269 — THE APP PAGE AROUND A PRERENDERED PANE: string work only (no React). `pane.tsx` renders the app's own Shell; this
 * file turns those renders into one document:
 *
 *   themes     the light and the dark render of one layout are the same markup but for their colours (checked here, tag by
 *              tag); each colour pair becomes a CSS variable, so ONE markup paints either theme by `prefers-color-scheme`,
 *              as the app picks its theme (App.tsx: the system's scheme). A pair of renders that differ in anything else
 *              is refused (null) and the caller ships both.
 *   layouts    phone / tablet / desktop renders made one tree, switched by the window's width (layouts.ts).
 *   back       the header's ‹ and × become plain links to the map at this water (`/?show=<item>`), so they work before the
 *              app's script has run; once it has, the app's own pane (same place, same look) replaces this one.
 *   document   the app's own index.html (the web export's: its script, its reset) with the page's head and the pane in it.
 */
import type { LayoutClass } from "@app/ui";
import { FACTS_YEAR_WORDS } from "@app/core";
import { regionOfTile } from "@app/data/release";
import { withIconLinks } from "../web-icons.mjs";
import { DAYS_CSS, DAYS_SCRIPT } from "./daysScript";
import { ASK_APP, NO_APP, SIGN_SCRIPT } from "./stillSign";

const COLOUR = /rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}\b/g;
/** SVG presentation attributes holding a colour: moved into `style`, where a CSS variable works. */
const PAINT_ATTR = /\s(fill|stroke|stop-color|flood-color|lighting-color)="([^"]*)"/g;

/** Every (light, dark) colour pair the build has met, each a CSS variable `--c<n>`; the same pair is one variable everywhere. */
export class ThemeVars {
  /** pair → its name. The name is the pair's own hash (T279: the build's threads name a pair alike without talking). */
  private readonly pairs = new Map<string, string>();
  name(light: string, dark: string): string {
    const k = `${light}|${dark}`;
    let n = this.pairs.get(k);
    if (n === undefined) this.pairs.set(k, (n = `--c${shortHash(k)}`));
    return n;
  }
  get size(): number { return this.pairs.size; }
  /** the pairs met, to merge a thread's into the build's (`add`) */
  keys(): string[] { return [...this.pairs.keys()]; }
  add(keys: readonly string[]): void {
    for (const k of keys) { const [l, d] = k.split("|") as [string, string]; this.name(l, d); }
  }
  /** The variables, light by default and dark under `prefers-color-scheme: dark`. Throws on two pairs with one name. */
  css(): string {
    const all = [...this.pairs].sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => { const [l, d] = k.split("|") as [string, string]; return { n, l, d }; });
    if (new Set(all.map((v) => v.n)).size !== all.length) throw new Error("seo: two colour pairs share a variable name");
    return `:root{${all.map((v) => `${v.n}:${v.l}`).join(";")}}` +
      `@media (prefers-color-scheme:dark){:root{${all.map((v) => `${v.n}:${v.d}`).join(";")}}}`;
  }
}

/** FNV-1a, base 36: a short stable name for a key (a colour pair, a layout's style). */
export function shortHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

/** (T1643) The page draws its rules: the Regulations view's own scroll box, as an element (its bare name is in every page's hand-over script). */
export const hasRules = (html: string): boolean => /<[a-z]+ [^>]*data-testid="regs-scroll"/.test(html);
/** (T1643) The Map view of a water of several parts (T1140) says which part it is on: its bar is drawn, not its "loading" or "no answer" line. */
export const hasMap = (html: string): boolean => /<[a-z]+ [^>]*data-testid="water-map-bar"/.test(html) && !html.includes('data-testid="water-map-status"');

/** (T1643) A part of the page that did not load (the salmon card, the access tags), drawn as the app says so: no built page holds one. */
export const partsFailed = (html: string): string[] => [...html.matchAll(/data-testid="(salmon-pending|dfo-gap|lost-marks-[a-z]+|access-failed)"/g)].map((m) => m[1]!);

const split = (html: string): string[] => html.split(/(<[^>]+>)/);

/**
 * One markup from the light and the dark render of the same tree, or null when they differ in anything but colours.
 * A colour the themes share stays as it is; one they do not is `var(--c<n>)`.
 */
export function mergeThemes(light: string, dark: string, vars: ThemeVars): string | null {
  const a = split(light), b = split(dark);
  if (a.length !== b.length) return null;
  const out: string[] = [];
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!, y = b[i]!;
    if (!x.startsWith("<")) { if (x !== y) return null; out.push(x); continue; }
    if (x === y) { out.push(x); continue; }
    if (x.replace(COLOUR, "§") !== y.replace(COLOUR, "§")) return null;
    const cy = y.match(COLOUR)!;
    let j = 0;
    const merged = x.replace(COLOUR, (c) => { const d = cy[j++]!; return c === d ? c : `var(${vars.name(c, d)})`; });
    out.push(paintToStyle(merged));
  }
  return out.join("").replaceAll(AUTO_DIR, "");
}

/** (T2140) react-native-web writes it on every text (some 200 on a page, 120 B gzip). It finds the way a text runs, which the
 *  page's `lang="en-CA"` already says: every word of a built page runs left to right. The app draws its own tree over this one. */
const AUTO_DIR = ' dir="auto"';

/** `fill="var(--c3)"` → `style="fill:var(--c3)"` (a presentation attribute cannot read a variable everywhere; a style can). */
function paintToStyle(tag: string): string {
  const moved: string[] = [];
  let t = tag.replace(PAINT_ATTR, (all, k: string, v: string) => (v.includes("var(") ? (moved.push(`${k}:${v}`), "") : all));
  if (!moved.length) return t;
  if (/\sstyle="/.test(t)) t = t.replace(/\sstyle="([^"]*)"/, (_, s: string) => ` style="${s}${s && !s.endsWith(";") ? ";" : ""}${moved.join(";")}"`);
  else t = t.replace(/\s*(\/?)>$/, (_, sl: string) => ` style="${moved.join(";")}"${sl}>`);
  return t;
}

/**
 * The element whose `data-testid` is `id` (its opening tag to its matching close) as a link to `href`: the tag becomes
 * `a`, loses its button role, and draws no underline. Absent → the markup unchanged.
 */
export function asLink(html: string, id: string, href: string, from = 0): string {
  const at = html.indexOf(`data-testid="${id}"`, from);
  if (at < 0) return html;
  const open = html.lastIndexOf("<", at);
  const m = /^<(\w+)/.exec(html.slice(open));
  if (!m) return html;
  const name = m[1]!;
  // the matching close: count this element's own kind of tag from the opening one
  const re = new RegExp(`<(/?)${name}\\b[^>]*?(/?)>`, "g");
  re.lastIndex = open;
  let depth = 0, close = -1, closeLen = 0;
  for (let t = re.exec(html); t; t = re.exec(html)) {
    if (t[2]) continue;                    // self-closing
    depth += t[1] ? -1 : 1;
    if (depth === 0) { close = t.index; closeLen = t[0].length; break; }
  }
  if (close < 0) return html;
  const tagEnd = html.indexOf(">", at) + 1;
  let openTag = html.slice(open, tagEnd).replace(/^<\w+/, `<a href="${href}"`).replace(/\srole="button"/, "");
  openTag = /\sstyle="/.test(openTag)
    ? openTag.replace(/\sstyle="([^"]*)"/, (_, s: string) => ` style="${s}${s && !s.endsWith(";") ? ";" : ""}text-decoration:none"`)
    : openTag.replace(/>$/, ` style="text-decoration:none">`);
  const done = html.slice(0, open) + openTag + html.slice(tagEnd, close) + "</a>";
  // every drawing of it (a layout may draw its own)
  return asLink(done + html.slice(close + closeLen), id, href, done.length);
}

/** The map at this water: the start link the app reads (`@app/ui` `parseStartLink` `show`). */
export const mapHref = (item: string): string => `/?show=${encodeURIComponent(item).replace(/%3A/gi, ":")}`;

/** The header's ‹ and × as links to the map at this water (the app's own controls take over once it runs). */
export function linkHeader(html: string, item: string): string {
  return asLink(asLink(html, "water-back", mapHref(item)), "water-close", mapHref(item));
}

/** (T1152) The box of nearby waters as links to their own pages, for a search engine and a reader before the app runs; a water with no page stays words. */
export function linkNearby(html: string, slugOf: (item: string) => string | null): string {
  const items = new Set([...html.matchAll(/data-testid="nearby-([a-z]+:-?[^"]+)"/g)].map((m) => m[1]!));
  let out = html;
  for (const i of items) { const slug = slugOf(i); if (slug) out = asLink(out, `nearby-${i}`, `/water/${slug}`); }
  return out;
}

export const LAYOUTS: readonly LayoutClass[] = ["phone", "tablet", "desktop"];

/**
 * The box the pane stands in: where the app's `#root` is (the window), over it until the hand-over.
 *
 * (T405) WHILE THE PRERENDERED PANE IS UP, THE APP'S ROOT IS DRAWN AT 1 % OF ITS SIZE (a transform, so the app's own
 * layout — its offsets, its onLayout — is untouched). The browser reports a page's largest paint (LCP) and its layout
 * shifts (CLS) from what each element first paints, where it paints it: the app's pane painting under the prerendered one
 * at full size made its first frames count — a block of text larger than any the prerender had (Vedder: LCP 38.9 s, the
 * app's own pane at the hand-over) and the shifts of its first layout (a bar measured, a strip arriving; CLS 0.15-0.72).
 * Drawn at 1 %, those first paints are a few pixels and their shifts nothing; the hand-over then only takes the transform
 * off, which paints no element for the first time and is not a layout shift. Not `visibility:hidden` / `opacity:0`: an
 * element first painted when it is shown counts then, at full size (measured, T405).
 */
/** (T1152) The first words of a kept Facts tab that hold on one day only (core `FACTS_YEAR_WORDS`: a tag, how long ago); null: none. */
export function dayWord(html: string): string | null {
  const { now, inNow, coming, today, yesterday, next } = FACTS_YEAR_WORDS, tags: readonly string[] = [now, inNow, coming, today, yesterday, next];
  return html.split(/<[^>]*>/).map((t) => t.trim()).find((t) => tags.includes(t) || /\b\d+ (?:days|weeks|months|years) ago\b/.test(t)) ?? null;
}

/** the tabs a page keeps, each after its mark, on the way from the renderer to the document; a tab that is null is not kept */
export const KEPT = "<!--kept-";
export type KeptTabs = Readonly<Record<"info" | "conditions", string | null>>;
export const withKept = (pane: string, tabs: Partial<KeptTabs>): string =>
  pane + Object.entries(tabs).map(([face, html]) => (html ? `${KEPT}${face}-->${html}` : "")).join("");
/** what the kept drawing does not need: the tests' ids (the app's own tab has them), the press areas */
const KEPT_DROP = / (?:data-testid|data-hitslop|tabindex|type)="[^"]*"/g;
/** and pictures written out in the page (a map key's signs: 40 KB each, another for the dark): their room stays, the app's own tab draws them */
const KEPT_PICTURES = /background-image:url\(&quot;data:[^)]*\);?| src="data:[^"]*"/g;
/** (T1152) What a drawn tab of a water holds under the header (`WaterFrame`'s body), whatever its look. The scroll
 *  is marked: in a wide window, whose map stands beside the tab, the app shows it without the map over it (`data-bare`). Null: it drew none. */
export function keptTab(html: string): string | null {
  const at = html.indexOf('data-testid="water-frame-body"');
  if (at < 0) return null;
  const start = html.lastIndexOf("<div", at), tag = /<(\/?)div\b[^>]*>/g;
  tag.lastIndex = start;
  for (let depth = 0, m = tag.exec(html); m; m = tag.exec(html)) { depth += m[1] ? -1 : 1; if (!depth) return html.slice(start, tag.lastIndex).replace(' data-testid="water-info"', " data-scroll").replace(KEPT_DROP, "").replace(KEPT_PICTURES, ""); }
  return null;
}

export const PRERENDER_CSS = "#kept-info:not([hidden]){display:flex;flex-direction:column;flex:1;min-height:0}#kept-conditions:not([hidden]){flex:1;min-height:0;overflow:auto}#kept-info[data-bare] :has(+[data-scroll]){display:none}" + "#prerender{position:fixed;top:0;left:0;right:0;bottom:0;display:flex;z-index:1;background:var(--cift-bg)}" +
  "#prerender~#root{transform:scale(.01);transform-origin:0 0}" + DAYS_CSS;

/** (T405) Frames the app's pane must hold still (the same boxes) once it has every part the prerendered pane shows. */
export const SETTLE_FRAMES = 3;
/** (T405) A pane that differs from the prerendered one (a live feed changed a part) is handed over once it has been still this long (ms). */
export const QUIET_MS = 1000;
/** (T405) The longest the hand-over waits once the app's pane is drawn (ms): then it hands over, said in the console. */
export const SETTLE_MAX_MS = 5000;

/**
 * THE HAND-OVER, a module script (deferred; it never blocks the parse). The app's regs pane is the same pane at the same
 * place; the prerendered one goes — and the app's is drawn at full size in the same frame, keeping the reader's scroll —
 * when the app's pane is COMPLETE (T405): it shows every part (data-testid) the prerendered pane shows (the access strip,
 * the salmon row… arrive after its first frame) and has held still for SETTLE_FRAMES frames; or, when a part differs from
 * the build's (a live feed), once it has held still for QUIET_MS; or at the reader's first click / key (the app is up:
 * they get it at once); or after SETTLE_MAX_MS, said in the console; or at once when the app says it could not load.
 *
 * THE MAP HAS ITS TWIN TOO. A water of several parts opens on its Map (T1140, the owner's "B: first part + list"), and on a
 * phone or a tablet, where the Map is a tab of its own, the prerendered pane is that Map view (pane.tsx), its map still
 * empty. The page goes once the app's tab is the chosen one, its bar has read the water (no `water-map-status` line) and
 * has held still for QUIET_MS (the live salmon can join two parts just after the first read); a slow or failed read goes
 * after SETTLE_MAX_MS, as above. A link to its Regulations (`?view=regs`) has no twin there and goes at once. On a desktop
 * the Map stands beside the card and has no tab: the pane is the card's Regulations and waits for them.
 *
 * A start on another view (`?view=conditions|map`), or on a part or a
 * day the build did not draw (`?blk=&m=`, `?ix=`, `?date=`), has no prerendered twin: it goes at once. So does it when the app has moved off the page.
 */
export const HANDOFF = `<script type="module">${DAYS_SCRIPT}${SIGN_SCRIPT}` +
  `const p=document.getElementById("prerender"),r=document.getElementById("root"),q=new URLSearchParams(location.search),v=q.get("view"),w=location.pathname;` +
  // the drawn one of an id (a prerendered pane holds every layout's; only the window's is drawn)
  `const d=(e,i)=>[...e.querySelectorAll('[data-testid="'+i+'"]')].find(x=>x.offsetParent!==null);` +
  `const ids=e=>new Set([...e.querySelectorAll("[data-testid]")].filter(x=>x.offsetParent!==null).map(x=>x.getAttribute("data-testid")));` +
  `const go=()=>{if(!p.isConnected)return;for(const i of["regs-scroll","water-map-parts-list"]){const a=d(p,i),b=d(r,i);if(a&&b)b.scrollTop=a.scrollTop}p.remove();o.disconnect()};` +
  // the app's pane's boxes: the scroll's place and size, its content's height, the header's, its parts' count
  `const k=()=>{const b=d(r,"regs-scroll"),h=d(r,"regs-header"),g=d(r,"regs-view");if(!b||!h||!g)return"";const q=b.getBoundingClientRect();return[q.top,q.height,b.scrollHeight,h.offsetHeight,g.querySelectorAll("[data-testid]").length].join()};` +
  // the Map's boxes, on a layout where it is a tab (phone, tablet) and is the open one: its bar's place, size and parts' count
  `const mo=()=>{const e=d(r,"water-view-map");return!!e&&e.getAttribute("aria-selected")==="true"};` +
  `const mk=()=>{const b=mo()&&!d(r,"water-map-status")&&d(r,"water-map-bar");if(!b)return"";const q=b.getBoundingClientRect();return["map",q.top,q.height,b.querySelectorAll("[data-testid]").length].join()};` +
  `const pv=d(p,"regs-view"),want=pv?[...ids(pv)]:[];let t0=-1,l="",n=0,c=0;` +
  `const f=()=>{if(!p.isConnected)return;if(location.pathname!==w)return go();const m=mk(),g=m||k(),t=performance.now();if(g!==l){l=g;n=0;c=t}else n++;` +
  `if(g&&n>=${SETTLE_FRAMES}){if(t-c>=${QUIET_MS})return go();if(!m){const has=ids(d(r,"regs-view"));if(want.every(i=>has.has(i)))return go()}}` +
  `if(t-t0>${SETTLE_MAX_MS}){console.info("hand-over: the app's pane did not settle in ${SETTLE_MAX_MS} ms; handed over");return go()}requestAnimationFrame(f)};` +
  // (T1708, bug r2-site-3) the app could not load its data: its own words and "Try again" are what the reader needs, never a still page over them
  `const no=()=>d(r,"boot-failed")||d(r,"regs-retry")||d(r,"water-retry");` +
  `const o=new MutationObserver(()=>{if(no())return go();if(t0>=0)return;if(d(r,"regs-header")||mo()||location.pathname!==w){t0=performance.now();requestAnimationFrame(f)}});` +
  // a click on a prerendered link (‹, ×, "Rule book p.N") is left to the link
  `const now=e=>{if(!(e.target.closest&&e.target.closest("a"))&&(k()||mo()))go()};p.addEventListener("click",now,true);addEventListener("keydown",now,true);` +
  // (T622 G6) a start on another view, or on a part / day the build did not draw (`blk` + `m` a place, `ix` a part, `date` a day), has no prerendered twin
  `if((v&&(v!=="regs"||!pv))||["blk","m","ix","date"].some(k=>q.has(k)))p.remove();else o.observe(r,{childList:true,subtree:true})` +
  `</script>`;


/**
 * (T405) THE APP'S SCRIPT, ASKED FOR AFTER THE FIRST PAINT. As a `defer` tag in the page it is requested while the page
 * parses, before the prerendered pane paints, and Lighthouse's lab model (lantern) then counts its download and run (the
 * 3.5 MB bundle, ~1 MB on the wire) in the page's largest paint even though the pane painted without it. Asked for one frame
 * after the pane's first paint, it starts a frame later (milliseconds) and is not in that paint's chain. A page opened in a
 * background tab (no frames) asks at once. (T1928, Dawson 2026-12-25 "yes": "Ask again after 5, 15 and 45 seconds, and when a person presses a
 * button.") A lost one is asked for again by itself, then every minute; its tag is taken out first, so the app never runs twice. One script only: the export's index (its own chunks are loaded by it).
 */
export const afterPaint = (src: string): string => `<script type="module">` +
  `const W=[5,15,45,60];let n=0,t;` +
  `const g=()=>{clearTimeout(t);if(document.querySelector('script[src="${src}"]'))return;const s=document.createElement("script");s.src="${src}";` +
  `s.onerror=()=>{s.remove();t=setTimeout(()=>dispatchEvent(new Event("${ASK_APP}")),W[Math.min(n++,3)]*1e3);dispatchEvent(new Event("${NO_APP}"))};document.body.append(s)};` +
  `addEventListener("${ASK_APP}",g);addEventListener("online",g);` +
  `document.visibilityState==="hidden"?g():requestAnimationFrame(()=>setTimeout(g))` +
  `</script>`;

/** (T1928) a stylesheet that was lost is asked for again every 15 seconds (web-shell.mjs `CSS_AGAIN`: the same text) */
export const CSS_AGAIN = `onerror="setTimeout(this.replaceWith.bind(this,this.cloneNode()),15e3)"`;

/** (T844) the web export's opening coho, between its marks (tools/web-shell.mjs `MARKED`) */
export const BOOT_COHO = /<!--boot-coho-->[\s\S]*?<!--\/boot-coho-->/g;

export interface AppDocument {
  /** the page's head: title, description, canonical, social tags, JSON-LD (built by site.ts) */
  readonly head: string;
  /** the inlined critical CSS and the shared pane stylesheet's path */
  readonly critical: string; readonly cssHref: string;
  readonly preload: readonly string[];
  readonly item: string; readonly pane: string;
  /** (T304) the water's bundle region (`WaterModel.focus`): the app focuses the release on it before its first read */
  readonly region: string | null;
}

/**
 * The app's index.html (the web export's) as a water page: its title replaced by the page's head, its render-blocking
 * stylesheets (the map's) loaded without blocking, the "needs JavaScript" line gone (the page reads without it), the pane
 * beside the app's empty root, and the hand-over. (T844) The export's opening coho is taken out: the pane is the first paint.
 */
export function appDocument(template: string, d: AppDocument): string {
  // (T844) the export's opening coho (tools/web-shell.mjs) is the app's first paint, not a water page's: the pane is that
  let t = template.replace(BOOT_COHO, "");
  const need = (re: RegExp, what: string) => { if (!re.test(t)) throw new Error(`seo: the app's index.html has no ${what}`); };
  // (T304) every water page names its region: a page without one would land reading the whole core + water files
  if (d.region === null || regionOfTile(d.region) !== d.region) throw new Error(`seo: water ${d.item} names no bundle region (${d.region})`);
  const [pane, ...kept] = d.pane.split(KEPT);
  need(/<title>[^<]*<\/title>/, "<title>"); need(/<div id="root"><\/div>/, `<div id="root"></div>`); need(/<\/head>/, "</head>");
  t = t.replace(/<html lang="[^"]*"/, `<html lang="en-CA"`)
    .replace(/<title>[^<]*<\/title>/, "")
    // (T910) the home page's description (tools/web-shell.mjs `withHomeHead`): a water page has its own, in `d.head`
    .replace(/<meta name="description" content="[^"]*">/, "")
    // (T1477) and its canonical (tools/web-shell.mjs `withHomeHead`): a water page names itself
    .replace(/<link rel="canonical" href="[^"]*">/, "")
    .replace(/<link rel="preload" href="([^"]+\.css)" as="style">/g, "")
    // (T910) the export preloads its script (tools/web-shell.mjs `paintFirst`); a water page asks for it after its pane
    .replace(/<link rel="preload" href="[^"]+\.js" as="script">/g, "")
    .replace(/<link rel="stylesheet" href="([^"]+\.css)">/g, `<link rel="stylesheet" href="$1" media="print" onload="this.media='all'" ${CSS_AGAIN}>`)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, "")
    .replace(/<script src="([^"]+)" defer><\/script>/g, (_, src: string) => afterPaint(src))
    .replace(/<\/head>/, `${d.head}<meta name="cift:item" content="${d.item}"><meta name="cift:region" content="${d.region}">` +
      d.preload.map((f) => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`).join("") +
      `<style>${d.critical}</style><link rel="stylesheet" href="${d.cssHref}"></head>`)
    .replace(/<div id="root"><\/div>/, () => `<div id="prerender">${pane}</div><div id="root"></div>${kept.map((k) => { const at = k.indexOf("-->"); return `<div id="kept-${k.slice(0, at)}" data-item="${d.item}" hidden>${k.slice(at + 3)}</div>`; }).join("")}${HANDOFF}`);
  // (T1042) the PNG icons Google Search reads (the export's home page carries them; a template without them gets them here)
  return withIconLinks(t);
}
