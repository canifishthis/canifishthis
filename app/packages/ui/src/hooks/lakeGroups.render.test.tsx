// @vitest-environment jsdom
/** (T2200) Which found lakes are one result, as the hook reads them: only once the release and the map's status have answered, and never on a guess. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { LakeRules, StatusIndex } from "@app/core";
import type { NameHit, WaterSource } from "@app/data";
import { MOST_GROUPS, useLakeGroups, type MapAnswers } from "./lakeGroups";

afterEach(cleanup);
const lake = (item: string, name = "Twin Lakes") => ({ item, name, kind: "lake", matchedAs: null, pieces: 1, size: null, areaHa: 1, near: null, regions: ["6"], mus: [] }) as unknown as NameHit;
const INDEX = { profileOf: () => null, access: null } as unknown as StatusIndex;
const KNOWN: MapAnswers = { index: INDEX, salmon: null };
/** Lakes side by side, 100 m apart; `rules` by item (absent: the release does not say). */
function sourceOf(waters: readonly NameHit[], rules: Record<string, string>, fails = false) {
  const lakeRules = vi.fn(async (items: readonly string[], _regions: readonly string[]) => {
    if (fails) throw new Error("no file");
    return new Map<string, LakeRules>(items.flatMap((i) => (rules[i] ? [[i, { sections: [1], rules: rules[i] }]] : [])));
  });
  return { lakeRules, searchIndex: async () => ({ waters, aliases: [], places: [], cuts: [] }),
           itemPoints: async () => new Map(waters.map((w, i) => [w.item, [-125, 55 + i * 0.0009]])) } as unknown as WaterSource & { lakeRules: typeof lakeRules };
}
const read = (source: WaterSource, waters: readonly NameHit[], map = KNOWN) => renderHook((p: { map: MapAnswers; waters: readonly NameHit[] }) =>
  useLakeGroups(source, p.waters, true, p.map), { initialProps: { map, waters } });

describe("(T2200) useLakeGroups", () => {
  it("the rules are read with the regions of every lake of the cluster, found by this query or not", async () => {
    const all = ["a", "b", "c"].map((i) => lake(i)), far = { ...all[2]!, regions: ["3"] } as NameHit, source = sourceOf([all[0]!, all[1]!, far], { a: "1", b: "1" });
    read(source, all.slice(0, 2));
    await waitFor(() => expect(source.lakeRules.mock.calls[0]?.[1]).toEqual(["6", "3"]));
  });
  const four = ["a", "b", "c", "d"].map((i) => lake(i));
  it("lakes of the same rules are one group; one with other rules, and one the release says nothing of, are not in it", async () => {
    const source = sourceOf(four, { a: "1", b: "1", c: "2" });
    const { result } = read(source, four);
    await waitFor(() => expect(result.current.size).toBe(3));
    expect([result.current.get("a" as never), result.current.get("b" as never), result.current.get("c" as never), result.current.get("d" as never)]).toEqual(["a", "a", "c", undefined]);
    expect(source.lakeRules.mock.calls[0]![1]).toEqual(["6"]);
  });
  it("the map's status not read: no group; read later: the group, with no second read of the rules", async () => {
    const source = sourceOf(four, { a: "1", b: "1" });
    const { result, rerender } = read(source, four, { index: null, salmon: null });
    await waitFor(() => expect(source.lakeRules).toHaveBeenCalled());
    await Promise.resolve();
    expect(result.current.size).toBe(0);
    rerender({ map: KNOWN, waters: four });
    await waitFor(() => expect(result.current.get("b" as never)).toBe("a"));
    rerender({ map: KNOWN, waters: [...four] });
    expect(result.current.get("b" as never)).toBe("a");                       // the next letter: at once
    expect(source.lakeRules).toHaveBeenCalledTimes(1);
  });
  it("a read that fails leaves every lake its row", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const source = sourceOf(four, {}, true), { result } = read(source, four);
    await waitFor(() => expect(source.lakeRules).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current.size).toBe(0);
  });
  it("a word half typed that finds many groups reads nothing", async () => {
    const many = Array.from({ length: (MOST_GROUPS + 1) * 2 }, (_, i) => lake(`x${i}`, `Lake ${i >> 1}`));
    const source = sourceOf(many, {});
    read(source, many);
    await new Promise((r) => setTimeout(r, 50));
    expect(source.lakeRules).not.toHaveBeenCalled();
    read(source, many.slice(2));
    await waitFor(() => expect(source.lakeRules).toHaveBeenCalled());
  });
});
