/** (T1795) The screen before the app: which question, bar and words stand on it for each step of the boot. */
import type { ComponentProps } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DOWNLOAD_NOTE_WORDS, downloadLine, MOBILE_DATA_WORDS, setupLine } from "@app/core";
import { createNet } from "@app/data";
import { NetContext, type NetState } from "@app/ui";
import { THEMES } from "@app/ui-native";
import type { FirstDownloadState } from "./useFirstDownload";

vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock("./splash", () => ({ releaseSplash: () => {} }));
vi.mock("./bgDownload", () => ({ backgroundDownloads: {} }));
const { LoadingScreen, WEB_SLOW_MS } = await import("./loadingScreen");
afterEach(cleanup);

const QUIET: FirstDownloadState = { gate: null, beforeBackground: async () => {}, firstAsk: null, mobileAsk: null, mobileSaved: false, wifiWait: null, askingNotify: false, asking: false };
type P = ComponentProps<typeof LoadingScreen>;
const BYTES = 180e6, HALF = { done: 1, total: 3, file: "core", bytes: 90e6, of: BYTES } satisfies P["progress"], NET = createNet({ online: { online: () => true, subscribe: () => () => {} } });
const show = (o: Partial<P>, d: Partial<FirstDownloadState> = {}, offline = false, slow = false) =>
  render(<NetContext.Provider value={{ net: NET, mode: { low: slow, why: slow ? "measured" : null, offline }, setting: "auto", setSetting: () => {} } satisfies NetState}><LoadingScreen palette={THEMES.light} net={NET} line="a pun" words="the step" stage="manifest" progress={null} retry={null} {...o} download={{ ...QUIET, ...d }} /></NetContext.Provider>);
/** the parts on screen, in order */
const parts = () => [...document.querySelectorAll("[data-testid^='boot-'], [data-testid^='first-download']")].map((e) => e.getAttribute("data-testid"));

