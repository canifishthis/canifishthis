/**
 * (T1572) THE `/spot/` PAGE, as the site build writes it: one static file, one script (core's reading of the link bundled in), noindex and
 * out of the sitemap; the script makes no request and writes no HTML from the link; the app's links and headers name the page.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { openRegsFixture } from "@app/data/release/node";
import { buildAll, type Built } from "./build";
import { TODAY } from "./fixture";
import { headersFile } from "./hosting";
import { spotPageScript } from "./spotPageBuild";

let built: Built, js: string;
beforeAll(async () => {
  built = await buildAll({ loader: openRegsFixture(), on: TODAY, gauges: null, bare: true });
  js = await spotPageScript();
}, 300_000);

describe("the site build's /spot/ page", () => {
  it("writes spot/index.html with its hashed script, noindex, and no sitemap line", () => {
    const page = built.files.get("spot/index.html")!;
    const src = /<script src="(\/assets\/spot\.[0-9a-f]{10}\.js)" defer><\/script>/.exec(page)?.[1];
    expect(src).toBeTruthy();
    expect(built.files.get(src!.slice(1))).toBe(js);
    expect(page).toContain('<meta name="robots" content="noindex,nofollow">');
    expect(built.files.get("sitemap-1.xml")!).not.toContain("/spot");
    expect(built.files.get("robots.txt")!).not.toContain("/spot");
  });
  it("its headers are the pages' (revalidated) plus no-transform: Cloudflare then injects no analytics beacon over a page that holds a place", () => {
    expect(headersFile()).toMatch(/\/spot\n {2}Cache-Control: public, no-transform, max-age=300, must-revalidate/);
    expect(headersFile()).toMatch(/\/spot\/\n {2}Cache-Control: public, no-transform, max-age=300, must-revalidate/);
  });
});

describe("the page's script", () => {
  it("is small, reads no environment and asks for nothing: no fetch, no request object, no beacon", () => {
    expect(js.length).toBeLessThan(60_000);
    expect(js).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts/);
  });
  it("never writes the link's words as HTML", () => {
    expect(js).not.toMatch(/\.innerHTML|insertAdjacentHTML|document\.write|outerHTML|\beval\(|new Function/);
  });
});
