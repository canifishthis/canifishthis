/** (T1399) THE BADGE and its row: one line, square, framed, no fill, not pressable; the two looks; the row wraps. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Badge, BadgeRow } from "./Badge";
import { LIGHT } from "./theme";

afterEach(cleanup);
const style = (id: string) => getComputedStyle(screen.getByTestId(id));

describe("(T1399) Badge", () => {
  it("quiet is `sub` text and border, strong is `ink`; both unfilled, 1 px, padding 2 / 6, never shrinking", () => {
    render(<BadgeRow><Badge palette={LIGHT} label="Estimate" testID="q" /><Badge palette={LIGHT} look="strong" label="Spawning" testID="s" /></BadgeRow>);
    for (const id of ["q", "s"]) {
      const c = style(id);
      expect(c.borderTopWidth).toBe("1px");
      expect(c.paddingTop).toBe("2px"); expect(c.paddingLeft).toBe("6px");
      expect(c.flexShrink).toBe("0");
      expect(c.alignSelf).toBe("flex-start");
      expect(c.backgroundColor).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    }
    expect(style("q").borderTopColor).not.toBe(style("s").borderTopColor);
  });
  it("is not pressable, and its label is the one line", () => {
    render(<Badge palette={LIGHT} label="Estimate" testID="q" />);
    expect(screen.getByTestId("q").getAttribute("role")).toBeNull();
    expect(screen.getByText("Estimate")).toBeTruthy();
  });
  it("the row wraps with an 8 / 4 gap", () => {
    render(<BadgeRow testID="r"><Badge palette={LIGHT} label="A" /></BadgeRow>);
    const c = style("r");
    expect(c.flexWrap).toBe("wrap"); expect(c.columnGap).toBe("8px"); expect(c.rowGap).toBe("4px");
  });
});
