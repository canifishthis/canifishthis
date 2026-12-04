/** (T1401) THE DIVIDER: a real 1 px `line`; `full` bleeds the gutter, `inset` keeps it. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Divider } from "./Divider";
import { GUTTER, LIGHT } from "./theme";

afterEach(cleanup);
describe("(T1401) Divider", () => {
  it("is 1 px tall; full has a negative gutter margin, inset none", () => {
    render(<><Divider palette={LIGHT} kind="full" testID="f" /><Divider palette={LIGHT} testID="i" /></>);
    const f = getComputedStyle(screen.getByTestId("f")), i = getComputedStyle(screen.getByTestId("i"));
    expect(f.height).toBe("1px"); expect(i.height).toBe("1px");
    expect(f.marginLeft).toBe(`-${GUTTER}px`); expect(f.marginRight).toBe(`-${GUTTER}px`);
    expect(i.marginLeft).toBe("0px");
  });
});
