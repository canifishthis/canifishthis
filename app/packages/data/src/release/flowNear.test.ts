/** (T2143) `flow-near` READ FROM A RELEASE: the mini release's own file, written by the real pipeline. */
import { describe, expect, it } from "vitest";
import { openMiniRelease } from "../sql/drivers/releaseDir";
import type { SectionId } from "../types";
import { makeReleaseSource } from "./source";

const without = () => openMiniRelease({ manifest: (m) => ({ ...m, files: Object.fromEntries(Object.entries(m.files).filter(([k]) => k !== "flow-near")) }) });
const sids = async () => Array.from((await openMiniRelease().flowNear())!.sids) as SectionId[];

describe("flow-near (T2143)", () => {
  it("every section in it gets its gauges, and `alone` as the file says", async () => {
    const f = (await openMiniRelease().flowNear())!, all = await sids(), got = await makeReleaseSource(openMiniRelease()).panelsFor(all);
    expect(all.length).toBeGreaterThan(0);
    all.forEach((s, i) => {
      const p = got.get(s)!;
      expect(p.near!.members.map((m) => [m.station, m.sameRiver])).toEqual(f.lists[f.list[i]!]!.map((m) => [m.station, m.sameRiver]));
      expect(p.near!.alone).toBe(f.alone[i] ? true : undefined);
    });
  });

  it("a gauge much bigger than the water is flagged for the small-water line", async () => {
    const f = (await openMiniRelease().flowNear())!, all = await sids(), i = f.small.findIndex((m) => m !== 0);
    const p = (await makeReleaseSource(openMiniRelease()).panelsFor([all[i]!])).get(all[i]!)!;
    expect(p.small?.stations).toEqual([p.near!.members[0]!.station]);
    expect(p.small?.text).toMatch(/^\S.{20,}$/);
  });

  it("the map's class of each section says the same gauges as its sheet", async () => {
    const s = makeReleaseSource(openMiniRelease()), all = await sids(), got = await s.panelsFor(all), c = await s.standingClasses();
    for (const sid of all) {
      const k = c.classes[c.classOf(sid)!]!;
      expect(k.kind === "panel" && k.panel.near).toEqual(got.get(sid)!.near);
    }
  });

  it("a release without the file answers as before, and reads nothing for it", async () => {
    const all = await sids(), loader = without(), s = makeReleaseSource(loader), got = await s.panelsFor(all);
    expect(await loader.flowNear()).toBeNull();
    expect([...got.values()].filter((p) => p.near)).toEqual([]);
    expect(loader.opened()).not.toContain("flow-near");
  });

  it("a section with a panel that fits is the same with and without the file", async () => {
    const paint = await openMiniRelease().paint(), sid = paint.runs.starts[0]! as SectionId;
    expect(await sids()).not.toContain(sid);
    expect(await makeReleaseSource(openMiniRelease()).panelsFor([sid])).toEqual(await makeReleaseSource(without()).panelsFor([sid]));
  });

  it("a section with a panel of its own too: its class keeps both warnings, as its sheet does", async () => {
    // the mini release's one paint section, given list 1 with its gauge flagged
    const sid = (await openMiniRelease().paint()).runs.starts[0]!;
    const one = (b: Uint8Array) => {
      const uv = (v: number) => { const o: number[] = []; do { let x = v & 0x7f; v >>>= 7; if (v) x |= 0x80; o.push(x); } while (v); return o; };
      const name = [...new TextEncoder().encode("99ZZ999")];
      return Uint8Array.from([...b.slice(0, 13), ...uv(50_000), 1, name.length, ...name, ...uv(5_000_000), ...uv(61), 1, 1, 0, 15, 1, ...uv(sid), 0, ...uv(2 * 100), 0]);
    };
    const s = makeReleaseSource(openMiniRelease({ bytes: (n, b) => (n === "flow-near" ? one(b) : b) }));
    const p = (await s.panelsFor([sid as SectionId])).get(sid as SectionId)!, c = await s.standingClasses(), k = c.classes[c.classOf(sid as SectionId)!]!;
    expect(p.near!.members).toMatchObject([{ station: "99ZZ999", regulated: true, years: { discharge: 30, level: 0 } }]);
    expect(p.small?.stations).toEqual(["99ZZ999"]);
    expect(k.kind === "panel" && [k.panel.near, k.panel.small, k.panel.members]).toEqual([p.near, p.small, p.members]);
  });

  it("another release's file, a cut one and a foreign one are refused", async () => {
    const broken = (f: (b: Uint8Array) => Uint8Array) => openMiniRelease({ bytes: (n, b) => (n === "flow-near" ? f(b) : b) }).flowNear();
    await expect(broken((b) => { const c = b.slice(); c[5]! ^= 1; return c; })).rejects.toThrow("cut for section handles");
    await expect(broken((b) => { const c = b.slice(); c[c.length - 1] = 2; return c; })).rejects.toThrow("neither 0 nor 1");
    await expect(broken((b) => b.slice(0, -1))).rejects.toThrow();
    await expect(broken((b) => Uint8Array.from([...b, 0]))).rejects.toThrow("trailing");
    await expect(broken(() => Uint8Array.from([0x42, 0x43, 0x46, 0x53, 1]))).rejects.toThrow("not a flow-near/1 file");
  });

  it("the way to a gauge on another river is not walked: it is placed and no more", async () => {
    const f = (await openMiniRelease().flowNear())!, all = await sids(), i = f.alone.findIndex((a) => a === 1);
    const routes = await makeReleaseSource(openMiniRelease()).panelRoutes(all[i]!);
    expect(routes.map((r) => [r.station, r.path])).toEqual(f.lists[f.list[i]!]!.map((m) => [m.station, []]));
  });
});
