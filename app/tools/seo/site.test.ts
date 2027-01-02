/**
 * T193-T198 on the committed regs fixture release (43 waters on 2026-10-27), written to a gitignored dist folder: the water
 * pages (T269: the app's own regs pane, prerendered) and their verdicts, the sitemap / canonical / JSON-LD gates, the hubs,
 * the performance budget and the hosting config. Mutation-pinned where a gate could be vacuous: each planted fault must be
 * reported by the gate that owns it.
 */
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { parse } from "./layouts";
import { LAYOUTS } from "./prerender";
import type { LayoutClass } from "@app/ui";
import { PLAY_STORE_URL, STORE_CONTACT, androidGeoUrl, bcNow, buildRegsPage, noticesVM, regionPageName, iosDirectionsUrl, versionHeaders, type RegsPage } from "@app/core";
import { loadRegsInputs, openRegsStore } from "@app/data/regs";
import { openRegsFixture } from "@app/data/release/node";
import { BUDGET, blockingScripts, checkBudget, gz, measure, pageSize } from "./budget";
import { buildAll, readConfig, writeSite, type Built } from "./build";
import { pngSize } from "./share";
import { branded, SHARE_H, SHARE_W, footStores } from "./html";
import { TODAY } from "./fixture";
import { headersFile, hostWorker, HSTS, redirectFor, redirectsFile } from "./hosting";
import { checkJsonLd, waterLd } from "./jsonld";
import { buildDayOf, formerName, regionBox } from "./model";
import { regionLabel } from "./html";
import { slugOf } from "./slug";
import { fitQuery, parseStartLink } from "@app/ui";
import { LIST_SPLIT_AT, SHARE_LINE, watersOf, staleSnapshot } from "./site";

