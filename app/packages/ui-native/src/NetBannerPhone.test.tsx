/**
 * (T1698) THE SLOW-LINE BAR ON A PHONE, CLOSED: a phone says it only while something live loads (T298), so it comes and goes with
 * each load; its × holds for as long as the LINE is slow, not until that load ends.
 * MUTATION: `NetBanner` hands `useNetBannerClosed` no line (the close is forgotten when the load ends).
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { liveFetch, NetContext, resetNetBanner, type NetState } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("react-native", async (orig) => {
  const rn = await orig<typeof import("react-native")>();
  return { ...rn, Platform: { ...rn.Platform, OS: "android" } };
});
const { NetBanner } = await import("./NetBanner");
afterEach(() => { cleanup(); resetNetBanner(); });

it("closed while loading, it stays closed at the next load on the same slow line; a good line in between brings it back", async () => {
  const at = (low: boolean): NetState => ({ net: null, mode: { low, why: low ? "measured" : null, offline: false }, setting: "auto", setSetting: () => {} });
  const tree = (low: boolean) => <NetContext.Provider value={at(low)}><NetBanner palette={LIGHT} /></NetContext.Provider>;
  const load = async () => {
    let end: (r: Response) => void = () => {};
    const f = liveFetch((() => new Promise<Response>((ok) => { end = ok; })) as typeof fetch);
    let done: Promise<unknown> = Promise.resolve();
    await act(async () => { done = f("https://example.test/gauges"); });
    return () => act(async () => { end(new Response("")); await done; });
  };
  const shown = () => screen.queryByTestId("net-status") !== null;
  const { rerender } = render(tree(true));
  const seen = [shown()];
  let end = await load();
  seen.push(shown());
  fireEvent.click(screen.getByTestId("net-status-close"));
  seen.push(shown());
  await end();
  end = await load();
  seen.push(shown());
  await end();
  rerender(tree(false));
  rerender(tree(true));
  end = await load();
  seen.push(shown());
  await end();
  expect(seen).toEqual([false, true, false, false, true]);
});
