/**
 * (T385) THE WATER HEADER'S SHARE: drawn beside × when the Shell hands one (`WaterViews.share`), said aloud as
 * "Share this water", pressed once per tap; what it said ("Link copied") sits in the same row. No share: not drawn.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SHARE_WORDS } from "@app/core";
import type { ShareControl } from "@app/ui";
import { FaceBar } from "./Faces";
import { WaterViewsContext, type WaterViews } from "./ViewSwipe";
import { LIGHT } from "./theme";

afterEach(cleanup);

const views = (share: ShareControl | null): WaterViews => ({
  views: ["regs", "conditions", "map"], on: "regs", onView: () => {}, onBack: () => {}, backLabel: "Map",
  close: () => {}, closeLabel: "Close", share, swipe: null, bodySwipe: null,
});
const mount = (share: ShareControl | null, backLabel = "Map") => render(
  <WaterViewsContext.Provider value={{ ...views(share), backLabel }}>
    <FaceBar palette={LIGHT} face="regulations" onFace={() => {}} />
  </WaterViewsContext.Provider>);

describe("(T385) Share on the water header", () => {
  it("drawn beside ×, named, pressed; what it said in the row", () => {
    const press = vi.fn();
    mount({ label: SHARE_WORDS.label, said: SHARE_WORDS.copied, busy: false, press });
    fireEvent.click(screen.getByLabelText(SHARE_WORDS.label));
    expect([press.mock.calls.length, screen.getByTestId("water-share-said").textContent,
            !!screen.getByTestId("water-close")]).toEqual([1, "Link copied", true]);
  });

  it("(T2098) a long place to go back to (a spot's name) is one line that gives way to Share and ×", () => {
    mount({ label: SHARE_WORDS.label, said: null, busy: false, press: () => {} }, "The long pool under the second railway bridge");
    const back = screen.getByTestId("water-back"), end = screen.getByTestId("water-close").parentElement!;
    expect([getComputedStyle(back).flexShrink, getComputedStyle(end).flexShrink, getComputedStyle(back.querySelector("[dir]")!).textOverflow]).toEqual(["1", "0", "ellipsis"]);
  });

  it("(T2099) the pin beside Share: named, pressed; not drawn where there are no spots", () => {
    const saveSpot = vi.fn(), share = { label: SHARE_WORDS.label, said: null, busy: false, press: () => {} };
    render(<WaterViewsContext.Provider value={{ ...views(share), saveSpot }}><FaceBar palette={LIGHT} face="regulations" onFace={() => {}} /></WaterViewsContext.Provider>);
    const pin = screen.getByLabelText("Save a spot here");
    fireEvent.click(pin);
    expect([saveSpot.mock.calls.length, [...pin.parentElement!.children].map((e) => e.getAttribute("data-testid"))])
      .toEqual([1, ["water-save-spot", "water-share", "water-close"]]);
    cleanup();
    mount(share);
    expect(screen.queryByTestId("water-save-spot")).toBeNull();
  });

  it("not drawn without one", () => {
    mount(null);
    expect([screen.queryByTestId("water-share"), !!screen.getByTestId("water-close")]).toEqual([null, true]);
  });
});
