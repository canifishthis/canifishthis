/** (T1928) THE LINE UNDER THE WEBSITE'S OPENING PICTURE (tools/web-shell.mjs `slowStart`): when it shows, what it says, its button. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import { INSTALL_WORDS, UPDATE_WORDS } from "@app/core";
// @ts-expect-error a plain .mjs tool (no types)
import { bootCoho, cohoFacts, HUNG_MS, SLOW_MS, SLOW_WORDS, withBootCoho } from "./web-shell.mjs";
import { BARE_APP } from "./seo/build";
import { ASK_APP, NO_APP } from "./seo/stillSign";

const SHELL = bootCoho(cohoFacts(), { frame0: { light: "/l.png", dark: "/d.png" } });

describe("(T1928) the line under the picture on a slow line", () => {
  let win: JSDOM["window"];
  const page = (online = true) => {
    vi.useFakeTimers();
    win = new JSDOM(withBootCoho(BARE_APP, SHELL)).window;                       // its scripts stand still: the line's own is run by hand
    win.addEventListener(ASK_APP, asked);
    const own = [...win.document.scripts].find((x) => x.textContent!.includes('"boot-slow"'))!.textContent!;
    new Function("document", "navigator", "location", "addEventListener", "dispatchEvent", "Event", "MutationObserver", own)(
      win.document, { onLine: online }, { reload }, win.addEventListener.bind(win), win.dispatchEvent.bind(win), win.Event,
      class { constructor(f: () => void) { drawn = f; } observe() {} disconnect() {} });
  };
  let drawn = () => {};
  const asked = vi.fn(), reload = vi.fn();
  /** the words and whether the button is there; null = nothing shown */
  const line = () => { const b = win.document.getElementById("boot-slow"); return !b || b.hidden ? null : [b.querySelector("span")!.textContent, !b.querySelector("button")!.hidden]; };
  beforeEach(() => { asked.mockClear(); reload.mockClear(); });
  afterEach(() => { vi.useRealTimers(); });
  it("after 10 seconds it says so; a minute brings the button", () => {
    page();
    vi.advanceTimersByTime(SLOW_MS - 1);
    expect(line()).toBe(null);
    vi.advanceTimersByTime(1);
    expect(line()).toEqual(["The connection is slow.", false]);
    vi.advanceTimersByTime(HUNG_MS - SLOW_MS);
    expect(line()).toEqual(["The connection is slow.", true]);
    win.document.querySelector<HTMLElement>("#boot-slow button")!.click();       // the script is still on its way: the page is loaded again
    expect([asked.mock.calls.length, reload.mock.calls.length]).toEqual([0, 1]);
  });
  it("a lost script brings the button at once, and a press asks for the script again", () => {
    page();
    win.dispatchEvent(new win.Event(NO_APP));
    expect(line()).toEqual(["The connection is slow.", true]);
    win.document.querySelector<HTMLElement>("#boot-slow button")!.click();
    expect([asked.mock.calls.length, line()]).toEqual([1, ["The connection is slow.", false]]);
    vi.advanceTimersByTime(HUNG_MS * 2);                                         // that request hangs too: the button comes back
    expect(line()).toEqual(["The connection is slow.", true]);
  });
  it("no connection is said as that; the first thing the app draws takes the line away", () => {
    page(false);
    win.dispatchEvent(new win.Event(NO_APP));
    expect(line()).toEqual(["No connection", true]);
    win.document.getElementById("root")!.innerHTML = '<div data-testid="boot-screen"></div>';
    drawn();
    vi.advanceTimersByTime(HUNG_MS);
    expect(win.document.getElementById("boot-slow")).toBe(null);
  });
  it("a browser that is too old is told only that", () => {
    page();
    win.document.getElementById("too-old")!.style.display = "block";
    vi.advanceTimersByTime(HUNG_MS);
    expect(line()).toBe(null);
  });
  it("and its words lie over a line that was there first", () => {
    page();
    const z = (id: string) => Number(new RegExp(`#${id}\\{[^}]*z-index:(\\d+)`).exec(win.document.head.innerHTML)![1]);
    expect(z("too-old")).toBeGreaterThan(z("boot-slow"));
  });
  it("its words are the app's own", () => {
    expect(SLOW_WORDS).toEqual({ slow: INSTALL_WORDS.slow, offline: UPDATE_WORDS.sheet.offline, retry: INSTALL_WORDS.retry });
  });
});
