/** (T1603) The first download's page: the size is said before any press, the crash switch works on it, and Wait is mobile data's. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CRASH_WORDS, FIRST_DOWNLOAD_WORDS as W } from "@app/core";
import { CrashSettingRoot, createCrashSetting } from "@app/ui";
import { FirstDownload } from "./FirstDownload";
import { LIGHT } from "./theme";

afterEach(cleanup);
const mount = (metered: boolean, crash = createCrashSetting(null)) => {
  const onAnswer = vi.fn();
  render(<CrashSettingRoot setting={crash}><FirstDownload palette={LIGHT} bytes={292_000_000} metered={metered} fish={null} onAnswer={onAnswer} /></CrashSettingRoot>);
  return { onAnswer, crash };
};

describe("FirstDownload", () => {
  it("on Wi-Fi: the size and what is sent, one button, nothing answered until it is pressed", () => {
    const { onAnswer } = mount(false);
    expect(screen.getByTestId("first-download-size").textContent).toBe(W.body(292_000_000, false));
    expect(screen.getByTestId("first-download-sends").textContent).toContain(W.count.body);
    expect(screen.queryByTestId("first-download-wait")).toBeNull();
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("first-download-now"));
    expect(onAnswer.mock.calls).toEqual([["now"]]);
  });
  it("on mobile data: says so, and Wait for Wi-Fi answers too", () => {
    const { onAnswer } = mount(true);
    expect(screen.getByTestId("first-download-size").textContent).toBe(W.body(292_000_000, true));
    fireEvent.click(screen.getByTestId("first-download-wait"));
    expect(onAnswer.mock.calls).toEqual([["wifi"]]);
  });
  it("the crash switch is the app's own setting, and does not answer the page", () => {
    const { onAnswer, crash } = mount(false);
    fireEvent.click(screen.getByRole("switch", { name: CRASH_WORDS.label }));
    expect(crash.get()).toBe(false);
    expect(onAnswer).not.toHaveBeenCalled();
  });
});
