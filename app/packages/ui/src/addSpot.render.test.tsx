/**
 * (T1317 review) THE ADD PAGE'S HOOK, where the drawn page cannot reach: a save asked for with no point set (the steps never
 * allow one) is SAID on the page and reported, never a press that does nothing (AGENTS W46). The drawn flow is
 * `ui-native/src/add/AddSpot.test.tsx`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { setFailureSink } from "@app/core";
import type { WaterSource } from "@app/data";
import type { Locate } from "./mapRail";
import { useAddSpot, type AddSpotApi } from "./addSpot";

afterEach(cleanup);

function Probe({ out }: { out: { api?: AddSpotApi } }) {
  out.api = useAddSpot({ source: {} as WaterSource, at: null, visitOf: null, spots: [], locate: null,
                         onSaved: () => { throw new Error("nothing is saved with no point"); }, onVisitSaved: () => {}, onCancel: () => {}, onAllSpots: () => {} });
  return null;
}

describe("useAddSpot: a save with no point", () => {
  it.each(["skip", "skipAnyway", "save"] as const)("%s: said on the page and reported, nothing saved", async (how) => {
    const reported: unknown[] = [];
    const stop = setFailureSink((e) => { reported.push(e); });
    const out: { api?: AddSpotApi } = {};
    render(<Probe out={out} />);
    expect(out.api!.noPoint).toBeNull();
    await act(async () => { await out.api![how](); });
    stop();
    expect([out.api!.noPoint, reported.map((e) => (e as Error).message)]).toEqual([
      "This spot has no place yet, so it was not saved. Go back to step 1 and say where it is.",
      ["add: a spot was asked to be saved with no point set"]]);
  });
});

describe("(T1093) the add page's reads of where the phone is", () => {
  it("the distance read (granted, no last fix) never asks the system prompt; the At my location row does", async () => {
    const here = vi.fn<Locate["here"]>(async () => ({ lat: 49.1, lon: -122.3, accuracy: 20 }));
    const locate: Locate = { permission: async () => "granted", here };
    const out: { api?: AddSpotApi } = {};
    function P() {
      out.api = useAddSpot({ source: {} as WaterSource, at: null, visitOf: null, spots: [], locate, onSaved: () => {}, onVisitSaved: () => {}, onCancel: () => {}, onAllSpots: () => {} });
      return null;
    }
    render(<P />);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(here.mock.calls.map((c) => c[0]?.ask)).toEqual([undefined]);
    await act(async () => { await out.api!.atMine(); });
    expect(here.mock.calls.map((c) => c[0]?.ask)).toEqual([undefined, true]);
  });
});
