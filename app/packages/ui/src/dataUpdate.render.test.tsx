/** (T1330) The downloaded-data popup: up once per staged release, held back while something else is up. */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useDataUpdatePopup } from "./dataUpdate";

type R = { phase: "current" | "downloading" | "ready"; target: string | null } | null;
const SAID = { text: "New data has been downloaded.", apply: "Apply now", later: "Later" };

describe("useDataUpdatePopup (T1330)", () => {
  afterEach(cleanup);

  it("up while a release is ready; Later puts off that release; a newer staged release asks again", () => {
    const { result, rerender } = renderHook(({ r, held }: { r: R; held: boolean }) => useDataUpdatePopup(r, held),
                                            { initialProps: { r: { phase: "downloading", target: "r-b" } as R, held: false } });
    expect(result.current.popup).toBeNull();
    rerender({ r: { phase: "ready", target: "r-b" }, held: false });
    expect(result.current.popup).toEqual(SAID);
    act(() => result.current.later());
    expect(result.current.popup).toBeNull();
    rerender({ r: { phase: "ready", target: "r-b" }, held: false });     // the same release, checked again: still put off
    expect(result.current.popup).toBeNull();
    rerender({ r: { phase: "ready", target: "r-c" }, held: false });
    expect(result.current.popup).toEqual(SAID);
  });

  it("held back while something else is up, and up again after it", () => {
    const { result, rerender } = renderHook(({ held }: { held: boolean }) => useDataUpdatePopup({ phase: "ready", target: "r-b" }, held),
                                            { initialProps: { held: true } });
    expect(result.current.popup).toBeNull();
    rerender({ held: false });
    expect(result.current.popup).toEqual(SAID);
  });
});