describe("(T1795) the screen before the app", () => {
  it("a plain step: the coho, the pun and the step, and nothing else", () => {
    show({});
    expect(parts()).toEqual(["boot-screen", "boot-line", "boot-words"]);
    expect([screen.getByTestId("boot-line").textContent, screen.getByTestId("boot-words").textContent]).toEqual(["a pun", "the step"]);
  });
  it("(T1928) the website with nothing coming in for 25 seconds: the connection is slow, and Try again loads the page again", () => {
    vi.useFakeTimers();
    try {
      const retry = vi.fn();
      show({ retry });
      act(() => vi.advanceTimersByTime(WEB_SLOW_MS - 1));
      expect(screen.queryByTestId("boot-stopped")).toBeNull();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByTestId("boot-stopped").textContent).toBe("The connection is slow." + "Try again");
      fireEvent.click(screen.getByTestId("boot-stopped-retry"));
      expect(retry).toHaveBeenCalledTimes(1);
      cleanup();
      show({});                                              // a phone: its first download has its own words
      act(() => vi.advanceTimersByTime(WEB_SLOW_MS * 2));
      expect(screen.queryByTestId("boot-stopped")).toBeNull();
    } finally { vi.useRealTimers(); }
  });
  it("a new install's question is a page of its own, in the loading screen's place", () => {
    show({}, { firstAsk: { bytes: BYTES, metered: false, answer: vi.fn() }, asking: true });
    expect(screen.queryByTestId("boot-screen")).toBeNull();
    expect(document.body.textContent).toContain("180 MB");
  });
  it("mobile data: the question with its size, and each button gives its answer", () => {
    const answer = vi.fn();
    show({}, { mobileAsk: { bytes: BYTES, answer } });
    expect(screen.getByTestId("boot-mobile-ask").textContent).toBe(MOBILE_DATA_WORDS.prompt(BYTES) + MOBILE_DATA_WORDS.now + MOBILE_DATA_WORDS.wait);
    fireEvent.click(screen.getByTestId("boot-mobile-now")); fireEvent.click(screen.getByTestId("boot-mobile-wait"));
    expect(answer.mock.calls).toEqual([["now"], ["wifi"]]);
  });
  it("held for Wi-Fi: said, with \"Download now\" while it can be pressed", () => {
    const wifiWait = vi.fn();
    show({ stage: "wifi" }, { wifiWait, mobileSaved: true });
    expect([screen.getByTestId("boot-wifi-wait").textContent, screen.getByTestId("boot-mobile-saved").textContent]).toEqual([MOBILE_DATA_WORDS.waiting + MOBILE_DATA_WORDS.now, MOBILE_DATA_WORDS.saved]);
    fireEvent.click(screen.getByTestId("boot-wifi-now"));
    expect(wifiWait).toHaveBeenCalledTimes(1);
    cleanup();
    show({ stage: "wifi" });
    expect(screen.queryByTestId("boot-wifi-now")).toBeNull();
    // (T1109) the download's own page, so the coho stands where it stands when the download starts
    const page = () => screen.getByTestId("boot-words").parentElement!.className;
    const waiting = page();
    cleanup();
    show({ stage: "install", progress: HALF });
    expect(page()).toBe(waiting);
  });
  it("downloading: the bar, how much, and that the app may be closed; then setting up, its own bar under the full one", () => {
    show({}, { askingNotify: true });
    expect(screen.getByTestId("boot-notify-why").textContent).toBe(DOWNLOAD_NOTE_WORDS.why);
    cleanup();
    show({ stage: "install", progress: HALF });
    expect([!!screen.queryByTestId("boot-download-bar"), screen.getByTestId("boot-close-ok").textContent, screen.queryByTestId("boot-setup-bar")]).toEqual([true, MOBILE_DATA_WORDS.closeOk, null]);
    expect(document.body.textContent).toContain(downloadLine(HALF));
    cleanup();
    const setup = { step: "open", done: 1, of: 4 } as const;
    show({ stage: "install", progress: { ...HALF, bytes: BYTES, setup } }, { mobileSaved: true });
    expect([!!screen.queryByTestId("boot-download-bar"), !!screen.queryByTestId("boot-setup-bar"), screen.queryByTestId("boot-close-ok"), screen.queryByTestId("boot-mobile-saved")]).toEqual([true, true, null, null]);
    expect(document.body.textContent).toContain(setupLine(setup));
  });

  describe("(T1109) the download screen", () => {
    type Part = NonNullable<NonNullable<P["progress"]>["parts"]>[number];
    const part = (kind: Part["kind"], had: number, of: number, wait: Part["wait"] = null, again = false): Part => ({ kind, had: had * 1e6, of: of * 1e6, wait, again });
    const at = (wait: Part["wait"], again = false): P["progress"] => {
      const parts = [part("tiles", 138, 138), part("basemap", again ? 22.6 : 118.5, 118.5, null, again), part("synopsis", 10.6, 10.6), part("data", 37.9, 50.2, wait)];
      const bytes = parts.reduce((n, p) => n + p.had, 0);
      return { done: 1, total: 4, file: "data", bytes, had: bytes, of: 317.3e6, parts };
    };
    const press = () => ({ tryNow: vi.fn(async (_online: boolean) => {}), useMobileData: vi.fn(async () => {}) });
    it("the list is folded until it is opened", () => {
      show({ stage: "install", progress: at(null) });
      expect(screen.queryByTestId("boot-part-data")).toBeNull();
      // the page is all of the screen: on a phone a sized view beside a ScrollView takes half of it (its `flexGrow` is 1)
      expect(screen.getByTestId("boot-screen").childElementCount).toBe(1);
      fireEvent.click(screen.getByRole("button", { name: "What is downloading" }));
      expect(["tiles", "basemap", "synopsis", "data"].map((k) => screen.getByTestId(`boot-part-${k}`).textContent)).toEqual([
        "Map of the watersDone · 138.0 MB", "Base mapDone · 118.5 MB", "B.C. Synopsis (PDF)Done · 10.6 MB", "Regulations dataDownloading · 37.9 of 50.2 MB"]);
    });
    it("stopped: said after 15 seconds with Try again now; a press asks once and the clock starts over", () => {
      vi.useFakeTimers();
      try {
        const controls = press();
        show({ stage: "install", progress: at("stopped"), controls });
        act(() => vi.advanceTimersByTime(14_999));
        expect([screen.queryByTestId("boot-why"), screen.queryByTestId("boot-try-now")]).toEqual([null, null]);
        act(() => vi.advanceTimersByTime(1));
        expect(screen.getByTestId("boot-why").textContent).toBe("The download stopped. The app will try again by itself.");
        expect(screen.queryByTestId("boot-close-ok")).toBeNull();
        fireEvent.click(screen.getByTestId("boot-try-now"));
        expect([controls.tryNow.mock.calls, controls.useMobileData.mock.calls]).toEqual([[[true]], []]);
        expect(screen.queryByTestId("boot-try-now")).toBeNull();
        act(() => vi.advanceTimersByTime(15_000));
        expect(screen.queryByTestId("boot-try-now")).not.toBeNull();
      } finally { vi.useRealTimers(); }
    });
    it("waiting for Wi-Fi: Download now uses mobile data; no signal: no button", () => {
      vi.useFakeTimers();
      try {
        const controls = press();
        show({ stage: "install", progress: at("wifi"), controls });
        act(() => vi.advanceTimersByTime(15_000));
        expect(screen.getByTestId("boot-why").textContent).toBe(MOBILE_DATA_WORDS.waiting);
        fireEvent.click(screen.getByTestId("boot-use-mobile"));
        expect([controls.tryNow.mock.calls.length, controls.useMobileData.mock.calls.length]).toEqual([0, 1]);
        cleanup();
        show({ stage: "install", progress: at("offline"), controls }, {}, true);
        act(() => vi.advanceTimersByTime(15_000));
        expect(screen.getByTestId("boot-why").textContent).toBe("No signal. The download continues when the signal is back.");
        expect([screen.queryByTestId("boot-try-now"), screen.queryByTestId("boot-use-mobile")]).toEqual([null, null]);
      } finally { vi.useRealTimers(); }
    });
    it("a file that began again is named at once", () => {
      show({ stage: "install", progress: at(null, true) });
      expect(screen.getByTestId("boot-why").textContent).toBe("The base map did not finish. It is downloading again.");
    });
    it("never over a question the start waits on, also after a set that would not open", () => {
      const setup = { ...at(null)!, setup: { step: "open" as const, done: 0, of: 3 } };
      show({ stage: "install", progress: setup }, { mobileAsk: { bytes: 317e6, answer: () => {} } });
      expect(screen.queryByTestId("boot-mobile-now")).not.toBeNull();
      cleanup();
      show({ stage: "wifi", progress: setup }, { wifiWait: () => {} });
      expect(screen.queryByTestId("boot-wifi-now")).not.toBeNull();
    });
  });
  it("(T1109) a first start on a slow line or with no signal never says that saved data is shown; a start that opens the phone's own set does", () => {
    const line = () => { const t = screen.queryByTestId("boot-slow")?.textContent ?? null; cleanup(); return t; };
    show({}, {}, false, true);
    expect(line()).toBe("The connection is slow.");
    show({ stage: "wifi" }, {}, true);
    expect(line()).toBeNull();
    show({ stage: "paint" }, {}, true);
    expect(line()).toBe("Offline. Showing data saved on this device.");
    show({ stage: "apply" }, {}, false, true);
    expect(line()).toBe("Slow connection. Showing saved data.");
    show({ stage: "paint" }, { mobileAsk: { bytes: BYTES, answer: () => {} } }, false, true);   // the set would not open: it is asked for again
    expect(line()).toBe("The connection is slow.");
    show({ stage: "paint", retry: () => {} }, {}, true);                   // the website's own files, not saved ones
    expect(line()).toBe("Offline. The page loads when you are back online.");
  });
  it("(T1109) the website's slow line is said once, also when the button comes", () => {
    vi.useFakeTimers();
    try {
      show({ retry: () => {} }, {}, false, true);
      const count = () => document.body.textContent!.split("The connection is slow.").length - 1;
      expect(count()).toBe(1);
      act(() => vi.advanceTimersByTime(WEB_SLOW_MS));
      expect([count(), screen.queryByTestId("boot-stopped") !== null]).toEqual([1, true]);
    } finally { vi.useRealTimers(); }
  });
});
