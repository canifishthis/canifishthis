/**
 * @vitest-environment jsdom
 * (T200) An alert calls an angler to a lake, so its switch says the days the lake is closed, and the alert keeps them for the check in
 * the background, which has no release to ask.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { parseStockingFeed, readingDayOf, STOCKING_FEED_FORMAT, type StatusIndex } from "@app/core";
import { createNotifySettings, type WaterSource } from "@app/data";
import { AlertLinesRefresh, NotifyRoot, type NotifyControls, type StatusSource } from "@app/ui";
import { StockAlertSwitch } from "./info/StockAlert";
import { LIGHT } from "./theme";

afterEach(cleanup);
const APR1 = readingDayOf({ month: 4, day: 1 }), SEP30 = readingDayOf({ month: 9, day: 30 }), SPAN = [["most", APR1, SEP30]];
/** section 1 is closed to an age in summer, section 2 is open */
const INDEX = { codeOn: () => "own", profileOf: Number, age: { from: 0, closedOn: (p: number, on: Date) => p === 1 && readingDayOf(on) >= APR1 && readingDayOf(on) <= SEP30 } } as unknown as StatusIndex;
const status = (key: string): StatusSource => ({ key, load: async () => INDEX });
const SECTIONS: Record<string, number[]> = { "wbk:1": [1], "wbk:2": [2] };
const source = { waterPlaces: async (items: readonly string[]) => new Map(items.map((i) => [i, { sections: SECTIONS[i]!, at: null }])) } as unknown as WaterSource;
const feed = parseStockingFeed({ format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt: "2026-12-24T15:05:00Z", newest: "2026-12-07", lakes: {} })!;
const phone = () => {
  let text: string | null = null;
  const settings = createNotifySettings({ read: () => text, write: (t) => { text = t; } });
  return { settings, platform: { permission: async () => "granted", ask: async () => "granted", openSettings: () => {}, schedule: async () => {}, onResume: () => () => {} } } as unknown as NotifyControls;
};
const lake = (item: string, key: string) => ({ item, name: "Isobel Lake", feed, source, status: status(key) });

describe("(T200) the switch of a stocked lake that is closed for some", () => {
  it("says the days, and the alert keeps them", async () => {
    const c = phone();
    render(<NotifyRoot controls={c}><StockAlertSwitch lake={lake("wbk:1", "a")} palette={LIGHT} /></NotifyRoot>);
    expect((await screen.findByTestId("stock-alert-closed")).textContent).toBe("Closed to most anglers 16 and over Apr 1–Sep 30");
    await act(async () => { fireEvent.click(screen.getByTestId("stock-alert")); });
    expect(c.settings.read().stocking.map((a) => a.closed)).toEqual([SPAN]);
  });
  it("an open lake has no such line, and its alert knows it is open", async () => {
    const c = phone();
    render(<NotifyRoot controls={c}><StockAlertSwitch lake={lake("wbk:2", "b")} palette={LIGHT} /></NotifyRoot>);
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(screen.queryByTestId("stock-alert-closed")).toBeNull();
    await act(async () => { fireEvent.click(screen.getByTestId("stock-alert")); });
    expect(c.settings.read().stocking.map((a) => a.closed)).toEqual([[]]);
  });
  it("turned on before the days are read: the alert gets them when they come", async () => {
    const c = phone(); let come = (_: StatusIndex) => {};
    const slow: StatusSource = { key: "d", load: () => new Promise((r) => { come = r; }) };
    render(<NotifyRoot controls={c}><StockAlertSwitch lake={{ ...lake("wbk:1", "d"), status: slow }} palette={LIGHT} /></NotifyRoot>);
    await act(async () => { fireEvent.click(await screen.findByTestId("stock-alert")); });
    expect(c.settings.read().stocking.map((a) => a.closed)).toEqual([null]);
    await act(async () => { come(INDEX); });
    await waitFor(() => expect(c.settings.read().stocking.map((a) => a.closed)).toEqual([SPAN]));
  });
  it("the app that opens on a new release gives every alert its days again", async () => {
    const c = phone(), alert = { name: "x", on: true, since: "2026-06-01", known: [], last: null, missing: false };
    c.settings.update((s) => ({ ...s, on: true, stocking: [{ ...alert, item: "wbk:1", closed: null }, { ...alert, item: "wbk:2", closed: [["all", 1, 366]] }] }));
    render(<AlertLinesRefresh source={source} status={status("c")} controls={c} />);
    await waitFor(() => expect(c.settings.read().stocking.map((a) => a.closed)).toEqual([SPAN, []]));
  });
});
