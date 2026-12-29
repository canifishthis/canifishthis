// @vitest-environment jsdom
/** (T2125) The browser is told which look is on. */
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { DARK, LIGHT } from "@app/ui-native";
import { useBrowserLook } from "./browserLook.web";

it("the scroll bars and the keyboard mark follow the look, and one tag holds the colour of the browser's bar", () => {
  const h = renderHook(({ dark, page }) => useBrowserLook(dark, page), { initialProps: { dark: true, page: DARK.page } });
  const now = () => [document.documentElement.style.colorScheme, [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content)];
  expect(now()).toEqual(["dark", [DARK.page]]);
  h.rerender({ dark: false, page: LIGHT.page });
  expect(now()).toEqual(["light", [LIGHT.page]]);
});
