/** (T1925) A tapped link that did not open: what the bar says, its Try again, its own tries, and when it goes away. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NetContext, RETRY_WAITS_MS, useLinkFail, type LinkFail, type NetState, type Route } from "@app/ui";
import { LinkFailedBar } from "./LinkFailedBar";
import { LIGHT } from "./theme";

const net = (offline: boolean) => ({ mode: { low: false, why: null, offline } }) as unknown as NetState;
const bar = (fail: LinkFail | null, offline = false) =>
  <NetContext.Provider value={net(offline)}><LinkFailedBar palette={LIGHT} fail={fail} /></NetContext.Provider>;
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("<LinkFailedBar>", () => {
  it("says it, with Try again and a close; no button where asking again cannot help; nothing with no failure", () => {
    const drop = vi.fn();
    const { rerender } = render(bar({ again: async () => {}, drop }));
    expect(screen.getByTestId("link-failed").textContent).toBe("The app could not open this linkTry again");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(drop).toHaveBeenCalledTimes(1);
    rerender(bar({ again: null, drop }));
    expect([screen.getByTestId("link-failed").textContent, screen.queryByTestId("link-failed-retry")]).toEqual(["The app could not open this link", null]);
    rerender(bar({ again: null, drop, gone: true }));
    expect(screen.getByTestId("link-failed").textContent, "(T2126)").toBe("The app does not have this water");
    rerender(bar(null));
    expect(screen.queryByTestId("link-failed")).toBeNull();
  });

  it("Try again is busy while the site is asked, one ask at a time, and can be pressed again after", async () => {
    let done!: () => void;
    const again = vi.fn(() => new Promise<void>((ok) => { done = ok; }));
    render(bar({ again, drop: () => {} }));
    const button = () => screen.getByTestId("link-failed-retry");
    fireEvent.click(button());
    expect([again.mock.calls.length, button().getAttribute("aria-busy")]).toEqual([1, "true"]);
    await tick(RETRY_WAITS_MS[0]!);                         // its own try is due: one runs already
    expect(again).toHaveBeenCalledTimes(1);
    await act(async () => { done(); });
    expect(button().getAttribute("aria-busy")).toBeNull();
    fireEvent.click(button());
    expect(again).toHaveBeenCalledTimes(2);
  });

  it("asks again by itself, slower each time; not while offline; at once when the line is back", async () => {
    const again = vi.fn(async () => {}), f = { again, drop: () => {} };
    const { rerender } = render(bar(f));
    await tick(RETRY_WAITS_MS[0]!);
    expect(again).toHaveBeenCalledTimes(1);
    await tick(RETRY_WAITS_MS[1]! - 1);
    expect(again).toHaveBeenCalledTimes(1);
    await tick(1);
    expect(again).toHaveBeenCalledTimes(2);
    rerender(bar(f, true));
    await tick(RETRY_WAITS_MS[4]!);
    expect(again).toHaveBeenCalledTimes(2);
    rerender(bar(f, false));
    expect(again).toHaveBeenCalledTimes(3);
  });
});

describe("useLinkFail", () => {
  const A = { at: "a" } as unknown as Route, B = { at: "b" } as unknown as Route;
  const mount = () => {
    const seen: Route[] = [], onRoute = (r: Route) => { seen.push(r); };
    let got!: ReturnType<typeof useLinkFail>;
    const Host = () => { got = useLinkFail(onRoute); return null; };
    render(<Host />);
    return { seen, now: () => got };
  };
  it("the reader who moves on lets the link go; every move still reaches the app", () => {
    const { seen, now } = mount(), drop = vi.fn();
    act(() => { now().onRoute(A); now().onFail({ again: null, drop }); });
    expect([now().fail?.drop, drop.mock.calls.length]).toEqual([drop, 0]);
    act(() => { now().onRoute(B); });
    expect([drop.mock.calls.length, seen]).toEqual([1, [A, B]]);
  });
  it("a cold start's first screen is not a move", () => {
    const { now } = mount(), drop = vi.fn();
    act(() => { now().onFail({ again: null, drop }); now().onRoute(A); });
    expect(drop).not.toHaveBeenCalled();
    act(() => { now().onRoute(B); });
    expect(drop).toHaveBeenCalledTimes(1);
  });
});
