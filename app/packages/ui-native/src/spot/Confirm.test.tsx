// @vitest-environment jsdom
/** (T2097, owner 2026-12-28 "A: Keep on top") In a question that can lose work, the button that keeps it is the solid one and comes first. */
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { LIGHT } from "../theme";
import { Confirm } from "./Confirm";

afterEach(cleanup);
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
const none = () => {};
/** each button in order: its words, "solid" (filled with this colour) or "frame", and the colour of its words */
function look(p: Partial<ComponentProps<typeof Confirm>> & Pick<ComponentProps<typeof Confirm>, "kind">) {
  render(<Confirm palette={LIGHT} onCancel={none} onConfirm={none} {...p} />);
  const name = new Map([[rgb(LIGHT.accent), "accent"], [rgb(LIGHT.closed), "red"], [rgb(LIGHT.onAccent), "white"]]);
  const got = screen.getAllByRole("button").map((b) => {
    const fill = name.get(getComputedStyle(b).backgroundColor);
    return `${b.textContent}: ${fill ? `solid ${fill}` : "frame"}, ${name.get(getComputedStyle(b.querySelector("[dir]")!).color)} words`;
  });
  cleanup();
  return got;
}

it("the button that keeps the work is solid and first; the one that loses it is a frame with red words", () => {
  expect([look({ kind: "discard", onSaveInstead: none }), look({ kind: "draft" }), look({ kind: "draftVisit" }), look({ kind: "skip" })]).toEqual([
    ["Save and close: solid accent, white words", "Keep editing: frame, accent words", "Discard: frame, red words"],
    ["Keep adding: solid accent, white words", "Discard: frame, red words"],
    ["Keep adding: solid accent, white words", "Discard: frame, red words"],
    ["Keep the visit: solid accent, white words", "Save spot only: frame, red words"]]);
});
it("the questions that delete are as they were", () => {
  expect([look({ kind: "delete", spot: { name: "Bridge pool", visits: 2 } }), look({ kind: "visit" })]).toEqual([
    ["Keep it: frame, accent words", "Delete: solid red, white words"], ["Keep it: frame, accent words", "Remove: solid red, white words"]]);
});
