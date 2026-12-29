// @vitest-environment jsdom
/** (T2125) The browser is told which look is on. */
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { useBrowserLook } from "./browserLook.web";

it("the scroll bars and the keyboard mark follow the look, and one tag holds the colour of the browser's bar", () => {
  const h = renderHook(({ dark, page }) => useBrowserLook(dark, page), { initialProps: { dark: true, page: "#101418" } });
  const now = () => [document.documentElement.style.colorScheme, [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content)];
  expect(now()).toEqual(["dark", ["#101418"]]);
  h.rerender({ dark: false, page: "#f4f4f0" });
  expect(now()).toEqual(["light", ["#f4f4f0"]]);
});
