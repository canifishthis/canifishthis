/// <reference path="./assets.d.ts" />
/**
 * (T1271 i, owner 2026-11-28: "Drop the file") THE WEB'S COHO IS ONE STILL. The web loader once swam a 146 KB sheet (T844, T852); the
 * file came in after the map on a slow line and showed the same fish the page had painted first, so it is gone and the web draws
 * frame 0 of the old sheet, byte for byte: 384 x 160 px (2 px per CSS px of the 192 px loader, the phones' aspect), the same
 * pictures the export's HTML shell inlines (`tools/web-shell.mjs`, which reads these two files). Imported by `CohoLoader.web.tsx` only.
 */
import cohoLightStill from "./coho/coho-light-still.png";
import cohoDarkStill from "./coho/coho-dark-still.png";

export const COHO_STILL = {
  /** One picture, in px (2 px per CSS px of the loader; the phones' frame's aspect). */
  frame: { width: 384, height: 160 },
  /** Each theme's still (the colour-blind look wears the light one, as it does the light sheet). */
  stills: {
    cvd: cohoLightStill,
    dark: cohoDarkStill,
    light: cohoLightStill,
  },
} as const;
