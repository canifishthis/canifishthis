/** (T1926, bug r77-choices-3) a report about a stream with no name carries the link of its place; a named water, or no report, reads nothing. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { placeOf, placeReads } from "@app/ui/place";
import { useReachLink } from "@app/ui/reachMap";
import { openRegsStore } from "@app/data/regs";
import type { SectionId } from "@app/data";
import { openRegsFixtureWithLines, sectionNames } from "@app/data/release/node";

afterEach(cleanup);

describe("(T1926) the link of the unnamed stream a report is about", () => {
  it("is the site's address of the tapped line's own place", async () => {
    const loader = openRegsFixtureWithLines(), store = await openRegsStore(loader);
    const [sid] = await sectionNames(loader).unnamedStreams() as SectionId[];
    const place = await placeOf(placeReads(store, loader), { item: null, part: null, tapSid: sid!, at: null, view: "regs" });
    const { result, rerender } = renderHook(({ s }: { s: SectionId | null }) => useReachLink(loader, s), { initialProps: { s: sid! as SectionId | null } });
    await waitFor(() => expect(result.current).toBe(`https://canifishthis.ca/?blk=${place!.blk}&m=${place!.m}`));
    rerender({ s: null });
    expect(result.current).toBeNull();
  });
});
