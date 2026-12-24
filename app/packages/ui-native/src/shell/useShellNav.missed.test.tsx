/**
 * (T1658) A PLACE PICKED IN SEARCH THAT NO PART HOLDS is said over its water until the next search: the same water picked by its
 * name (T1810) opens on its own part, and the line about the lost place must be gone with the place.
 */
import { afterEach, expect, it } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { PLACE_MISSED_WORDS, setFailureSink } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import { openRegsFixture } from "@app/data/release/node";
import { HOME } from "@app/ui";
import { useShellNav } from "./useShellNav";

afterEach(cleanup);
const RIVER = "gnis:8634" as ItemId;

it("the line is said for the lost place, and the same water picked by its name takes it away", async () => {
  const undo = setFailureSink(() => {}), notes: (string | null)[] = [];
  try {
    const source = makeFixtureSource(), loader = openRegsFixture(), onPlaceNote = (n: string | null) => { notes.push(n); };
    const { result } = renderHook(() => useShellNav({ source, loader, initialRoute: HOME, onPlaceNote } as never));
    await act(async () => { await result.current.opener.searched(RIVER, { blk: 1, m: 5 }); });
    await waitFor(() => expect(notes.at(-1)).toBe(PLACE_MISSED_WORDS.gone));
    await act(async () => { await result.current.opener.searched(RIVER); });
    await waitFor(() => expect(notes).toEqual([null, PLACE_MISSED_WORDS.gone, null]));
    expect(result.current.route).toMatchObject({ mode: "water", stack: [{ item: RIVER, view: "map", parts: true }] });
  } finally { undo(); }
}, 30_000);
