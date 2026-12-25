// @vitest-environment jsdom
/** (T1572 review) a shared spot's link: one press adds one spot (a double tap does not add two), a failed save is said and reported with no place in it. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SPOT_LINK_WORDS as W, setFailureSink, type SharedSpot } from "@app/core";
import { LIGHT } from "../theme";
import { SpotLinkSheet } from "./SpotLinkSheet";

afterEach(cleanup);

const SPOT: SharedSpot = { lat: 49.0962, lon: -121.9651, name: "Bar below the bridge", note: "", date: "2026-12-14", visits: [] };
const sheet = (onAdd: () => Promise<void>) => <SpotLinkSheet spot={SPOT} duplicate={false} palette={LIGHT} theme="light" onAdd={onAdd} onClose={() => {}} />;

describe("<SpotLinkSheet> Add", () => {
  it("a double tap saves once", async () => {
    let done: () => void = () => {};
    const onAdd = vi.fn(() => new Promise<void>((ok) => { done = ok; }));
    render(sheet(onAdd));
    fireEvent.click(screen.getByText(W.add));
    fireEvent.click(screen.getByText(W.add));
    expect(onAdd).toHaveBeenCalledTimes(1);
    await act(async () => { done(); });
  });
  it("a failed save says so, reports without the place, and the press works again", async () => {
    const seen: unknown[] = [];
    const reset = setFailureSink((e: unknown) => { seen.push(e); });
    const onAdd = vi.fn().mockRejectedValueOnce(new Error("disk full at 49.0962,-121.9651 Bar below the bridge")).mockResolvedValue(undefined);
    render(sheet(onAdd));
    await act(async () => { fireEvent.click(screen.getByText(W.add)); });
    expect(screen.getByText(W.addFailed)).toBeTruthy();
    expect(seen).toHaveLength(1);
    expect(String(seen[0])).not.toMatch(/49\.09|Bar below/);
    await act(async () => { fireEvent.click(screen.getByText(W.add)); });
    expect(onAdd).toHaveBeenCalledTimes(2);
    reset?.();
  });
});

describe("<SpotLinkSheet> on a small phone with the largest text (T1983)", () => {
  it("the name is in the part that scrolls; both buttons are not", () => {
    render(sheet(async () => {}));
    const scroll = screen.getByTestId("spot-link-scroll");
    expect(["spot-link-name", "spot-link-add", "spot-link-later"].map((id) => scroll.contains(screen.getByTestId(id)))).toEqual([true, false, false]);
  });
});
