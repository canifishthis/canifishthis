/**
 * (T1418, owner 2026-12-06 "a lot of menus sucks in larger text") A spot page's ⋯ menu widens with the reader's text
 * size: 280 px at the default size (as before), twice that at 2x, held inside the screen by its maxWidth.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PixelRatio } from "react-native";
import { SpotMenu } from "./SpotMenu";
import { LIGHT } from "../theme";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const widthAt = (scale: number) => {
  vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(scale);
  render(<SpotMenu palette={LIGHT} rows={[{ key: "edit", label: "Edit", onPress: () => {} }]} onClose={() => {}} />);
  const menu = screen.getByRole("menu") as HTMLElement;
  const out = [menu.style.width, menu.style.maxWidth];
  cleanup();
  return out;
};

describe("(T1418) the spot page's menu at the reader's text size", () => {
  it("280 px at the default size, 364 at 1.3x, 560 at 2x (and past it), never wider than the screen", () => {
    expect([widthAt(1), widthAt(1.3), widthAt(2), widthAt(3.1)])
      .toEqual([["280px", "92%"], ["364px", "92%"], ["560px", "92%"], ["560px", "92%"]]);
  });
});