/** the smallest alpha in an 8-bit RGBA, non-interlaced PNG (inflate its IDATs, undo the row filters): 255 = every pixel opaque */
function minAlpha(png: Uint8Array): number {
  const b = Buffer.from(png);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  if (b[24] !== 8 || b[25] !== 6 || b[28] !== 0) throw new Error("minAlpha: not an 8-bit RGBA PNG, not interlaced");
  const idat: Buffer[] = [];
  for (let at = 8; at < b.length;) { const n = b.readUInt32BE(at), t = b.toString("ascii", at + 4, at + 8); if (t === "IDAT") idat.push(b.subarray(at + 8, at + 8 + n)); at += 12 + n; }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 4, out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]!;
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]!, a = x >= 4 ? out[y * stride + x - 4]! : 0, u = y > 0 ? out[(y - 1) * stride + x]! : 0, c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4]! : 0;
      const pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c);
      out[y * stride + x] = (v + (f === 0 ? 0 : f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : (pa <= pb && pa <= pc ? a : pb <= pc ? u : c))) & 255;
    }
  }
  let min = 255;
  for (let i = 3; i < out.length; i += 4) min = Math.min(min, out[i]!);
  return min;
}
const APP = join(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = join(APP, "dist/seo-test");
const site = readConfig();
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
// (T2099) the pages are built as the website is (`runner.mjs` takes `.web` files first): the tests' own alias hands every module the PHONE's
// `spotParts`, whose pin on a water's page no website has
vi.mock("../../packages/ui-native/src/spotParts.native", () => import("../../packages/ui-native/src/spotParts.web"));

let built: Built;
beforeAll(async () => { built = await buildAll({ loader: openRegsFixture(), on: TODAY }); }, 180_000);
const cssPath = () => built.build.cssHref.slice(1);
const waters = () => built.build.pages.filter((p) => p.kind === "water");
const hubs = () => built.build.pages.filter((p) => p.kind !== "water");
/** what a water page draws: its prerendered pane, without the head */
const pane = (html: string) => html.slice(html.indexOf('<div id="prerender">'), html.indexOf('<div id="root">'));

describe("T193 + T269 water pages (the app's own pane) and About", () => {
  it("one page per water with rules; a hub page ships no script, a water page only the app's (deferred), its later days (data, T1739) and the hand-over (a module)", () => {
    expect(waters().length).toBe(built.build.models.length);
    expect(waters().length).toBeGreaterThan(20);
    for (const p of built.build.pages) expect(blockingScripts(p.html), p.path).toEqual([]);
    for (const p of hubs()) {
      // (T1010) a region hub's one script: its water search, self-hosted and deferred (the lists below work without it)
      expect(p.html.replace(/<script src="\/assets\/region-find\.[0-9a-f]{10}\.js" defer><\/script>/, ""), p.path).not.toMatch(/<script(?![^>]*ld\+json)/);
      expect(text(p.html), p.path).toMatch(/not a legal document/i);
    }
    for (const p of waters()) {
      expect([...p.html.matchAll(/<script(?![^>]*ld\+json)([^>]*)>/g)].map((m) => m[1]), p.path).toEqual([' type="application/json" id="days"', ' type="module"']);
      expect(text(pane(p.html)), p.path).toMatch(/Not legal advice/);   // the pane's own line, as the app draws it
    }
  });

  it("(T269) a water page IS the app's pane: the app's document, the Shell's regs pane in it, no text-only body", () => {
    for (const p of waters()) {
      const m = built.build.models.find((x) => p.path === `/water/${built.build.slugMap.waters[x.id]!.slug}`)!;
      expect(p.html, p.path).toContain(`<meta name="cift:item" content="${m.id}">`);
      // (T304) and its bundle region, the one the app reads the page's frames from: one of the water's own regions
      expect(m.focus, p.path).toMatch(/^(?:[1-8]|7a|7b)$/);
      expect(m.regions, p.path).toContain(parseInt(m.focus!, 10));
      expect(p.html, p.path).toContain(`<meta name="cift:region" content="${m.focus}">`);
      for (const id of ["water-frame", "regs-header", "regs-scroll", "keep-tab"]) expect(pane(p.html), `${p.path} ${id}`).toContain(`data-testid="${id}"`);
      expect(pane(p.html), p.path).toContain(m.name);
      // the retired text page (T193's html.ts body) is nowhere: no <main>, no answer paragraph, no "Open in the app"
      expect(p.html, p.path).not.toMatch(/<main>|class="answer|class="app"/);
      expect(p.html.indexOf('<div id="prerender">'), p.path).toBeLessThan(p.html.indexOf('<div id="root"></div>'));
    }
  });

  it("(T1152) a water page carries its own Facts tab once, hidden, for the app to show on the Facts press", () => {
    const kept = (html: string) => html.slice(html.indexOf('<div id="kept-info"'), html.indexOf('<script type="module">', html.indexOf('<div id="kept-info"')));
    for (const p of waters()) {
      expect(p.html.split('<div id="kept-info" ').length, p.path).toBe(2);
      expect(text(kept(p.html)).length, p.path).toBeGreaterThan(40);
      expect(kept(p.html), p.path).not.toContain("data-testid");
    }
  });

  it("(owner 2026-10-29) the pane's ‹ and × are links to the map at that water before the app runs", () => {
    for (const p of waters()) {
      const id = /<meta name="cift:item" content="([^"]+)">/.exec(p.html)![1]!;
      const links = [...pane(p.html).matchAll(/<a href="([^"]+)"[^>]*data-testid="(water-back|water-close)"/g)].map((m) => [m[2], m[1]]);
      expect(new Set(links.map(([t]) => t)), p.path).toEqual(new Set(["water-back", "water-close"]));
      for (const [, href] of links) expect(href, p.path).toBe(`/?show=${id}`);
      expect(pane(p.html), p.path).not.toMatch(/role="button"[^>]*data-testid="water-(back|close)"/);
    }
  });

  it("(T1140) a water of several parts is its Map on a phone and a tablet, as the app lands it, and its Regulations on a desktop; one part is its Regulations everywhere", () => {
    type Drawn = { id: string; selected: string | null; on: LayoutClass[] };
    /** every element with a test id and the layouts it is drawn on (`vh-<layout>` on it or on anything round it hides it there) */
    const drawn = (html: string): Drawn[] => {
      const out: Drawn[] = [];
      const walk = (nodes: ReturnType<typeof parse>, on: readonly LayoutClass[]) => {
        for (const n of nodes) {
          if (n.t !== "el") continue;
          const as = new Map(n.attrs.get("phone")!), cls = (as.get("class") ?? "").split(" ");
          const here = on.filter((l) => !cls.includes(`vh-${l}`)), id = as.get("data-testid");
          if (id) out.push({ id, selected: as.get("aria-selected") ?? null, on: here });
          walk(n.children, here);
        }
      };
      walk(parse(pane(html), "phone"), LAYOUTS);
      return out;
    };
    const on = (html: string, is: (d: Drawn) => boolean) => { const all = drawn(html).filter(is).flatMap((d) => d.on); return LAYOUTS.filter((l) => all.includes(l)); };
    const at = (path: string) => waters().find((p) => p.path === path)!.html;
    const views = (html: string) => ["water-map-parts-list", "water-place", "water-map-status", "regs-scroll"].map((id) => [id, on(html, (d) => d.id === id)]);
    const chosen = (html: string) => ["water-view-regs", "water-view-map"].map((id) => [id, on(html, (d) => d.id === id && d.selected === "true")]);
    expect(views(at("/water/chilliwack-river"))).toEqual([["water-map-parts-list", ["phone", "tablet"]], ["water-place", ["phone", "tablet"]],
      ["water-map-status", []], ["regs-scroll", ["desktop"]]]);
    expect(chosen(at("/water/chilliwack-river"))).toEqual([["water-view-regs", ["desktop"]], ["water-view-map", ["phone", "tablet"]]]);
    const one = built.build.models.find((m) => m.parts.length === 1)!;
    expect(views(at(`/water/${built.build.slugMap.waters[one.id]!.slug}`))).toEqual([["water-map-parts-list", []], ["water-place", []],
      ["water-map-status", []], ["regs-scroll", ["phone", "tablet", "desktop"]]]);
  });

  it("each page's verdict is the app's answer for that water (and a planted wrong verdict is caught)", async () => {
    const store = await openRegsStore(openRegsFixture());
    // the pane's own status word: the strip's `st:<status>` (one part: the page opens on it)
    const shown = (html: string) => [...new Set([...pane(html).matchAll(/data-testid="st:(open|closed)"/g)].map((m) => m[1]))][0] ?? "";
    const app = async (id: string, partIx: number): Promise<RegsPage> => buildRegsPage(
      await loadRegsInputs(store, { kind: "part", item: id, partIx }, TODAY.day, TODAY.weekday, TODAY.year),
      { today: TODAY.day, who: { age: "adult", residency: "resident" } });
    const mismatches = (html: string, status: string) => (shown(html) === status ? [] : [`${shown(html)} vs ${status}`]);
    let checked = 0;
    // the pane renders on the app's B.C. clock (UTC-7 all year), so compare on that day; (T1355) never the machine's
    // zone: vitest's America/Vancouver is UTC-8 since 1 Nov 2026, an hour behind, and from 07:00 to 08:00 UTC on the
    // eve of a change (gnis:10307, Dec 1) the two days disagree
    const now = buildDayOf(bcNow());
    for (const m of built.build.models.filter((x) => x.parts.length === 1)) {
      const page = waters().find((p) => p.path === `/water/${built.build.slugMap.waters[m.id]!.slug}`)!;
      const s = (buildRegsPage(await loadRegsInputs(store, { kind: "part", item: m.id, partIx: 0 }, now.day, now.weekday, now.year),
        { today: now.day, who: { age: "adult", residency: "resident" } })).status;
      if (s !== "open" && s !== "closed") continue;
      expect(mismatches(page.html, s), m.id).toEqual([]);
      checked++;
    }
    expect(checked).toBeGreaterThan(10);
    const vedder = waters().find((p) => p.path === "/water/vedder-river")!;
    const flipped = shown(vedder.html) === "open" ? "closed" : "open";
    expect(mismatches(vedder.html.replaceAll(`data-testid="st:${shown(vedder.html)}"`, `data-testid="st:${flipped}"`), shown(vedder.html))).not.toEqual([]);
    expect(await app("gnis:8634", 0)).toBeTruthy();
  }, 120_000);

  it("About names the sources and gives the support address (Apple 1.5: it is the App Store Support URL)", () => {
    const about = built.build.pages.find((p) => p.path === "/about")!;
    expect(text(about.html)).toMatch(/free, non-profit/);
    expect(text(about.html)).toMatch(/Environment and Climate Change Canada/);
    expect(about.html).toContain(`<p>Contact: <a href="mailto:${STORE_CONTACT}">${STORE_CONTACT}</a></p>`);
  });

  it("(T1100) the licences page lists every shipped package and font with a link to our copy of its text, and every footer links it", () => {
    const pg = built.build.pages.find((p) => p.path === "/open-source")!;
    const rows = noticesVM().rows;
    const items = [...pg.html.matchAll(/<li>([^<]*): ([^<]*)\. <a href="([^"]*)"/g)].map((m) => [m[1], m[2], m[3]]);
    expect(items).toEqual(rows.map((r) => [r.name, r.licence, r.url]));
    expect(rows.length).toBeGreaterThan(30);
    // the licence TEXT files are served as text/plain under /licences/* (hosting.ts): the page must sit outside that prefix
    expect(built.build.pages.filter((p) => p.path === "/licences" || p.path.startsWith("/licences/"))).toEqual([]);
    expect(hubs().every((p) => p.html.includes('<a href="/open-source">Open-source licences</a>'))).toBe(true);
  });

  it("(T1737) a region, letter, topic and changes page says the rule book's last day beside its build day, and nothing where the release has none", async () => {
    const line = (b: typeof built) => { const p = b.build.pages.find((x) => x.path === "/region/2")!; return /Rules built [^.]*?\. ?(Valid to [^.]*\.)?/.exec(text(p.html))?.[1] ?? null; };
    const until = async (valid_until: string | null) => {
      const l = openRegsFixture();
      const loader = Object.assign(Object.create(l), { manifest: { ...l.manifest, regulations: { ...l.manifest.regulations, valid_until } } });
      return line(await buildAll({ loader, on: TODAY, bare: true }));
    };
    expect([await until("2027-03-31"), await until(null)]).toEqual(["Valid to Mar 31, 2027.", null]);
  });

  it("the privacy policy is a page, linked from every footer, and says what leaves the device", () => {
    const pv = built.build.pages.find((p) => p.path === "/privacy")!;
    expect(text(pv.html)).toMatch(/Open-Meteo/);
    expect(text(pv.html)).toMatch(/salted one-way hash/);
    // (T739) the push-token paragraph, whole: the owner's line with his 2026-11-20 pick "Claude's edit" (iPhone / Apple
    // only, "I/my", what the server keeps)
    expect(text(pv.html)).toContain("Push token On an iPhone, when notifications are on and at least one is set (a gauge alert or "
      + "“New regulations data”), the app sends my server a push token for this phone: an address Apple "
      + "issues so a message can reach the app. With it I keep only whether it is for Apple’s test or live push service and "
      + "when it was registered. I use it only to send, through Apple’s push service, a silent signal telling the app to check "
      + "for new data and, when a new data release is out and your download setting allows it, to start downloading it; the signal carries no words, no waters and no location. I do not receive your alerts, the waters you "
      + "watch or where you are. I do not store your IP address with it: to limit abuse I keep only a salted one-way hash of it "
      + "for a day’s counting. The token is deleted when you turn notifications off, or when Apple tells me it no longer works. "
      + "From version 0.10.0, the app sends the token only while this phone lets it show notifications and at least one is on; if you turn notifications off for the app in the phone’s settings, the app tells my server to delete the token the next time you open it. A token the app has not sent again for 30 days is deleted (the app sends it again about once a week when you open it), and it is not used after those 30 days. "
      + "It is not linked to you or to an account and is not backed up.");
    expect(text(pv.html)).toContain("The app sends me five things: a problem report, only when you press Send; your answer about how clear a river is, with a photo if you add one, only when you press Send; unless you switch "
      + "it off, a short error report when the app itself fails; on an iPhone with notifications on, a push token so I can "
      + "tell the app to check for new data; and, in the phone app, its random install id each time the app starts or comes back to the front, "
      + "so I can count installs and keep Mapbox’s cost in check (see Counting map users).");
    // (T2171, owner 2027-01-01, the text as approved) the answer about a river's clarity: what it holds, who reads it, how long it is kept
    for (const said of ["Three things that can show roughly where you were do leave it, all explained below: a saved spot’s place, rounded to about 1 km, goes to a weather service; "
        + "a problem report you choose to send includes the middle of the map you were looking at; and an answer about how clear a river is, if you choose to send one, can name the stretch of it you tapped, and the place if you marked it on the map or sent it from a saved visit, to about 100 m.",
      "the map centre in a problem report you choose to send, and the river, the stretch and the place in a clarity answer you choose to send.",
      "On a river’s Conditions page, and on a visit you saved, you can tell me how clear the water is. Sending an answer is your choice.",
      "the river, and the stretch of it you tapped on the map;", "the place on the river, to about 100 m, if you marked it on the map or sent it from a visit to a saved spot;", "the time you pressed Send, and the day you saw the water;", "how clear you said the water is, and what you measured, if you typed it;",
      "It holds no name, no email, no install id and not your GPS position, unless it is a spot you pinned where you stood. The stretch, the place and the day can show where someone was, but not who. "
        + "Answers are stored privately on Cloudflare and are read only by me. I use them to check and improve the water clarity map. I may publish the map, but not single answers or photos. "
        + "To limit abuse I keep a salted one-way hash of your IP address for a day’s counting, apart from the answers. "
        + "Because an answer is not connected to you, I can’t find yours to delete it. Please leave people out of a photo. If you are in one, write to privacy@canifishthis.ca with the river and the day, and I delete it. I keep the answers for as long as the clarity map is in use."])
      expect(text(pv.html)).toContain(said);
    // (T1164, owner 2026-12-17 "Yes we should") the crash report's screen line, whole, with the part whose boundary caught it
    expect(text(pv.html)).toContain("the kind of screen you were on — map, conditions, runs, spots, menu or a water page — and, when a water was open, that water’s id number in my data "
      + "and how its page was set (which view and part, whether the whole water was shown, whether a search or a spot was open), and, when a part of the app could not be drawn, "
      + "which part it was (for example the map key, a panel or search); never the water’s name, where you were or what you searched for;");
    // (T1386) the install id's use, said whole: what is asked, kept, and for how long
    expect(text(pv.html)).toContain("It is kept in its own store, apart from reports, error records and email addresses, and I do not join them.");
    expect(text(pv.html)).toContain("A month’s list of which installs asked is deleted after 3 months, and an install’s hash is deleted when that install has not asked for 400 days.");
    // (T1122) the owner's words 2026-12-08: Mapbox's own part, and what works offline
    expect(text(pv.html)).toContain("Satellite imagery needs the internet, except areas you save for offline use. The phone app's map is made by Mapbox. Each time the map opens, the app tells Mapbox, with a random number for this install, so Mapbox can count its users. Mapbox's own location data collection is turned off. Saving a satellite area for offline use downloads it from Mapbox.");
    expect(text(pv.html)).not.toContain("Imagery is shown only while online");
    expect(text(pv.html)).toContain("The services named above (Cloudflare, Open-Meteo, Esri, Mapbox, Apple for push and for the App Store version check, and Google Play for its update check) receive only "
      + "the requests described here.");
    // (T1737) the phone's own backup holds the spots (`plugins/with-backup-rules.js`, iCloud): the page never says they are only on the device
    for (const said of ["The spots you save and their photos stay on your device, and in your phone’s own backup if you have it on. I never see either, unless you press “Tell us” on a visit (see Saved spots). Apart from that, the app never sends me your GPS position.",
      "The pictures of your spots stay on your device and are never sent to me. Your phone’s own backup can keep a copy.",
      "Spots, notes and photos are stored on your device, and there is no account. I never see them, unless you press “Tell us” on a visit to a river: then I get how clear the water was, the day and the place, to about 100 m, but not your notes or the visit’s photos. If you pinned the spot where you stood, that place is where you were. You can take it off before you send. If your phone’s own backup is on, it can keep a copy in your Google account or iCloud. "
        + "If you delete the app or clear its data, they are gone from the device and I cannot recover them. Your phone’s backup may bring them back when you install the app again.",
      "The picture in an answer is sent to me when you press Send.", "a photo, if you add one. Your phone makes it smaller first, and leaves out where and when it was taken and with what camera;",
      "Spots, their photos, notes and settings live on your device: delete them in the app, or uninstall the app, and they are gone from it. If your phone’s own backup is on, it can keep its last copy in your Google account or iCloud; you delete that copy there."])
      expect(text(pv.html)).toContain(said);
    expect(text(pv.html)).not.toMatch(/only on your device/);
    // (T1098) the page's claims pinned to the code where it is cheap: the map app per platform, the headers sent, the install id with an email
    const t = text(pv.html);
    expect(t).toContain("Directions, in the phone app, opens the map app you choose from your phone’s own list");
    expect(iosDirectionsUrl("apple", 49, -123)).toContain("maps.apple.com");
    expect(androidGeoUrl(49, -123)).toBe("geo:49,-123?q=49,-123");
    expect(t).toContain("from the phone app, your phone’s system name and version");
    expect(versionHeaders({ version: "0.9.0", build: 45, sha: null, date: null }, { platform: "ios 18.1", ua: true })["User-Agent"]).toContain("ios 18.1");
    expect(versionHeaders({ version: "0.9.0", build: 45, sha: null, date: null }, { platform: "web", ua: false })["User-Agent"]).toBeUndefined();
    expect(t).toContain("It is stored in the same record as the install id, so a report with an email can be connected to you");
    expect(t).toContain("The one way it can be connected is a problem report you send with your email address");
    expect(t).not.toContain("which I cannot connect to a person;");
    expect(t).not.toContain("New app version");
    expect(t).toContain("on an iPhone from the App Store, the app asks Apple’s App Store which version is current");
    expect(text(pv.html)).not.toMatch(/Google issue|or Android|Google tell/);
    // (owner 2026-11-20 09:48) the page names its visit counter, so "This website" never says it runs no analytics
    expect(text(pv.html)).not.toMatch(/runs no analytics/);
    expect(text(pv.html)).toContain("the scripts it runs are these: the visit counter described above");
    expect(pv.html).toMatch(/href="\/privacy"/);
    // every hub page's footer (a water page is the app's pane: the app's More menu links it)
    expect(hubs().every((p) => p.html.includes('<a href="/privacy">Privacy policy</a>'))).toBe(true);
  });

  it("pages refresh with each release: a new release id and date are in the page", async () => {
    const next = await buildAll({ loader: openRegsFixture(), on: buildDayOf(new Date(2026, 10, 3, 12)), bare: true });
    const a = built.build.pages.find((p) => p.kind === "region")!, b = next.build.pages.find((p) => p.path === a.path)!;
    expect(text(b.html)).toContain("2026-11-03");
    expect(text(a.html)).toContain("2026-10-27");
  }, 120_000);
});

