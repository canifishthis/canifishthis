/**
 * (T2151) WHICH GAUGES' TEMPERATURE A SECTION MAY WEAR, read from the release: only the members `flow-own` flags as standing on its water. On the
 * mini release (one panel section), re-flagged through `ReleaseTamper.bytes`. Each kills: every member taken as the river's own; a bit read for
 * the next member; a release without the file colouring anything.
 */
import { describe, expect, it } from "vitest";
import { openMiniRelease } from "../sql/drivers/releaseDir";
import type { SectionId } from "../types";
import { makeReleaseSource } from "./source";

const flagged = (mask: number) => openMiniRelease({ bytes: (n, b) => (n === "flow-own" ? Uint8Array.from([0x42, 0x43, 0x46, 0x4f, 1, mask]) : b) });
const read = async (loader: ReturnType<typeof openMiniRelease>) => {
  const s = makeReleaseSource(loader), sid = (await loader.paint()).runs.starts[0]! as SectionId;
  const c = await s.temperatureClasses(), k = c.classOf(sid);
  return { of: k === null ? null : c.classes[k], members: (await s.panelsFor([sid])).get(sid)!.members.map((m) => m.station) };
};

describe("temperatureClasses, from flow-own", () => {
  it("a flagged member speaks; an unflagged one never does", async () => {
    const on = await read(flagged(1)), off = await read(flagged(0));
    expect([on.members.length, on.of]).toEqual([1, on.members]);
    expect([off.members, off.of]).toEqual([on.members, null]);
  });

  it("a release without the file colours nothing", async () => {
    const loader = openMiniRelease({
      manifest: (m) => ({ ...m, files: Object.fromEntries(Object.entries(m.files).filter(([k]) => k !== "flow-own")) }) });
    expect((await read(loader)).of).toBeNull();
  });

  it("a bit past the last member is refused", async () => {
    await expect(makeReleaseSource(flagged(2)).temperatureClasses()).rejects.toThrow(/flow-own flags member 1 of panel \d+, which has 1/);
  });
});
