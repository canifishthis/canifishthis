/** (T2211) The Facts page that is open, as the address keeps it: a reload comes back to it, another water does not. */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { TopicPlaceContext, useTopicPlace, type TopicPlace } from "./topicPlace";

afterEach(cleanup);
const at = (start: ReturnType<TopicPlace["start"]>, tell = vi.fn()) => {
  const place: TopicPlace = { start: () => start, tell };
  const h = renderHook((p: { item: string }) => useTopicPlace(p.item as never), { initialProps: { item: "wbk:1" }, wrapper: ({ children }: { children: ReactNode }) => <TopicPlaceContext.Provider value={place}>{children}</TopicPlaceContext.Provider> });
  return { ...h, tell };
};

it("opens on the page the address names, for its own water alone", () => {
  expect(at({ item: "wbk:1" as never, key: "hatch" }).result.current[0]).toBe("hatch");
  expect(at({ item: "wbk:2" as never, key: "hatch" }).result.current[0]).toBeNull();
});
it("tells of each page that opens and closes, and of one left with its water", () => {
  const h = at(null);
  act(() => h.result.current[1]("runs"));
  expect([h.result.current[0], h.tell.mock.lastCall]).toEqual(["runs", [{ item: "wbk:1", key: "runs" }]]);
  h.rerender({ item: "wbk:2" });
  expect([h.result.current[0], h.tell.mock.lastCall]).toEqual([null, [null]]);
  act(() => h.result.current[1]("runs"));
  h.unmount();
  expect(h.tell.mock.lastCall).toEqual([null]);
});