/**
 * (T866 S2) The builds of this file (and of gauges, gauges.share, legacy, appLinks) that read no water-page HTML, pane
 * stylesheet or share picture are BARE (`bare: true`: no pane is drawn, no PNG; ~1.5 s, not ~9 s). That is sound only
 * while a bare build is the full build minus exactly those: this pins it, over everything the bare-built tests read (each
 * call was also checked against a full build with its own arguments when it switched, T866 notes).
 * The full build `built` stays for what bare skips: the panes, their budget, the share cards, the static output.
 */
const sameAsFull = (b: Built) => {
  const waterFiles = new Set(b.build.pages.filter((p) => p.kind === "water").map((p) => `${p.path.slice(1)}/index.html`));
  const kept = ([k]: [string, unknown]) => !waterFiles.has(k) && !/^assets\/pane\./.test(k) && k !== "budget.json";
  return {
    pages: b.build.pages.map((p) => ({ path: p.path, kind: p.kind, hash: p.hash, title: p.title, description: p.description,
                                       ...(p.kind === "water" ? {} : { html: p.html }) })),
    snapshot: b.build.snapshot, models: b.build.models, slugMap: b.build.slugMap, removed: b.build.removed, regions: b.build.regions,
    gauges: b.build.gauges, siteFiles: [...b.build.files].filter(kept).sort(), files: [...b.files].filter(kept).sort(),
    legacy: b.legacy, problems: b.problems,
  };
};
// (T1425 pick B) a water with a shared-name line (the composer's, `sameNameOfIndex`) says it in its title and its
// description in place of site.ts's own "near <town>" / "no. k". MUTATION: compute `line` as undefined always (the old
// qualifier) -> the title has no line and the description says "near <town>".
describe("(T1425) the web titles say the composer's shared-name line", () => {
  it("title and description carry the line; a water without one has none", async () => {
    const lines = { size: 1, get: (id: string) => (id.endsWith("1") ? `L${id.replace(/\D/g, "").slice(-4)}` : undefined) } as unknown as ReadonlyMap<string, string>;
    const b = await buildAll({ loader: openRegsFixture(), on: TODAY, bare: true, sameNames: { lines } });
    const ws = b.build.pages.filter((p) => p.kind === "water");
    const withLine = ws.filter((p) => / \(L\d+\) /.test(p.title));
    expect(withLine.length).toBeGreaterThan(0);
    for (const p of withLine) expect(p.description, p.path).toMatch(/\(L\d+\): /);   // the line holds the region: said once
    expect(ws.filter((p) => !/ \(L\d+\) /.test(p.title)).every((p) => !/\(L\d+/.test(p.description))).toBe(true);
    // (T1705) and every list tells the namesakes apart: the line after the name, in the page and in the region's search
    const lists = b.build.pages.filter((p) => ["region", "letter", "topic"].includes(p.kind));
    for (const m of b.build.models.filter((x) => lines.get(x.id))) {
      const row = `<li><a href="/water/${b.build.slugMap.waters[m.id]!.slug}">${m.name}</a> <span class="tag">${lines.get(m.id)}</span></li>`;
      for (const r of m.regions) expect(lists.find((p) => p.path === `/region/${r}`)!.html).toContain(row);
      const names = [...b.build.files].filter(([n]) => /^assets\/region-\d+\./.test(n)).flatMap(([, j]) => JSON.parse(j) as unknown[][]);
      expect(names).toContainEqual([m.name, `/water/${b.build.slugMap.waters[m.id]!.slug}`, [], lines.get(m.id)]);
    }
  }, 120_000);
});

describe("(T866) a bare build", () => {
  it("is the full build without the water panes and the share pictures: every page but a water page's HTML, the snapshot, hubs, redirects, sitemap and other files are equal", async () => {
    const bare = await buildAll({ loader: openRegsFixture(), on: TODAY, bare: true });
    expect(sameAsFull(bare)).toEqual(sameAsFull(built));
    // and it skips what it says it skips (else the full build `built` checks nothing the bare ones do not)
    expect([...bare.binary.keys()].filter((n) => n.startsWith("share/"))).toEqual([]);   // (T1042: the icons are in it)
    expect(bare.build.pages.filter((p) => p.kind === "water").every((p) => p.html === "")).toBe(true);
    expect(built.binary.size).toBeGreaterThan(20);
  }, 120_000);
});

describe("T194 sitemap, robots, canonicals, structured data", () => {
  it("the sitemap lists exactly the built pages (and the app's own root), robots points to it", () => {
    const sm = built.files.get("sitemap-1.xml")!;
    const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
    expect(locs.length).toBe(built.build.pages.length + 1);
    expect(new Set(locs)).toEqual(new Set([`${site.origin}/`, ...built.build.pages.map((p) => `${site.origin}${p.path}`)]));
    expect(built.files.get("sitemap.xml")).toContain(`${site.origin}/sitemap-1.xml`);
    expect(built.files.get("robots.txt")).toContain(`Sitemap: ${site.origin}/sitemap.xml`);
    expect(built.files.get("robots.txt")).toMatch(/Disallow: \/api\//);
  });

  it("(T1042) a water's description is its own facts, not the template and not the licence quote; every page names the PNG icons", () => {
    const ws = waters();
    const descOf = (h: string) => /<meta name="description" content="([^"]*)">/.exec(h)![1]!;
    const facts = ws.filter((p) => !/from the B\.C\. synopsis\.$/.test(descOf(p.html)));
    expect(facts.length).toBeGreaterThan(ws.length / 2);   // the fixture's waters hold rules: most say them
    for (const p of ws) {
      const d = descOf(p.html);
      expect(d, p.path).not.toMatch(/in plain words|licence|\$\d/i);
      expect(/<meta property="og:description" content="([^"]*)">/.exec(p.html)![1], p.path).toBe(d);
    }
    expect(new Set(facts.map((p) => descOf(p.html).replace(/^.*?\): /, ""))).size).toBeGreaterThan(1);   // not one sentence on every page
    for (const [path, html] of built.files) if (path.endsWith(".html")) expect(html, path).toContain(`<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">`);
    expect(built.binary.has("apple-touch-icon.png") && built.binary.has("favicon-48x48.png")).toBe(true);
    // (T1633) the badges the foot and the spot page draw are the files the app draws
    for (const [served, file] of [["badges/google-play.png", "google-play-badge.png"], ["badges/app-store.png", "app-store-badge.png"]] as const)
      expect(Buffer.from(built.binary.get(served)!).equals(readFileSync(new URL(`../../packages/ui-native/src/store/${file}`, import.meta.url))), served).toBe(true);
    // every build-made shared block is kept out of a snippet: the legal box (a hub's, About's) AND the footer on every page
    // (T1633) the foot opens with Google Play's badge and its trademark line (kept out of a snippet too), except on a gauge
    // page, which has its own Get the app block
    const play = `<footer><div class="stores"><a class="play" id="foot-play" href="${PLAY_STORE_URL}"><img src="/badges/google-play.png" alt="Get it on Google Play" width="165" height="64"></a></div>` +
      `<p class="tm" data-nosnippet>Google Play and the Google Play logo are trademarks of Google LLC.</p><span data-nosnippet>`;
    for (const p of built.build.pages.filter((x) => x.kind !== "water")) {
      expect(p.html, p.path).toContain(p.kind === "gauge" ? "<footer><span data-nosnippet>" : play);
      if (["region", "letter", "topic"].includes(p.kind)) expect(p.html, p.path).toContain(`class="legal" data-nosnippet`);
    }
    for (const p of ["/about"]) expect(built.build.pages.find((x) => x.path === p)!.html, p).toContain(`class="legal" data-nosnippet`);
    // the touch icon is opaque: iOS draws a transparent corner black (the PNG's colour type 6 carries alpha: every pixel's A is 255)
    expect(minAlpha(built.binary.get("apple-touch-icon.png")!)).toBe(255);
    expect(minAlpha(built.binary.get("favicon-48x48.png")!)).toBeLessThan(255);   // the proof can fail: the tile's rounded corners are transparent
  });

  it("every canonical is the page's own https canifishthis.ca URL; titles <= 60, descriptions <= 155, all unique", () => {
    const titles = new Set<string>(), descs = new Set<string>();
    for (const p of built.build.pages) {
      expect(/<link rel="canonical" href="([^"]+)">/.exec(p.html)![1], p.path).toBe(`https://canifishthis.ca${p.path}`);
      const title = /<title>([^<]*)<\/title>/.exec(p.html)![1]!, desc = /<meta name="description" content="([^"]*)">/.exec(p.html)![1]!;
      expect(title.length, title).toBeLessThanOrEqual(60);
      expect(desc.length, desc).toBeLessThanOrEqual(155);
      expect(titles.has(title), `dup title ${title}`).toBe(false); titles.add(title);
      expect(descs.has(desc), `dup description ${desc}`).toBe(false); descs.add(desc);
    }
    expect(waters().find((p) => p.path === "/water/vedder-river")!.html).toContain("<title>Vedder River fishing regulations, B.C. — Can I Fish This?</title>");
    // the target query is in the title and the description, with where the water is; the pane names the water
    const v = waters().find((p) => p.path === "/water/vedder-river")!.html;
    expect(/<meta name="description" content="([^"]*)">/.exec(v)![1]).toMatch(/^Vedder River fishing regulations, B\.C\. \((near [^,]+, )?Region \d\): /);
    expect(v).toContain('<html lang="en-CA"');
  });

  it("the JSON-LD parses, has its required fields, and every fact in it is on the page; a planted fact is caught", () => {
    for (const p of built.build.pages) expect(checkJsonLd(p.html, site.origin, p.kind === "water" ? ["WebPage", "Place"] : undefined), p.path).toEqual([]);
    const v = waters().find((p) => p.path === "/water/vedder-river")!.html;
    // (T269) the pane draws no breadcrumb, date or FAQ: the water page's JSON-LD is the page and the water, nothing more
    expect(v).toMatch(/"@type":\["Place","RiverBodyOfWater"\]/);
    expect(v).not.toMatch(/BreadcrumbList|FAQPage|GeoCoordinates/);
    const planted = v.replace('"name":"Vedder River"', '"name":"Vedder River","slogan":"The best fishing in BC"');
    expect(checkJsonLd(planted, site.origin, ["WebPage", "Place"]).join("|")).toContain("The best fishing in BC");
    expect(checkJsonLd(v.replace(/<script type="application\/ld\+json">/, '<script type="application/ld+json">{'), site.origin)[0]).toMatch(/does not parse/);
    const hub = built.build.pages.find((p) => p.kind === "region")!.html;
    expect(checkJsonLd(hub.replace('"dateModified"', '"dateModifiedX"'), site.origin).join("|")).toMatch(/lacks dateModified/);
    expect(checkJsonLd(v, site.origin).join("|")).toMatch(/missing WebSite/);   // a hub's needs are not a water page's
  });

  it("lastmod moves only when a page's content hash moved", async () => {
    const later = await buildAll({ loader: openRegsFixture(), on: buildDayOf(new Date(2026, 10, 3, 12)), previous: built.build.snapshot, bare: true });
    const mod = (b: Built, path: string) => b.build.snapshot.pages[path]!.lastmod;
    const hashOf = (b: Built, path: string) => b.build.snapshot.pages[path]!.hash;
    const same = waters().filter((p) => hashOf(later, p.path) === hashOf(built, p.path)), moved = waters().filter((p) => hashOf(later, p.path) !== hashOf(built, p.path));
    expect(same.length).toBeGreaterThan(5);
    for (const p of same) expect(mod(later, p.path), p.path).toBe("2026-10-27");   // same rules a week on: lastmod stays
    for (const p of moved) expect(mod(later, p.path), p.path).toBe("2026-11-03");  // a season turned: lastmod is the build day
    // (T1705) a page that shows the build date and nothing else of the day keeps its hash: the date is also in its JSON-LD
    // (MUTATION: leave `dateModified` in `stable`, and every one of these moves)
    const dated = built.build.pages.filter((p) => p.kind !== "water" && p.html.includes('"dateModified":"2026-10-27"'));
    expect(dated.length).toBeGreaterThan(10);
    for (const p of dated) expect([p.path, hashOf(later, p.path), mod(later, p.path)]).toEqual([p.path, hashOf(built, p.path), "2026-10-27"]);
    const a = same[0]!.path;
    const edited = { ...built.build.snapshot, pages: { ...built.build.snapshot.pages, [a]: { hash: "old", lastmod: "2026-01-01" } } };
    const changed = await buildAll({ loader: openRegsFixture(), on: buildDayOf(new Date(2026, 10, 3, 12)), previous: edited, bare: true });
    expect(mod(changed, a)).toBe("2026-11-03");                 // the hash moved: lastmod is the build day
  }, 180_000);

  it("a slug, once committed, is the URL: a committed map is honoured and a removed water is reported for its 301", async () => {
    const slugMap = { version: 1 as const, waters: { ...built.build.slugMap.waters, "gnis:99999999": { slug: "long-gone-creek", region: 3 } } };
    const again = await buildAll({ loader: openRegsFixture(), on: TODAY, slugMap, bare: true });
    expect(again.build.removed).toEqual([{ id: "gnis:99999999", slug: "long-gone-creek", region: 3 }]);
    expect(again.files.get("_redirects")!.split("\n")[0]).toBe("/water/long-gone-creek /region/3 301");   // then the removed list pages
    expect(again.build.pages.map((p) => p.path)).toEqual(built.build.pages.map((p) => p.path));
  }, 120_000);
});

