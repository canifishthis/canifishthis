/**
 * (T1742) WHAT THE CONDITIONS MAP IS TOLD OF THE OPEN WATER'S LINE: a named water its sections and its box, also when a tap says where the
 * reader stands; a reach with no name its one section and no box (its map steps in until the tiles carry it), also right after a named one.
 */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId, SectionId } from "@app/data";
import { LIGHT } from "./theme";

type Told = { waterLine?: readonly SectionId[]; lineBox?: unknown; waterBox?: unknown };
const seen = vi.hoisted(() => ({ told: null as unknown }));
vi.mock("./ConditionsPanel", async (orig) => ({ ...(await orig<Record<string, unknown>>()),
                                                ConditionsPanel: (p: Told) => { seen.told = { line: p.waterLine && [...p.waterLine], lineBox: p.lineBox, frame: p.waterBox }; return null; } }));
const { WaterConditions } = await import("./WaterViews");
afterEach(() => { cleanup(); seen.told = null; });

const source = makeFixtureSource(), WATER = "gnis:8634" as ItemId, AT = { lat: 49.31, lon: -121.77 };
const SIDS = (await source.water(WATER))!.sections, BOX = await source.waterBox(WATER);
const view = (item: ItemId | null, sid: SectionId, from: typeof AT | null) =>
  <WaterConditions source={source} item={item} tapSid={sid} palette={LIGHT} from={from} />;

it("a named water: its line and its box; the box frames the map only when no tap does", async () => {
  expect(BOX).toHaveLength(4);
  const r = render(view(WATER, SIDS[0]!, AT));
  await waitFor(() => expect(seen.told).toEqual({ line: [...SIDS], lineBox: BOX, frame: null }));
  r.rerender(view(WATER, SIDS[0]!, null));
  await waitFor(() => expect(seen.told).toEqual({ line: [...SIDS], lineBox: BOX, frame: BOX }));
});

it("a reach with no name: its one section and no box, opened first or after a named water", async () => {
  const reach = 987654 as SectionId;
  const r = render(view(null, reach, AT));
  await waitFor(() => expect(seen.told).toEqual({ line: [reach], lineBox: null, frame: null }));
  r.rerender(view(WATER, SIDS[0]!, AT));
  await waitFor(() => expect(seen.told).toEqual({ line: [...SIDS], lineBox: BOX, frame: null }));
  r.rerender(view(null, reach, AT));
  await waitFor(() => expect(seen.told).toEqual({ line: [reach], lineBox: null, frame: null }));
});
