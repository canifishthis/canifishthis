/**
 * (T1111) A BROWSER'S MORE PAGE HAS NO PULL CONTROL: react-native-web wraps a scroll view that has a `refreshControl` in a
 * plain View that grows to the content's height, which stops the page scrolling. With the sync service present (the web
 * passes it too) the scroll view still gets none (`pullRefresh.web.ts`, rule 34a).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { syncVM, type DataInput } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "../theme";

const seen: { control: unknown }[] = [];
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

describe("(T1111) the More page in a browser", () => {
  it("has no refresh control even with a sync service", () => {
    expect(control(vm(false), () => {})).toBeUndefined();
    expect(control(vm(true), () => {})).toBeUndefined();
  });
});
