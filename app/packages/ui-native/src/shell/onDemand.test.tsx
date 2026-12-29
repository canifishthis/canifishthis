/**
 * (T2125, look-first-visit) A WEB VISITOR'S FIRST SCREEN DOES NOT ASK WHAT IT DOES NOT SHOW: which water a notice is on waits for a page or
 * the bell (also a bell that opened by itself), the salmon issue stripes for the Salmon map. A phone has the files and asks at once.
 * MUTATION: an unread notice alone counted, while the welcome or the tour holds the bell back; `waterOpen` or `open` not counted; `onDemand` ignored; the issue stripes' `wanted` always true or false.
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { makeFixtureSource } from "@app/data/fixture";

const h = vi.hoisted(() => ({ holds: null as unknown, issue: null as unknown, inboxOpen: false }));
vi.mock("@app/ui", async (o) => {
  const real = await o<typeof import("@app/ui")>();
  return { ...real,
    useInSeason: (...a: unknown[]) => { h.holds = a[3]; return { matched: [], unmatched: [], ended: [], data: null, release: null }; },
    useInSeasonInbox: () => ({ open: h.inboxOpen }),
    useDfoNotice: () => null, useDfoCheckedAt: () => null,
    useIssueColour: (a: { wanted: boolean }) => { h.issue = a.wanted; return null; } };
});
const { useBell } = await import("./useBell");
const { useMapColouring } = await import("./useMapColouring");
afterEach(() => { cleanup(); h.inboxOpen = false; });

const bell = (onDemand: boolean) => renderHook(({ waterOpen }) => useBell({
  loader: { manifest: null } as never, syncState: { inSeasonEpoch: 0 } as never, inSeason: null, inbox: undefined, seen: undefined, salmonFeed: null as never,
  appVersion: null, onApplyUpdate: undefined, searching: false, go: () => {}, nav: { toTab: () => {} } as never, menu: { show: () => {} } as never,
  waterOpen, onDemand }), { initialProps: { waterOpen: false } });
const asks = () => h.holds !== null;

it("the bell: on the web a notice's water is looked up once a page, the bell, or a bell that opened by itself shows it; and not dropped again", () => {
  const page = bell(true);
  expect(asks()).toBe(false);
  page.rerender({ waterOpen: true });
  expect(asks()).toBe(true);
  page.rerender({ waterOpen: false });
  expect(asks()).toBe(true);
  const hand = bell(true);
  expect(asks()).toBe(false);
  act(() => hand.result.current.setOpen(true));
  expect(asks()).toBe(true);
  h.inboxOpen = true;   // it waits to open by itself, behind the welcome or the tour: not yet
  const self = bell(true);
  expect(asks()).toBe(false);
  act(() => self.result.current.onShown());
  expect(asks()).toBe(true);
  h.inboxOpen = false;
  bell(false);
  expect(asks()).toBe(true);
});

it("the issue stripes: on the web only under the Salmon map; a phone asks at once", () => {
  const map = (salmonOnDemand: boolean) => renderHook(() => useMapColouring({ source: makeFixtureSource(), status: undefined as never, pairing: undefined as never,
    tiles: { atlas: "a", basemap: "b" } as never, mapTab: "map", mapDay: null, epoch: 0, salmonOnDemand }));
  const web = map(true);
  expect(h.issue).toBe(false);
  act(() => web.result.current.setRegsLayer("salmon"));
  expect(h.issue).toBe(true);
  act(() => web.result.current.setRegsLayer("standard"));
  map(false);
  expect(h.issue).toBe(true);
});
