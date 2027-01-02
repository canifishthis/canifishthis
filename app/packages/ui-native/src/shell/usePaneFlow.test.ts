/** (T2196) The flow map beside Conditions is told where the map stands as it comes on: it may have been moved beside the Rules tab. */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { makeFixtureSource } from "@app/data/fixture";

const note = vi.fn();
vi.mock("@app/ui", async (real) => ({ ...(await real<object>()), useConditionsMap: () => ({ known: undefined, marks: undefined, note }) }));
const { usePaneFlow } = await import("./usePaneFlow");

afterEach(cleanup);

it("tells the arrows where the map stands now when Conditions opens, and not while the rules show", async () => {
  const source = makeFixtureSource(), at = (lon: number) => ({ lon, lat: 49, zoom: 7 });
  const h = renderHook(({ on, lon }) => usePaneFlow({ source, feed: undefined, paired: true, on, epoch: 0, camera: at(lon) }), { initialProps: { on: false, lon: -123 } });
  h.rerender({ on: false, lon: -120 });
  expect(note).not.toHaveBeenCalled();
  h.rerender({ on: true, lon: -120 });
  expect(note.mock.calls).toEqual([[at(-120)]]);
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });   // the reads it began end before the test does
});
