// @vitest-environment jsdom
/** (T1739) THE CHECKING SIGN of a still water page: when it shows, what it says, and that it always ends. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STILL_PAGE_WORDS } from "@app/core";
import { afterPaint, HANDOFF } from "./prerender";
import { ASK_APP, FISH_FILE, GIVE_UP_MS, NO_APP, signCss, SIGN_SCRIPT } from "./stillSign";

/** the page's listeners, taken off after each test (a page has one hand-over; this window has many) */
let heard: [string, EventListener][] = [];
const say = (type: string) => window.dispatchEvent(new Event(type));
const sign = () => { const e = document.getElementById("still-sign"); return e && [e.textContent, e.hasAttribute("data-off"), e.getAttribute("role")]; };
const CHECKING = ["Checking for updates", false, "status"], COULD_NOT = ["Could not check for updates", true, "status"];
function open(online = true, inner = "<p>Open</p>") {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  document.body.innerHTML = `<div id="prerender">${inner}</div><div id="root"></div>`;
  new Function(SIGN_SCRIPT)();
}
beforeEach(() => {
  vi.useFakeTimers();
  const add = window.addEventListener.bind(window);
  vi.stubGlobal("addEventListener", (t: string, f: EventListener) => { heard.push([t, f]); add(t, f); });
});
afterEach(() => { for (const [t, f] of heard) window.removeEventListener(t, f); heard = []; vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("the sign", () => {
  it("says the page is checking, over the page and never in its way, until the app takes the page's place", () => {
    open();
    expect(sign()).toEqual(CHECKING);
    expect(document.getElementById("still-sign")!.parentElement!.id).toBe("prerender");
    expect(signCss({ card: "a", ink: "b", live: "c", line: "d", lift: "e" })).toContain("pointer-events:none;animation:sign-in 0s 300ms both");
    document.getElementById("prerender")!.remove();
    vi.advanceTimersByTime(GIVE_UP_MS * 2);
    expect(sign()).toBe(null);
  });
  it("never turns for ever: after a minute it says it could not check, and stays so while the page does not work", () => {
    open();
    vi.advanceTimersByTime(GIVE_UP_MS - 1);
    expect(sign()).toEqual(CHECKING);
    vi.advanceTimersByTime(1);
    expect(sign()).toEqual(COULD_NOT);
    vi.advanceTimersByTime(GIVE_UP_MS * 5);
    expect(sign()).toEqual(COULD_NOT);
  });
  it("with no connection it says it could not; back online it checks again", () => {
    open(false);
    expect(sign()).toEqual(COULD_NOT);
    vi.advanceTimersByTime(GIVE_UP_MS);
    say("online");
    expect(sign()).toEqual(CHECKING);
    say("offline");
    expect(sign()).toEqual(COULD_NOT);
  });
  it("a page waiting for a day it was not made for says there, too, that it could not check", () => {
    open(true, '<p class="old-day">Checking today’s rules</p>');
    const line = () => document.querySelector(".old-day")!.textContent;
    say("offline");
    const off = line();
    say("online");
    expect([off, line()]).toEqual(["Could not check for updates", "Checking today’s rules"]);
  });
  it("the app's script did not come: it says so, and once back online the script is asked for again", () => {
    open();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    new Function(/^<script type="module">([\s\S]*)<\/script>$/.exec(afterPaint("/app.js"))![1]!)();
    const asked = () => document.querySelectorAll('script[src="/app.js"]').length;
    const first = asked();
    document.querySelector('script[src="/app.js"]')!.dispatchEvent(new Event("error"));
    expect([first, asked(), sign()]).toEqual([1, 0, COULD_NOT]);
    say("online");
    expect([asked(), sign()]).toEqual([1, CHECKING]);
    // a second "online" with the script already there asks for no second copy
    say("online"); say(ASK_APP);
    expect(asked()).toBe(1);
    expect(NO_APP).not.toBe(ASK_APP);
  });
  it("(T1928) a lost script is asked for again after 5, 15 and 45 seconds, then every minute, and at once on a press", () => {
    open();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    new Function(/^<script type="module">([\s\S]*)<\/script>$/.exec(afterPaint("/app2.js"))![1]!)();
    const tags = () => [...document.querySelectorAll('script[src="/app2.js"]')];
    const lose = () => tags()[0]!.dispatchEvent(new Event("error"));
    for (const s of [5, 15, 45, 60, 60]) {
      lose();
      expect([tags().length, sign()]).toEqual([0, COULD_NOT]);
      vi.advanceTimersByTime(s * 1000 - 1);
      expect(tags().length).toBe(0);
      vi.advanceTimersByTime(1);
      expect([tags().length, sign()]).toEqual([1, CHECKING]);
    }
    const press = () => document.querySelector<HTMLElement>("#prerender p")!.click();
    press();                                   // the script is on its way: a press asks for no second one
    expect(tags().length).toBe(1);
    lose(); press();
    expect([tags().length, sign()]).toEqual([1, CHECKING]);
    vi.advanceTimersByTime(60_000);            // the wait the press cut short asks for no second one
    expect(tags().length).toBe(1);
  });
  it("is part of the hand-over; its words, and its fish as the site's own file", () => {
    expect(HANDOFF).toContain(SIGN_SCRIPT);
    expect(STILL_PAGE_WORDS).toEqual({ checking: "Checking for updates", failed: "Could not check for updates", today: "Checking today’s rules" });
    expect([FISH_FILE.path, [...FISH_FILE.bytes.slice(1, 4)]]).toEqual([expect.stringMatching(/^assets\/fish\.[0-9a-f]{10}\.png$/), [80, 78, 71]]);
  });
});
