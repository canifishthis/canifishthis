/** (T1795) The screen before the app: which question, bar and words stand on it for each step of the boot. */
import type { ComponentProps } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DOWNLOAD_NOTE_WORDS, installLine, MOBILE_DATA_WORDS, setupLine } from "@app/core";
import { createNet } from "@app/data";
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
const show = (o: Partial<P>, d: Partial<FirstDownloadState> = {}) =>
  render(<LoadingScreen palette={THEMES.light} net={NET} line="a pun" words="the step" stage="manifest" progress={null} retry={null} {...o} download={{ ...QUIET, ...d }} />);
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
  });
  it("downloading: the bar, how much, and that the app may be closed; then setting up, its own bar under the full one", () => {
    show({ stage: "install", progress: HALF }, { askingNotify: true });
    expect(screen.getByTestId("boot-notify-why").textContent).toBe(DOWNLOAD_NOTE_WORDS.why);
    expect([!!screen.queryByTestId("boot-download-bar"), screen.getByTestId("boot-close-ok").textContent, screen.queryByTestId("boot-setup-bar")]).toEqual([true, MOBILE_DATA_WORDS.closeOk, null]);
    expect(document.body.textContent).toContain(installLine(HALF));
    cleanup();
    const setup = { step: "open", done: 1, of: 4 } as const;
    show({ stage: "install", progress: { ...HALF, bytes: BYTES, setup } }, { mobileSaved: true });
    expect([!!screen.queryByTestId("boot-download-bar"), !!screen.queryByTestId("boot-setup-bar"), screen.queryByTestId("boot-close-ok"), screen.queryByTestId("boot-mobile-saved")]).toEqual([true, true, null, null]);
    expect(document.body.textContent).toContain(setupLine(setup));
  });
});
