/** (T1399) THE CHEVRON: one glyph per meaning (UI-SPEC 6.2). */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Chevron, chevronIcon } from "./Chevron";
import { LIGHT } from "./theme";

afterEach(cleanup);
describe("(T1399) Chevron", () => {
  it("each kind draws its own icon, and a fold / key chevron turns with `open`", () => {
    expect(chevronIcon("next")).toBe("next");
    expect(chevronIcon("back")).toBe("back");
    expect(chevronIcon("external")).toBe("external");
    expect(chevronIcon("fold")).toBe("expand");
    expect(chevronIcon("fold", true)).toBe("collapse");
    expect(chevronIcon("up-key")).toBe("collapse");
    expect(chevronIcon("up-key", true)).toBe("expand");
  });
  it("draws the icon at the size asked, hidden from a screen reader", () => {
    render(<Chevron kind="external" colour={LIGHT.sub} size={16} />);
    const el = screen.getByTestId("icon-external");
    expect(getComputedStyle(el).width).toBe("16px");
    expect(el.getAttribute("aria-hidden")).toBe("true");
  });
});
