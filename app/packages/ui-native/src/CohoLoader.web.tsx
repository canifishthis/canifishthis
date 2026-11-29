/**
 * (T814, owner 2026-11-17) THE COHO LOADER, on the web. `CohoLoader.native.tsx` is the phone's.
 *
 * (T1271 i, owner 2026-11-28: "Drop the file") A STILL, NOT A SWIMMING SHEET. The web used to page a 146 KB sprite sheet with two CSS
 * `steps()` keyframes (T814, T844, T852); on a slow line it came in after the map and showed the picture the page had painted
 * first. It is gone: the loader draws frame 0 of that sheet (`COHO_STILL`, cohoStill.ts), the very picture the export's HTML shell
 * inlines, so the hand-over from the page's picture to the app's is the same fish. It does not move.
 *
 * The picture is drawn by react-native-web's `Image`, which resolves the bundled file (`coho/*-still.png`).
 */
import { Image } from "react-native";
import { SPINNER_WORDS } from "@app/core";
import { COHO_STILL } from "./cohoStill";
import { COHO_GROUND_PAD, COHO_WIDTH, cohoHeight, cohoSheet } from "./coho";
import type { Palette } from "./theme";

export function CohoLoader({ palette, width = COHO_WIDTH, label = SPINNER_WORDS.loading }:
  { palette: Palette; width?: number; label?: string }) {
  const height = cohoHeight(width);
  return (
    <div role="progressbar" aria-label={label} aria-busy style={{ position: "relative", width, height }}>
      <div data-testid="coho-ground" style={{ position: "absolute", inset: -COHO_GROUND_PAD,
                                              backgroundColor: palette.coho.ground }} />
      <Image testID="coho-sheet" source={cohoSheet(palette, COHO_STILL.stills)} resizeMode="stretch"
             style={{ position: "absolute", left: 0, top: 0, width, height }} />
    </div>
  );
}
