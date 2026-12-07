/**
 * (T1111, owner 2026-11-25: "more page should have refresh by swipping down standard") THE MORE PAGE'S PULL DOWN ON A PHONE
 * (`pullRefresh.native.tsx`, what Metro bundles): the scroll view carries the system's refresh control, which runs the sync
 * button's own action (a tap and a pull are one path) and spins while a check is under way. No sync service: no control.
 * (The browser's: MoreRefresh.web.test.tsx.)
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { syncVM, type DataInput } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "../theme";

const seen: { control: unknown }[] = [];
vi.mock("./pullRefresh", () => import("./pullRefresh.native"));
vi.mock("react-native", async (orig) => {
  const rn = await orig<typeof import("react-native")>();
  const Scroll = (p: { refreshControl?: unknown } & Record<string, unknown>) => {
    seen.push({ control: p.refreshControl });
    return <rn.ScrollView {...p} refreshControl={undefined} />;
  };
  return { ...rn, ScrollView: Scroll };
});
const { MoreScreen } = await import("./MoreScreen");

afterEach(() => { cleanup(); seen.length = 0; });
const NOW = Date.now();
const DATA = {
  sources: { synopsis: { title: "Synopsis", date: null }, basemap: { date: "2026-03-05" } },
  validUntil: null, tiles: "d768d6e135e62b99.c9f9604f12bf", tilesPaired: true,
  feedFetchedAt: new Date(NOW - 3.6e6).toISOString(), now: NOW, newRelease: null, forecastIssuedAt: new Date(NOW - 3.6e6).toISOString(),
  updates: null,
} as unknown as DataInput;
const vm = (checking: boolean) => syncVM({ feed: true, feedFetchedAt: DATA.feedFetchedAt!, checkedAt: NOW, checking, newRelease: null, now: NOW });

function control(sync: ReturnType<typeof vm> | null, onSync?: () => void) {
  render(
    <LayoutWidthContext.Provider value={null}>
      <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                  onPick={() => {}} sync={sync} onSync={onSync} />
    </LayoutWidthContext.Provider>);
  return seen[seen.length - 1]!.control as { props: { onRefresh: () => void; refreshing: boolean; tintColor?: string } } | undefined;
}

describe("(T1111) the More page's pull down on a phone", () => {
  it("a pull runs the sync action; it spins while checking and not otherwise; the system's own look", () => {
    const sync = vi.fn();
    const idle = control(vm(false), sync);
    idle!.props.onRefresh();
    expect([sync.mock.calls.length, idle!.props.refreshing, idle!.props.tintColor]).toEqual([1, false, undefined]);
    cleanup(); seen.length = 0;
    expect(control(vm(true), sync)!.props.refreshing).toBe(true);
  });
  it("without a sync service there is no pull control", () => {
    expect(control(null)).toBeUndefined();
  });
});
