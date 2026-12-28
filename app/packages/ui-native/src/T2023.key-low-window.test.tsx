/** T2023 — in a low laptop window the Runs map's key starts shut (it had one line of nine over the wide runs card); one press opens it. */
import { expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { creditsRowHeight } from "@app/map";
import { DESK_KEY_OVER, FOOT_ROW_GAP, keyHasNoRoomOver } from "./shell/FootLine";
import { useMapKey } from "./shell/MapKey";

it("low: less than the four lines of the runs' colours fit over the card; nothing measured yet is not low", () => {
  const card = 175, fits = card + creditsRowHeight() + FOOT_ROW_GAP + DESK_KEY_OVER;
  expect([keyHasNoRoomOver(fits, card), keyHasNoRoomOver(fits - 1, card), keyHasNoRoomOver(undefined, card), keyHasNoRoomOver(fits - 1, 0)])
    .toEqual([false, true, false, false]);
});

it("a desktop's key starts open where it has room and shut where it has none; the reader's press stands whatever the window does then", () => {
  const h = renderHook(({ desktop, low }) => useMapKey(desktop, low), { initialProps: { desktop: true, low: false } });
  const at = (desktop: boolean, low: boolean) => { h.rerender({ desktop, low }); return h.result.current.open; };
  expect([at(true, false), at(true, true), at(true, false), at(true, true)]).toEqual([true, false, true, false]);
  act(() => h.result.current.toggle());
  expect([at(true, true), at(true, false)]).toEqual([true, true]);
  act(() => h.result.current.toggle());
  expect([at(true, true), at(true, false)]).toEqual([false, false]);
  expect(renderHook(() => useMapKey(false)).result.current.open).toBe(false);
});
