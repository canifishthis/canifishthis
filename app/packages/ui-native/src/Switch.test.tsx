/**
 * T1214 (owner 2026-11-28) the app's switch: both states drawn (thumb side, not colour alone), a press and the keyboard
 * (Space, Enter) toggle it, 44 px at text size 1.3, in every palette; on the web and under the phone's Platform.OS.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { PixelRatio, Platform } from "react-native";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SwitchControl } from "./Switch";
import { THEMES, type ThemeName } from "./theme";

const OS = Platform.OS;
afterEach(() => { cleanup(); vi.restoreAllMocks(); (Platform as { OS: string }).OS = OS; });

function Probe({ theme = "light", start = false }: { theme?: ThemeName; start?: boolean }) {
  const [on, set] = useState(start);
  return <SwitchControl palette={THEMES[theme]} testID="sw" label="Zoom buttons" hint="why" on={on} onPress={() => set(!on)} words={{ on: "On", off: "Off" }} />;
}
const sw = () => screen.getByRole("switch", { name: "Zoom buttons" });
const thumbLeft = () => parseFloat((screen.getByTestId("sw-thumb") as HTMLElement).style.marginLeft);

describe.each(["web", "android"] as const)("the switch (%s)", (os) => {
  it("draws off and on: the thumb at the other end and the word, not the colour alone, in every palette", () => {
    (Platform as { OS: string }).OS = os;
    for (const t of ["light", "dark", "cvd"] as const) {
      render(<Probe theme={t} />);
      expect([sw().getAttribute("aria-checked"), sw().textContent]).toEqual(["false", "Zoom buttonsOff"]);
      const off = thumbLeft();
      fireEvent.click(sw());
      expect([sw().getAttribute("aria-checked"), sw().textContent]).toEqual(["true", "Zoom buttonsOn"]);
      expect(thumbLeft()).toBeGreaterThan(off);
      expect((screen.getByTestId("sw-track") as HTMLElement).style.backgroundColor).not.toBe("transparent");
      cleanup();
    }
  });

  it("toggles by press and by keyboard (Space, Enter)", () => {
    (Platform as { OS: string }).OS = os;
    render(<Probe />);
    const state = () => sw().getAttribute("aria-checked");
    fireEvent.click(sw());
    expect(state()).toBe("true");
    const log: string[] = [];
    for (const key of [" ", "Enter", " ", "Enter"]) {
      const k = key === " " ? { key, code: "Space", keyCode: 32 } : { key, code: "Enter", keyCode: 13 };
      fireEvent.keyDown(sw(), k); fireEvent.keyUp(sw(), k);
      log.push(`${key === " " ? "Space" : key}:${state()}`);
    }
    // Space and Enter each toggle once
    expect(log).toEqual(["Space:false", "Enter:true", "Space:false", "Enter:true"]);
  });

  it("keeps a 44 px target at text size 1.3, the label whole", () => {
    (Platform as { OS: string }).OS = os;
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(1.3);
    render(<Probe start />);
    expect([sw().style.minHeight, sw().getAttribute("data-hitslop")]).toEqual(["44px", expect.stringContaining("44")]);
    expect((screen.getByTestId("sw-track") as HTMLElement).style.height).toBe("30px");
    expect(sw().textContent).toBe("Zoom buttonsOn");
  });
});
