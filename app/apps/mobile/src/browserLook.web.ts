/**
 * (T2125) THE BROWSER'S OWN PARTS FOLLOW THE LOOK: told nothing, it drew a white scroll bar beside the dark rules and a near-black
 * keyboard mark on near-black buttons. The page says which look is on, however it was chosen, and gives a phone browser's bar its colour.
 */
import { useLayoutEffect } from "react";
import type { Palette } from "@app/ui-native";

export function useBrowserLook(dark: boolean, page: Palette["page"]): void {
  useLayoutEffect(() => {
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    let bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!bar) {
      bar = document.createElement("meta");
      bar.name = "theme-color";
      document.head.append(bar);
    }
    bar.content = page;
  }, [dark, page]);
}
