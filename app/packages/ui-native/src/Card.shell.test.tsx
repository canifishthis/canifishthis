/** (T1399) THE CARD and the SECTION HEAD. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Card } from "./Card";
import { SectionHead } from "./SectionHead";
import { LIGHT } from "./theme";

afterEach(cleanup);
describe("(T1399) Card and SectionHead", () => {
  it("a card: padding 12, a 1 px frame", () => {
    render(<Card palette={LIGHT} testID="c"><span>x</span></Card>);
    const c = getComputedStyle(screen.getByTestId("c"));
    expect(c.paddingTop).toBe("12px"); expect(c.borderTopWidth).toBe("1px");
  });
  it("a section head is a heading, in caps", () => {
    render(<SectionHead palette={LIGHT} testID="h">Regulations</SectionHead>);
    const h = screen.getByTestId("h");
    expect(h.getAttribute("role")).toBe("heading");
    expect(getComputedStyle(h).textTransform).toBe("uppercase");
  });
});
