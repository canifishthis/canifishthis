// @vitest-environment jsdom
/**
 * (T1572) THE `/spot/` PAGE: a shared spot drawn from the link's fragment, read-only. The fragment is untrusted: its words are put on
 * the page as text, a bad link shows one plain error, nothing is requested, and the built page says noindex and keeps out of the sitemap.
 */
import { deflateSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { SPOT_LINK_WORDS, mintSpotLink } from "@app/core";
import { mapAddress, mountSpotPage, renderSpot } from "./spotPage";
import { spotPageHtml } from "./spotPageBuild";

const ORIGIN = "https://canifishthis.ca";
const VISITS = [{ at: Date.UTC(2026, 10, 3, 20), rating: 4, clarity: 3, notes: "Low clear water, 3 fish" }, { at: Date.UTC(2026, 11, 10, 20), rating: null, clarity: null, notes: "" }];
const BASE = { lat: 49.3812, lon: -121.9445, name: "Bar, below the bridge", note: "Park at the gate.\nWalk 5 min.", date: "2026-12-14", visits: [] };
const LINK = mintSpotLink(ORIGIN, BASE);
/** a hostile sender's link: the page's reading of any v1 fragment */
const raw = (o: unknown) => `#v1.${Buffer.from(deflateSync(strToU8(JSON.stringify(o)))).toString("base64url")}`;
const hash = (l: string) => l.slice(l.indexOf("#"));
const draw = (h: string) => {
  document.body.innerHTML = `<div id="spot"></div>`;
  const root = document.getElementById("spot")!;
  renderSpot(document, root, h, ORIGIN);
  return root;
};

describe("the spot, drawn", () => {
  it("the name, place, note and day, and the way to the map and the app", () => {
    const root = draw(hash(LINK));
    expect(root.querySelector("#spot-name")!.textContent).toBe("Bar, below the bridge");
    expect(root.querySelector("#spot-place")!.textContent).toBe("49.38120, -121.94450");
    expect(root.querySelector("#spot-note")!.textContent).toBe("Park at the gate.\nWalk 5 min.");
    expect(root.querySelector("#spot-day")!.textContent).toBe("14 Dec 2026");
    expect(root.querySelector<HTMLAnchorElement>("#spot-map")!.getAttribute("href")).toBe("https://canifishthis.ca/?fit=-121.955,49.371,-121.934,49.392");
    expect(root.querySelector("#spot-get-app")).not.toBeNull();
    expect(root.querySelector("#spot-visits")).toBeNull();
    expect(root.textContent).not.toContain("null");
    expect(document.title).toBe("Bar, below the bridge · A shared spot");
  });
  it("shows the visits read-only when the link has them: newest first, the day, the stars, the clarity and the note; nothing to press", () => {
    const root = draw(hash(mintSpotLink(ORIGIN, { ...BASE, waterName: "Vedder River", visits: VISITS })));
    expect([...root.querySelectorAll("#spot-visits li")].map((l) => l.textContent)).toEqual(["10 Dec 2026", "3 Nov 2026 · 4★ · water 3 of 5 (Stained) · Low clear water, 3 fish"]);
    expect(root.querySelector("#spot-water")!.textContent).toBe("Vedder River");
    expect(root.querySelector("#spot-visits")!.closest(".card")!.querySelector("h2")!.textContent).toBe("Visits (2)");
    expect(root.querySelectorAll("button, input, form")).toHaveLength(0);
  });
  it("(T2118) says where to park, before the reader has the app", () => {
    expect(draw(hash(mintSpotLink(ORIGIN, { ...BASE, parking: { lat: 49.39, lon: -121.95 } }))).querySelector("#spot-parking")!.textContent).toBe("49.39000, -121.95000");
    expect(draw(hash(mintSpotLink(ORIGIN, BASE))).querySelector("#spot-parking")).toBeNull();
  });
  it("a spot with no name, note or day says what it has", () => {
    const root = draw(raw({ la: 49.5, lo: -123.25, n: "", a: "" }));
    expect(root.querySelector("#spot-name")!.textContent).toBe(SPOT_LINK_WORDS.noName);
    expect(root.querySelector("#spot-note")).toBeNull();
    expect(root.querySelector("#spot-day")).toBeNull();
  });
  it("the text is text: markup in a name or note makes no element", () => {
    const evil = raw({ la: 49, lo: -123, n: '<img src=x onerror="window.__hit=1">', a: "<script>window.__hit=2</script><b>x</b>", v: [[1_700_000_000, 3, 0, "<b>v</b>"]] });
    const root = draw(evil);
    // (T1633) the one picture is the Play badge, the page's own
    expect([...root.querySelectorAll("img")].map((i) => i.outerHTML)).toEqual(['<img src="/badges/google-play.png" alt="Get it on Google Play" width="165" height="64">']);
    expect(root.querySelector("script")).toBeNull();
    expect(root.querySelector("b")).toBeNull();
    expect(root.querySelector("#spot-name")!.textContent).toBe('<img src=x onerror="window.__hit=1">');
    expect(root.querySelector("#spot-note")!.textContent).toBe("<script>window.__hit=2</script><b>x</b>");
    expect(root.querySelector("#spot-visits b")).toBeNull();
    expect((window as unknown as { __hit?: number }).__hit).toBeUndefined();
  });
  it("the page's own links are the site's and the stores', never the link's text", () => {
    const root = draw(raw({ la: 49, lo: -123, n: "javascript:alert(1)", a: "https://evil.example" }));
    const hrefs = [...root.querySelectorAll("a")].map((a) => a.getAttribute("href")!);
    expect(hrefs.every((h) => /^(https:\/\/(canifishthis\.ca|play\.google\.com|apps\.apple\.com|testflight\.apple\.com)\/|mailto:)/.test(h))).toBe(true);
  });
});

describe("a link that is not a spot", () => {
  for (const bad of ["", "#", "#91,0,,,", "#49,-123,a,b,2026-01-01", "#v2.abc", "#v1.@@", raw({ la: 91, lo: 0, n: "", a: "" }), raw({ la: 1, lo: 1, n: "n".repeat(81), a: "" })]) {
    it(`shows the one plain error: ${JSON.stringify(bad).slice(0, 40)}`, () => {
      const root = draw(bad);
      expect(root.querySelector("#spot-bad")!.textContent).toBe(SPOT_LINK_WORDS.bad);
      expect(root.querySelector("#spot-name")).toBeNull();
      expect(root.querySelector("#spot-place")).toBeNull();
    });
  }
  it("an address change redraws the page (a second link opened in the same tab)", () => {
    document.body.innerHTML = `<div id="spot"></div>`;
    const listeners: (() => void)[] = [];
    const loc = { hash: hash(LINK), origin: ORIGIN };
    mountSpotPage(document, { location: loc, addEventListener: (_t, f) => { listeners.push(f); } });
    expect(document.getElementById("spot-name")!.textContent).toBe("Bar, below the bridge");
    loc.hash = "#nope";
    listeners.forEach((f) => f());
    expect(document.getElementById("spot-bad")).not.toBeNull();
  });
  it("makes no request of any kind", () => {
    const calls: string[] = [];
    const w = window as unknown as Record<string, unknown>;
    const [f0, x0, b0] = [w.fetch, w.XMLHttpRequest, navigator.sendBeacon];
    w.fetch = () => { calls.push("fetch"); return Promise.reject(new Error("no")); };
    w.XMLHttpRequest = function () { calls.push("xhr"); };
    navigator.sendBeacon = () => { calls.push("beacon"); return false; };
    try { draw(hash(LINK)); draw("#nope"); } finally { w.fetch = f0; w.XMLHttpRequest = x0; navigator.sendBeacon = b0; }
    expect(calls).toEqual([]);
  });
});

describe("the map address", () => {
  it("frames the place with a box of about two km, clamped to the globe", () => {
    expect(mapAddress(ORIGIN, { lat: 49.3812, lon: -121.9445 })).toBe("https://canifishthis.ca/?fit=-121.955,49.371,-121.934,49.392");
    expect(mapAddress(ORIGIN, { lat: 90, lon: 180 })).toBe("https://canifishthis.ca/?fit=179.99,89.99,180,90");
  });
});

describe("the built page", () => {
  const html = spotPageHtml({ name: "Can I Fish This?", origin: ORIGIN, verification: {} } as never, "/assets/site.css", "/assets/spot.abc.js");
  it("says noindex, and holds the words for a reader whose script did not run", () => {
    expect(html).toContain('<meta name="robots" content="noindex,nofollow">');
    expect(html).toContain(`<noscript><p>${SPOT_LINK_WORDS.noScript}</p></noscript>`);
    expect(html).toContain('<script src="/assets/spot.abc.js" defer></script>');
    expect(html).toContain('<div id="spot">');
  });
  it("names no outside host", () => {
    expect([...html.matchAll(/https?:\/\/[^"'\s<>]+/g)].map((m) => new URL(m[0]).host).filter((h) => h !== "canifishthis.ca" && h !== "www.w3.org")).toEqual([]);
  });
});
