/** (T1703) The recent searches kept by two tabs of the site over one store: a search in one is not lost by a search in the other. */
import { afterEach, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { useRecentSearches, type Recents, type RecentStore } from "./recentSearches";

afterEach(cleanup);

function mount(store: RecentStore) {
  const out: { r?: Recents } = {};
  function Probe() { out.r = useRecentSearches(store); return null; }
  render(<Probe />);
  return out;
}

it("two tabs: the second search joins the first's, newest first; a store that cannot be read keeps this run's own list", () => {
  let text: string | null = null, broken = false;
  const store: RecentStore = { read: () => { if (broken) throw new Error("blocked"); return text; }, write: (t) => { text = t; } };
  const one = mount(store), two = mount(store);
  act(() => one.r!.push("vedder"));
  act(() => two.r!.push("nicola"));
  expect([mount(store).r!.list, two.r!.list]).toEqual([["nicola", "vedder"], ["nicola", "vedder"]]);
  broken = true;
  act(() => two.r!.push("skeena"));
  expect(two.r!.list).toEqual(["skeena", "nicola", "vedder"]);
});
