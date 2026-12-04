/** (T1401) NAVROW and DISCLOSURE: 44 high, the whole row presses, `aria-expanded` follows the state. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Disclosure, NavRow } from "./Disclosure";
import { hitArea } from "./regs/hit";
import { LIGHT } from "./theme";

afterEach(cleanup);
describe("(T1401) NavRow and Disclosure", () => {
  it("NavRow is a button reaching 44 x 44 that presses as a whole, with its chevron", () => {
    const go = vi.fn();
    render(<NavRow palette={LIGHT} label="Kokanee" onPress={go} testID="n" />);
    const row = screen.getByTestId("n");
    expect(row.getAttribute("role")).toBe("button");
    expect(hitArea(row.getAttribute("data-hitslop")!)).toEqual({ w: 44, h: 44 });
    expect(getComputedStyle(row).minHeight).toBe("44px");
    expect(screen.getByTestId("icon-next")).toBeTruthy();
    fireEvent.click(screen.getByText("Kokanee"));
    expect(go).toHaveBeenCalledOnce();
  });
  it("an external NavRow draws the arrow-up-right", () => {
    render(<NavRow palette={LIGHT} label="Open" kind="external" onPress={() => {}} />);
    expect(screen.getByTestId("icon-external")).toBeTruthy();
  });
  it("Disclosure: aria-expanded, the fold chevron turns, the body shows only while open", () => {
    const toggle = vi.fn();
    const { rerender } = render(<Disclosure palette={LIGHT} title="Today" open={false} onToggle={toggle}><span>body</span></Disclosure>);
    const btn = screen.getByRole("button", { name: "Today" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("body")).toBeNull();
    expect(screen.getByTestId("icon-expand")).toBeTruthy();
    fireEvent.click(btn);
    expect(toggle).toHaveBeenCalledOnce();
    rerender(<Disclosure palette={LIGHT} title="Today" open onToggle={toggle}><span>body</span></Disclosure>);
    expect(screen.getByRole("button", { name: "Today" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("body")).toBeTruthy();
    expect(screen.getByTestId("icon-collapse")).toBeTruthy();
  });
});