describe("specific-regulation pages (topics)", () => {
  it("a topic hub lists each water with one of its own sentences and links its water page", () => {
    const topics = built.build.pages.filter((p) => p.kind === "topic");
    expect(topics.length).toBeGreaterThan(3);
    const paths = new Set(waters().map((p) => p.path));
    for (const t of topics) {
      expect(t.html).toMatch(/<h1>/);
      for (const href of [...t.html.matchAll(/href="(\/water\/[^"#]+)/g)].map((x) => x[1]!)) expect(paths.has(href), `${t.path} -> ${href}`).toBe(true);
      expect(t.html, t.path).not.toMatch(/href="\/water\/[^"]*#/);   // the text page's anchors are gone with it (T269)
    }
    // (T1705) a province page counts each water once, however many regions it runs through
    const watersOf = (p: { html: string }) => [...p.html.matchAll(/<li><a href="(\/water\/[^"]+)">/g)].map((x) => x[1]!);
    const provincial = topics.filter((p) => p.path.startsWith("/topic/"));
    let shared = 0;
    for (const t of provincial) {
      const listed = topics.filter((p) => p.path.startsWith("/region/") && p.path.endsWith(t.path.replace("/topic", ""))).flatMap(watersOf);
      const once = new Set(listed).size;
      shared += listed.length - once;
      expect(text(t.html), t.path).toContain(`${once} waters have a rule on this, listed by region.`);
    }
    expect(shared, "the fixture has a water on two regions' lists").toBeGreaterThan(0);
  });

  it("(T1705) a list page's title says the app's name whole, or not at all", () => {
    for (const p of built.build.pages.filter((x) => ["region", "letter", "topic"].includes(x.kind))) {
      expect(p.title.length, p.title).toBeLessThanOrEqual(60);
      expect(p.title, p.path).not.toContain("…");
      expect(p.title.includes("—"), p.title).toBe(p.title.endsWith(` — ${site.name}`));
    }
    expect(branded("Salmon fishing regulations in B.C.", site)).toBe("Salmon fishing regulations in B.C. — Can I Fish This?");
    expect(branded("Salmon fishing regulations in Region 7A, B.C.", site)).toBe("Salmon fishing regulations in Region 7A, B.C.");
  });
});

describe("T195 hubs and dated pages", () => {
  it("a big region's hub lists letters, not every water; the A-Z pages hold them all, each water is listed on a hub (small region) or a letter page", async () => {
    const split = await buildAll({ loader: openRegsFixture(), on: TODAY, hubSplitAt: 5, bare: true });
    const hubs = split.build.pages.filter((p) => p.kind === "region"), letters = split.build.pages.filter((p) => p.kind === "letter");
    expect(letters.length).toBeGreaterThan(hubs.length);
    for (const h of hubs.filter((p) => (p.html.match(/waters-/g) ?? []).length > 0)) expect(h.html).not.toMatch(/href="\/water\//);
    for (const m of split.build.models) {
      const path = `/water/${split.build.slugMap.waters[m.id]!.slug}`;
      expect([...letters, ...hubs].some((l) => l.html.includes(`href="${path}"`)), path).toBe(true);
    }
    // (T1920) a long topic list holds every water of its count, under letters its first links open: it stopped at 600 names
    const long = split.build.pages.filter((p) => p.kind === "topic" && p.html.includes("<h2>Waters by first letter</h2>"));
    expect(long.length).toBeGreaterThan(0);
    for (const p of long) {
      const items = [...p.html.matchAll(/<li><a href="\/water\//g)].length;
      expect(p.html, p.path).toContain(`<p>${items} waters in `);
      for (const [, id, n] of p.html.matchAll(/<li><a href="#(waters-[a-z0-9])">[^<]* \((\d+)\)<\/a>/g))
        expect([...p.html.split(`<h2 id="${id}">`)[1]!.split("</ul>")[0]!.matchAll(/<li>/g)].length, `${p.path}#${id}`).toBe(Number(n));
    }
    expect(split.problems).toEqual([]);
    for (const p of long) expect(p.html, p.path).not.toContain(`href="${p.path}/waters-`);   // (T1987) not so long that it needs more pages
    const listed = [...split.files.get("sitemap-1.xml")!.matchAll(/<loc>/g)].length - 1;
    expect(listed).toBe(split.build.pages.length);
  }, 120_000);

  it("(T1987) a very long topic list has a page per letter: together they hold every water of its count, and the list page none", async () => {
    const split = await buildAll({ loader: openRegsFixture(), on: TODAY, hubSplitAt: 5, listSplitAt: 5, bare: true });
    const pages = new Map(split.build.pages.map((p) => [p.path, p]));
    const long = split.build.pages.filter((p) => p.kind === "topic" && p.html.includes("<h2>Waters by first letter</h2>"));
    expect(long.length).toBeGreaterThan(0);
    for (const p of long) {
      expect(p.html, p.path).not.toMatch(/<li><a href="\/water\//);
      let sum = 0;
      for (const [, path, n] of p.html.matchAll(/<li><a href="(\/region\/[^"]*\/waters-[a-z0-9])">[^<]* \((\d+)\)<\/a>/g)) {
        const l = pages.get(path!)!;
        expect([l.kind, [...l.html.matchAll(/<li><a href="\/water\//g)].length], path).toEqual(["letter", Number(n)]);
        expect(l.html, path).toContain(`<a href="${p.path}">`);
        sum += Number(n);
      }
      expect(p.html, p.path).toContain(`<p>${sum} waters in `);
    }
    expect(split.problems).toEqual([]);
  }, 120_000);

  it("(T1987) the longest list one page may hold is within the page limit, with names as long as the real ones", () => {
    // as Region 7's: names of two or three words, an address that repeats the name, a third of them with where the water is
    let seed = 7;
    const pick = (xs: readonly string[]) => xs[(seed = (seed * 1103515245 + 12345) % 2147483648) % xs.length]!;
    const syl = ["ta", "ko", "min", "bar", "chil", "ne", "sha", "wick", "ruth", "el", "gor", "dun", "pe", "lla", "som", "ver", "qua", "tz", "ish", "ay"];
    const rows = Array.from({ length: LIST_SPLIT_AT }, () => {
      const w = pick(syl) + pick(syl) + pick(syl), n = `${w[0]!.toUpperCase()}${w.slice(1)} ${pick(["Lake", "Creek", "River"])}`;
      return `<li><a href="/water/${slugOf(n)}-r7">${n}</a>${seed % 3 ? "" : ` <span class="tag">Omineca · near ${pick(syl)}${pick(syl)}</span>`}</li>`;
    });
    expect(gz(rows.join(""))).toBeLessThan(BUDGET.htmlGzipBytes - 4096);   // the rest of the page is under 4 KB
  });

  it("(T1987) a region's topic list with no water has no page, and its address opens the region", async () => {
    const { noList, pages, regions } = built.build;
    expect(noList.length).toBeGreaterThan(0);
    const have = new Set(pages.map((p) => p.path)), worker = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(built.files.get("host-worker.js")!).toString("base64")}`);
    for (const p of noList) {
      const region = /^\/region\/\d/.exec(p)![0];
      expect([have.has(p), have.has(region)], p).toEqual([false, true]);
      expect(built.files.get("_redirects")!, p).toContain(`${p} ${region} 301\n`);
      expect(redirectFor(`https://canifishthis.ca${p}`, site, [], regions, noList), p).toEqual({ status: 301, to: `https://canifishthis.ca${region}` });
      expect((await worker.default.fetch(new Request(`https://www.canifishthis.ca${p}`))).headers.get("location"), p).toBe(`https://canifishthis.ca${region}`);
    }
  });

  it("every water is one click from its region hub and every hub is one click from the footer of any page", () => {
    const regionPages = built.build.pages.filter((p) => p.kind === "region");
    expect(regionPages.length).toBeGreaterThan(2);
    for (const m of built.build.models) {
      const path = `/water/${built.build.slugMap.waters[m.id]!.slug}`;
      expect(regionPages.some((r) => r.html.includes(`href="${path}"`)), path).toBe(true);
    }
    for (const r of regionPages) expect(built.build.pages.find((p) => p.kind === "about")!.html).toContain(`href="${r.path}"`);
  });

  it("(T1152) /regions, where the app's first-visit notice links, lists every region page and is in the sitemap", () => {
    const page = built.build.pages.find((p) => p.path === "/regions")!;
    expect(/<h1>([^<]*)<\/h1>/.exec(page.html)![1]).toBe("Waters by region");
    expect([...page.html.matchAll(/<li><a href="(\/region\/\d)">([^<]*)</g)].map((m) => [m[1], m[2]])).toEqual(built.build.regions.map((n) => [`/region/${n}`, regionPageName(n)]));
    expect(built.files.get("sitemap-1.xml")).toContain("/regions</loc>");
  });

  it("(T605, owner 2026-11-10) the list pages carry names and links, never an open / closed word; the weekend and opening/closing pages are gone", () => {
    const lists = built.build.pages.filter((p) => p.kind === "region" || p.kind === "letter" || p.kind === "topic");
    expect(lists.length).toBeGreaterThan(10);
    // a status word on a list: the old per-water tags, or the page's own "today" / "this weekend" / "as of"
    const DAY_WORDS = /\b(open today|closed today|today|tomorrow|yesterday|this weekend|parts differ|tidal water|check the page|outside BC)\b|Open or closed is as of/i;
    for (const p of lists) {
      expect(text(p.html), p.path).not.toMatch(DAY_WORDS);
      expect(p.html, p.path).not.toContain('class="tag"');
      expect(p.description, p.path).not.toMatch(DAY_WORDS);
    }
    // the removed page types are in no page, no link, no sitemap
    for (const p of built.build.pages) {
      expect(["weekend", "calendar"], p.path).not.toContain(p.kind);
      expect(p.path, p.path).not.toMatch(/\/(open-this-weekend|season-changes)$/);
      expect(p.html, p.path).not.toMatch(/open-this-weekend|season-changes/);
    }
    expect(built.files.get("sitemap-1.xml")!).not.toMatch(/open-this-weekend|season-changes/);
    // their addresses 301 to the region page: the static `_redirects`, and the host worker answers as redirectFor does
    const regions = built.build.regions;
    expect(regions.length).toBeGreaterThan(2);
    const rd = built.files.get("_redirects")!;
    for (const r of regions) for (const pg of ["open-this-weekend", "season-changes"]) expect(rd, `${r} ${pg}`).toContain(`/region/${r}/${pg} /region/${r} 301\n`);
    expect(redirectFor(`https://canifishthis.ca/region/${regions[0]}/season-changes`, site, [], regions)).toEqual({ status: 301, to: `https://canifishthis.ca/region/${regions[0]}` });
    expect(redirectFor(`https://canifishthis.ca/region/${regions[0]}`, site, [], regions)).toBeNull();
    // every region page links to the live app's map, which opens on the current day: no `date` in the link; (T1010) framed on
    // the region: the box around its waters' parts (`regionBox`, from the release), which `fit` reads back as that box
    for (const r of built.build.pages.filter((p) => p.kind === "region")) {
      const n = Number(r.path.split("/")[2]);
      const href = new RegExp(`<a class="app" href="([^"]+)">Open the map of ${regionLabel(n)}<`).exec(r.html)?.[1]?.replace(/&amp;/g, "&");
      const box = regionBox(built.build.models, n)!;
      expect(href, r.path).toBe(`${site.origin}/${fitQuery(box)}`);
      expect(href, r.path).not.toMatch(/date=/);
      const fit = parseStartLink(new URL(href!).search)!.fit!;
      expect([fit[0] <= box[0], fit[1] <= box[1], fit[2] >= box[2], fit[3] >= box[3]], r.path).toEqual([true, true, true, true]);
      // inside B.C. (the province's own box, roughly): never a box spilling across the continent
      expect([fit[0] > -140, fit[2] < -114, fit[1] > 48, fit[3] < 60.1], r.path).toEqual([true, true, true, true]);
      expect(text(r.html), r.path).toMatch(/built 2026-10-27/);
      // (T1152) the region by number and name in the title and the heading, and no release code for a reader to puzzle over
      expect(/<title>([^<]*)<\/title>/.exec(r.html)![1], r.path).toBe(branded(`${regionPageName(n)} fishing regulations, B.C.`, site));
      expect(/<h1>([^<]*)<\/h1>/.exec(r.html)![1], r.path).toBe(`${regionPageName(n)} fishing regulations`);
      expect(text(r.html), r.path).not.toContain(built.build.snapshot.release);
    }
    // (T1010, option B) the region page leads with the "Open the map" link, a picture of its waters under it (inline SVG, a text
    // alternative), and a search over the region's names file; the picture is a build-time drawing, never an image host
    for (const r of built.build.pages.filter((p) => p.kind === "region")) {
      const n = Number(r.path.split("/")[2]);
      const svg = /<svg class="dots"[^>]*>.*?<\/svg>/s.exec(r.html)?.[0];
      expect(svg, `${r.path}: the dot picture is missing`).toBeTruthy();
      expect(svg!, r.path).toMatch(/role="img" aria-labelledby="rm-t"><title id="rm-t">[^<]*Region \d+[^<]*<\/title>/);
      expect((svg!.match(/h0/g) ?? []).length, r.path).toBeGreaterThan(0);
      // (T1152, owner 2026-12-22: "try to funnel people to click the open map button") the words, the button, then the picture
      expect(r.html, r.path).toContain('<p><strong>For the best experience, use the map</strong></p><p>See which waters are open, tap any river or lake for its rules, and check river levels.</p></div><a class="app" ');
      expect(r.html.indexOf(`>Open the map of ${regionLabel(n)}<`), r.path).toBeLessThan(r.html.indexOf("<svg class=\"dots\""));
      expect(r.html.indexOf(`>Open the map of ${regionLabel(n)}<`), r.path).toBeLessThan(r.html.indexOf("<h2>"));
      // (T1633) the page's one picture is the foot's Google Play badge, our own file (held whole above); with it taken out, none
      const badge = '<img src="/badges/google-play.png" alt="Get it on Google Play" width="165" height="64">';
      expect(r.html.split(badge).length - 1, r.path).toBe(1);
      expect(r.html.replace(badge, ""), r.path).not.toMatch(/<img |https?:\/\/[^"' ]*(tile|mapbox|googleapis|openstreetmap)/i);
      const names = /data-names="([^"]+)"/.exec(r.html)?.[1];
      expect(names, `${r.path}: the search is missing`).toMatch(/^\/assets\/region-\d+\.[0-9a-f]{10}\.json$/);
      const list = JSON.parse(built.files.get(names!.slice(1))!) as [string, string][];
      const inR = built.build.models.filter((m) => m.regions.includes(n)).length;
      expect(inR, `${r.path}: no waters to count`).toBeGreaterThan(0);
      expect(list.length, r.path).toBe(inR);
      expect(list.every(([nm, p]) => nm && p.startsWith("/water/")), r.path).toBe(true);
      expect(built.files.get(/<script src="\/(assets\/region-find\.[0-9a-f]{10}\.js)" defer>/.exec(r.html)?.[1] ?? "none"), r.path).toContain("form[data-names]");
      // the crawlable lists stay: every water or its letters, and the topics
      expect(r.html, r.path).toMatch(/<a href="\/region\/\d+\/(waters-|steelhead|trout|closed|bait-ban|boat)|<a href="\/water\//);
    }
    // (T1010) its letter and topic pages open the map on the same region
    for (const p of built.build.pages.filter((x) => (x.kind === "letter" || x.kind === "topic") && /^\/region\/\d+\//.test(x.path))) {
      const n = Number(p.path.split("/")[2]);
      expect(/<a class="app" href="([^"]+)">/.exec(p.html)?.[1]?.replace(/&amp;/g, "&"), p.path).toBe(`${site.origin}/${fitQuery(regionBox(built.build.models, n)!)}`);
    }
  });

  it("(T1673) a count of one reads \"1 water\", on every page and in every description", () => {
    expect([0, 1, 2].map(watersOf)).toEqual(["0 waters", "1 water", "2 waters"]);
    for (const p of built.build.pages) expect(`${p.description} ${text(p.html)}`, p.path).not.toMatch(/(?<![\d,.])1 (?:B\.C\. freshwater )?waters\b/);
  });

  it("(T1010) the privacy page names every script the site ships", () => {
    const pv = text(built.build.pages.find((p) => p.path === "/privacy")!.html);
    // a script's published name (`/assets/<name>.<hash>.js`) and the words the policy must carry for it
    const NAMED: Record<string, RegExp> = { gauge: /river gauge page[^.]*own script/i, "gauge-chart": /river gauge page[^.]*script for its chart/i, join: /Join the test/i, "gauges-find": /river gauges page[^.]*gauge search/i, "region-find": /region page[^.]*water search/i };
    const shipped = new Set<string>();
    for (const p of built.build.pages) for (const m of p.html.matchAll(/<script src="\/assets\/([a-z-]+)\.[0-9a-f]+\.js"/g)) shipped.add(m[1]!);
    // (the fixture has no gauges: its pages ship the region search only) every script shipped is one the policy names
    expect([...shipped].filter((k) => !(k in NAMED)), "a script the site ships that the privacy page does not name: add it there and here").toEqual([]);
    expect(shipped.has("region-find")).toBe(true);
    for (const [k, re] of Object.entries(NAMED)) expect(pv, k).toMatch(re);
    expect(pv).not.toMatch(/the only script is/i);
  });

  it("(T622 G2) a water's description and share picture carry no day-relative word: the build day's answer is not published", async () => {
    const DAY_WORDS = /\b(open|closed)\b.*\btoday\b|\btoday\b|\bnow\b|\bthis weekend\b/i;
    for (const p of waters()) {
      expect(p.description, p.path).not.toMatch(DAY_WORDS);
      expect(p.description, p.path).not.toMatch(/\b(Open|Closed) to fishing/);
      expect(/<meta property="og:description" content="([^"]*)">/.exec(p.html)![1], p.path).toBe(p.description);
    }
    // the share picture's text is built from the same model, built on any day
    for (const [name, svg] of [...built.build.files].filter(([n]) => /^share\/.+\.svg$/.test(n) && n !== "share/gauge.svg")) {
      expect(text(svg), name).not.toMatch(DAY_WORDS);
      expect(text(svg), name).toContain(SHARE_LINE);
    }
    // and a build on a closed day and on an open day publish the same description
    const later = await buildAll({ loader: openRegsFixture(), on: buildDayOf(new Date(2026, 6, 15, 12)), bare: true });
    const was = new Map(waters().map((p) => [p.path, p.description]));
    expect(later.build.pages.filter((p) => p.kind === "water" && was.get(p.path) !== p.description).map((p) => [was.get(p.path), p.description])).toEqual([]);
    // (T622 G23) the region in it is the water's own code, as the app names it ("Region 7A"); (T672 W4, owner
    // 2026-11-12) a water in several regions names every hub number instead ("Regions 5, 6, 7": the West Road)
    // (T1414) every water with a focus, not only a lettered one: on the 0.12.0 candidate T1399 puts the West Road in
    // Regions 5 and 7A from its mouth (owner 2026-12-04, answer A), so its focus turns "5" (the first of its first
    // part's regions) and no lettered-focus water of the fixture is in several regions; the West Road stays the T672 W4
    // case ("Regions 5, 6, 7": its 7A is hub 7) either way, so it is found by its id, and a lettered water by its focus
    let several = 0, lettered = 0;
    for (const m of built.build.models.filter((x) => x.focus)) {
      const p = waters().find((w) => w.path === `/water/${built.build.slugMap.waters[m.id]!.slug}`)!;
      const hubs = [...new Set(m.regions)].sort((a, b) => a - b);
      if (hubs.length > 1) several += 1;
      if (/[ab]$/.test(m.focus!)) lettered += 1;
      expect(p.description, m.id).toContain(hubs.length > 1 ? `B.C. (Regions ${hubs.join(", ")}):` : `B.C. (Region ${m.focus!.toUpperCase()}):`);
    }
    expect(built.build.models.find((x) => x.id === "gnis:26104")?.regions.slice().sort((a, b) => a - b), "the West Road: a lettered-region water in several regions (the case T672 W4 decided)").toEqual([5, 6, 7]);
    expect([several > 0, lettered > 0], "the fixture holds a water in several regions and a lettered-region water").toEqual([true, true]);
  }, 120_000);

  it("the changes page appears only against a previous release, and lists changed (rules), new and removed waters", async () => {
    expect(built.build.pages.some((p) => p.kind === "changes")).toBe(false);
    const ids = Object.keys(built.build.snapshot.waters);
    const prev = {
      ...built.build.snapshot, release: "r-000000000000", asOf: "2026-01-01",
      waters: { ...built.build.snapshot.waters, [ids[0]!]: { ...built.build.snapshot.waters[ids[0]!]!, hash: "old", rules: "old" },
                [ids[2]!]: { ...built.build.snapshot.waters[ids[2]!]!, hash: "old" },
                "gnis:1": { slug: "gone", name: "Gone Creek", hash: "x", rules: "x" } },
    };
    delete (prev.waters as Record<string, unknown>)[ids[1]!];
    const next = await buildAll({ loader: openRegsFixture(), on: TODAY, previous: prev, bare: true });
    const page = next.build.pages.find((p) => p.kind === "changes")!;
    const t = text(page.html);
    expect(t).toMatch(/Rules changed \(1\)/); expect(t).toMatch(/New waters \(1\)/); expect(t).toMatch(/no longer listed \(1\)/);
    expect(t).toContain("Gone Creek"); expect(t).toContain("r-000000000000");
    // (T490) ids[2]'s words moved, its rules did not: not a rule change, one wording line (a wording release listed 19k waters)
    expect(t).toContain("Wording updated on 1 water: the rules there are the same.");
    expect(page.html).not.toContain(`/water/${built.build.snapshot.waters[ids[2]!]!.slug}"`);
    expect(next.files.get("sitemap-1.xml")).toContain("/changes");
    // a wording-only release: the page says so once and lists no water
    const words = { ...built.build.snapshot, release: "r-000000000000", waters: Object.fromEntries(Object.entries(built.build.snapshot.waters).map(([k, w]) => [k, { ...w, hash: "old" }])) };
    const wt = text((await buildAll({ loader: openRegsFixture(), on: TODAY, previous: words, bare: true })).build.pages.find((p) => p.kind === "changes")!.html);
    expect(wt).toMatch(/Rules changed \(0\)/); expect(wt).toContain(`Wording updated on ${ids.length} waters: the rules there are the same.`);
    // a snapshot from before the rules hash is refused, naming the upgrade, never read as "every water changed"
    const before = { ...built.build.snapshot, release: "r-000000000000", waters: Object.fromEntries(Object.entries(built.build.snapshot.waters).map(([k, w]) => [k, { slug: w.slug, name: w.name, hash: w.hash }])) };
    await expect(buildAll({ loader: openRegsFixture(), on: TODAY, previous: before as never, bare: true })).rejects.toThrow(/no rules hash .*--snapshot-only --keep-pages/);
    // another release with the same rules (a re-cut): nothing to say, so no page and no sitemap entry
    const same = await buildAll({ loader: openRegsFixture(), on: TODAY, previous: { ...built.build.snapshot, release: "r-000000000000" }, bare: true });
    expect(same.build.pages.some((p) => p.kind === "changes")).toBe(false);
    expect(same.files.get("sitemap-1.xml")).not.toContain("/changes");
  }, 180_000);

  it("(T2159) a rule for all of B.C. is said once, before and now, and lists no water; an older snapshot is refused", async () => {
    const snap = built.build.snapshot, ids = Object.keys(snap.waters);
    const { everywhere: _none, ...older } = snap;
    expect(staleSnapshot(older as never)).toMatch(/no rules for all of B\.C\. .*--snapshot-only --keep-pages/); expect(staleSnapshot(snap)).toBeNull();
    const [name, rule] = Object.entries(snap.everywhere)[0]!;
    const prev = { ...snap, release: "r-000000000000", waters: Object.fromEntries(Object.entries(snap.waters).map(([k, w]) => [k, { ...w, hash: "old" }])),
      everywhere: { ...snap.everywhere, [name]: { ...rule, rules: "old", says: "No fishing <here>." } } };
    const html = (await buildAll({ loader: openRegsFixture(), on: TODAY, previous: prev, bare: true })).build.pages.find((p) => p.kind === "changes")!.html;
    expect(html).toContain(`<h2>Rules for all of B.C. changed (1)</h2><ul><li><p>Now: `);
    expect(html).toContain("<p>Before: No fishing &lt;here&gt;.</p>"); expect(text(html)).toMatch(/Rules changed \(0\)/);
    expect(html).toContain('content="1 rule for all of B.C. changed. 0 waters with changed rules, ');
    // the wording line does not call those rules "the same"
    expect(text(html)).toContain(`Wording updated on ${ids.length} waters: apart from the rules for all of B.C., the rules there are the same.`);
  }, 120_000);
});

describe("T196 performance budget", () => {
  it("the fixture site is inside the budget, and the numbers are recorded", () => {
    expect(built.problems).toEqual([]);
    const rec = JSON.parse(built.files.get("budget.json")!) as { measured: { p95GzipBytes: number; cssGzipBytes: number }; budget: typeof BUDGET };
    expect(rec.measured.cssGzipBytes).toBeLessThanOrEqual(BUDGET.cssGzipBytes);
    expect(rec.measured.p95GzipBytes).toBeLessThanOrEqual(BUDGET.p95HtmlGzipBytes);
    const lh = JSON.parse(built.files.get("lighthouserc.json")!) as { ci: { collect: { url: string[]; settings: { formFactor: string } }; assert: { assertions: Record<string, unknown> } } };
    expect(lh.ci.collect.settings.formFactor).toBe("mobile");
    expect(lh.ci.collect.url.every((u) => built.files.has(u))).toBe(true);
    // fixed by the T196 performance budget (LCP 1.8 s), not by the release
    expect(lh.ci.assert.assertions["largest-contentful-paint"]).toEqual(["error", { maxNumericValue: 1800 }]);
  });

  it("(T269) the water pages are measured as built (the prerendered pane, its critical CSS inlined, the app's script deferred)", () => {
    const water = waters().map((p) => p.size);
    const m = measure(water, [built.files.get(cssPath())!]);
    expect(waters().filter((p) => p.html.includes("water-save-spot"))).toEqual([]);
    expect(m.p95GzipBytes).toBeLessThanOrEqual(BUDGET.p95HtmlGzipBytes);
    expect(m.criticalCssBytes).toBeLessThanOrEqual(BUDGET.criticalCssBytes);
    const paneCss = [...built.files.keys()].find((k) => /^assets\/pane\.[0-9a-f]+\.css$/.test(k))!;
    expect(waters().every((p) => p.html.includes(`href="/${paneCss}"`))).toBe(true);
    expect(measure(water, [built.files.get(paneCss)!]).cssGzipBytes).toBeLessThanOrEqual(BUDGET.cssGzipBytes);
  });

  it("MUTATION: an oversized page, a fat stylesheet and a blocking script each fail the gate", () => {
    const sizes = built.build.pages.map((p) => p.size);
    const noise = Array.from({ length: 30000 }, (_, i) => `w${i}x${(i * 7919) % 10007}`).join(" ");
    const css = built.files.get(cssPath())!;
    const fat = [...sizes.slice(1), pageSize(sizes[0]!.path, built.build.pages[0]!.html + noise)];
    // fixed by the T196 budget (30 KiB page limit = 30720 B); `fat` is built to exceed it, whatever the release
    expect(checkBudget(measure(fat, [css]), fat).join("|")).toMatch(/over 30720/);
    expect(checkBudget(measure(sizes, [css, noise + noise]), sizes).join("|")).toMatch(/stylesheet/);
    const js = [...sizes.slice(1), pageSize(sizes[0]!.path, built.build.pages[0]!.html.replace("</head>", '<script src="/app.js"></script></head>'))];
    expect(checkBudget(measure(js, [css]), js).join("|")).toMatch(/blocking JavaScript/);
    const crit = [...sizes.slice(1), pageSize(sizes[0]!.path, built.build.pages[0]!.html.replace("<style>", `<style>${noise.slice(0, 3000)}`))];
    expect(checkBudget(measure(crit, [css]), crit).join("|")).toMatch(/critical CSS/);
    expect(blockingScripts('<script src="/a.js" defer></script><script type="module" src="/m.js"></script>')).toEqual([]);
  });
});

describe("T198 hosting config (code half)", () => {
  it("HSTS and the cache split are in _headers; the 404 page is a real page", () => {
    const h = built.files.get("_headers")!;
    expect(h).toContain(`Strict-Transport-Security: ${HSTS}`);
    // fixed by T198's hosting contract: one year (31536000 s), immutable, for the hashed assets
    expect(h).toMatch(/\/assets\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
    // (T910) and the web export's hashed script + stylesheets
    expect(h).toMatch(/\/_expo\/static\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
    // (T1252) and GL's worker, whose folder carries GL's version
    expect(h).toMatch(/\n\/maplibre-gl-\*\n {2}Cache-Control: public, max-age=31536000, immutable\n/);
    expect(h).toBe(headersFile());
    expect(built.files.get("404.html")).toContain('content="noindex"');
    expect(built.files.get("404.html")).toContain('href="/region/');
  });

  it("canifishthis.com, www and http go to the canonical https host with the path kept; slashes and removed slugs 301 too", () => {
    const rm = [{ slug: "old-creek", region: 4 }];
    const to = (u: string) => redirectFor(u, site, rm);
    expect(to("https://canifishthis.com/water/vedder-river")).toEqual({ status: 301, to: "https://canifishthis.ca/water/vedder-river" });
    expect(to("https://www.canifishthis.com/region/2?x=1")).toEqual({ status: 301, to: "https://canifishthis.ca/region/2?x=1" });
    expect(to("https://www.canifishthis.ca/about")?.to).toBe("https://canifishthis.ca/about");
    expect(to("http://canifishthis.ca/")?.to).toBe("https://canifishthis.ca/");
    expect(to("https://canifishthis.ca/water/vedder-river/")?.to).toBe("https://canifishthis.ca/water/vedder-river");
    expect(to("https://canifishthis.ca/water/old-creek")).toEqual({ status: 301, to: "https://canifishthis.ca/region/4" });
    expect(to("https://canifishthis.ca/water/vedder-river")).toBeNull();
    expect(to("https://canifishthis.ca/")).toBeNull();
    const rules = JSON.parse(built.files.get("redirects.json")!) as { redirects: { from_host: string }[] };
    expect(rules.redirects.map((r) => r.from_host)).toEqual(["canifishthis.com", "www.canifishthis.com", "www.canifishthis.ca"]);
    expect(redirectsFile([{ slug: "a", region: 1 }])).toBe("/water/a /region/1 301\n");
    expect(redirectsFile([], [], [{ slug: "b", to: "/water/c" }])).toBe("/water/b /water/c 301\n");
  });

  it("the generated host worker (canifishthis.com, www) answers every URL exactly as redirectFor does: one 301, HSTS", async () => {
    const rm = [{ slug: "old-creek", region: 4 }];
    const mod = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(hostWorker(site, rm)).toString("base64")}`);
    for (const u of ["https://canifishthis.com/", "https://canifishthis.com/water/vedder-river", "http://www.canifishthis.com/region/2/?x=1",
                     "https://www.canifishthis.ca/about", "https://canifishthis.com/water/old-creek/", "https://www.canifishthis.com/waterbody/930-055749/"]) {
      const r: Response = await mod.default.fetch(new Request(u));
      expect([r.status, r.headers.get("location")], u).toEqual([301, redirectFor(u, site, rm)!.to]);
      expect(r.headers.get("strict-transport-security")).toBe(HSTS);
    }
    const moved = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(hostWorker(site, rm, [], [{ slug: "b", to: "/water/c" }])).toString("base64")}`);
    expect(((await moved.default.fetch(new Request("https://canifishthis.com/water/b"))) as Response).headers.get("location")).toBe(`${site.origin}/water/c`);
    expect(built.files.get("host-worker.js")).toContain(`const ORIGIN = "${site.origin}"`);
  });

  it("verification tokens render only when the owner has set them", () => {
    expect(built.build.pages[0]!.html).not.toMatch(/site-verification|msvalidate/);
  });
});

describe("the static output", () => {
  it("is written to a gitignored dist folder, and refuses any other", () => {
    writeSite(OUT, built.files, built.binary);
    expect(existsSync(join(OUT, "water/vedder-river/index.html"))).toBe(true);
    // (T406) the card a water's head names is on disk, a 1200 x 630 PNG; its SVG source is not shipped
    const card = /<meta property="og:image" content="https:\/\/[^/]+(\/share\/vedder-river\.png)">/.exec(readFileSync(join(OUT, "water/vedder-river/index.html"), "utf8"))?.[1];
    expect([card, pngSize(readFileSync(join(OUT, card ?? "-"))), existsSync(join(OUT, "share/vedder-river.svg"))])
      .toEqual(["/share/vedder-river.png", { width: SHARE_W, height: SHARE_H }, false]);
    expect(readFileSync(join(OUT, "robots.txt"), "utf8")).toContain("Sitemap:");
    expect(existsSync(join(OUT, cssPath()))).toBe(true);
    expect(() => writeSite(join(APP, "seo-out"), built.files)).toThrow(/inside a dist folder/);
    expect(readFileSync(join(APP, "../.gitignore"), "utf8")).toMatch(/^app\/\*\*\/dist\/$/m);
  });
});

describe("(T1011) a renamed water is found by its former name", () => {
  it("formerName reads the release's \"(formerly)\" alias, as sourced, and nothing else", () => {
    expect(["Chilko Lake (formerly)", "Puntzi Lake(formerly)", "Eagle Lake ( Formerly )", "CHILKO LAKE", "Alces", "Formerly Lake"].map(formerName))
      .toEqual(["Chilko Lake", "Puntzi Lake", "Eagle Lake", null, null, null]);
  });
  it("its title, description and JSON-LD name the former name; the JSON-LD gate holds it to the page", () => {
    const m = built.build.models[0]!;
    const ld = waterLd(m, "/water/x", `${m.name} (formerly Old Lake) fishing regulations`, site, ["Old Lake"]);
    const html = `<title>${m.name} (formerly Old Lake) fishing regulations</title><script type="application/ld+json">${ld}</script>`;
    expect(JSON.parse(ld)["@graph"][1].alternateName).toBe("Old Lake");
    expect(checkJsonLd(html, site.origin, ["WebPage", "Place"]).filter((x) => /Old Lake/.test(x))).toEqual([]);
    // MUTATION: a page that does not say the former name is refused for its JSON-LD's
    expect(checkJsonLd(html.replace("(formerly Old Lake) ", ""), site.origin, ["WebPage", "Place"])).toContain('"Old Lake" is in the JSON-LD and not on the page');
  });
});

describe("(T1633) the foot's store badges", () => {
  it("once the App Store page is public too: its badge first (Apple's rule), then Google Play's, and both stores' trademark lines", async () => {
    const core = await import("@app/core");
    const sa = vi.spyOn(core, "appStoreLink").mockReturnValue(core.APP_STORE_URL);
    expect(footStores()).toBe(`<div class="stores"><a class="play" id="foot-app-store" href="https://apps.apple.com/app/id6835000455">` +
      `<img src="/badges/app-store.png" alt="Download on the App Store" width="149" height="64"></a>` +
      `<a class="play" id="foot-play" href="${PLAY_STORE_URL}"><img src="/badges/google-play.png" alt="Get it on Google Play" width="165" height="64"></a></div>` +
      `<p class="tm" data-nosnippet>Apple and the Apple logo are trademarks of Apple Inc., registered in the U.S. and other countries. App Store is a service mark of Apple Inc., registered in the U.S. and other countries.</p>` +
      `<p class="tm" data-nosnippet>Google Play and the Google Play logo are trademarks of Google LLC.</p>`);
    sa.mockRestore();
  });
  it("no store public: no badges and no lines", async () => {
    const core = await import("@app/core");
    const sp = vi.spyOn(core, "playStoreLink").mockReturnValue(null);
    expect(footStores()).toBe("");
    sp.mockRestore();
  });
});
