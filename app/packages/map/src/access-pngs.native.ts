/**
 * THE PHONE'S ACCESS PNGs (T1578; typed with the web's by `./access-pngs.d.ts`). Drawing them (`access-icons.ts` `accessImages`) held the
 * JS thread about 1.5 s on a phone (Hermes) the first time a lake with access marks opened, and encoding them (1.4 MB of pixels) more:
 * so they are drawn ONCE, when the code is built, into `access-pngs.built.ts` (compressed, about 32 KB a theme). The table's pixels are
 * the drawing's, held by `app/tools/T1578.access-pngs.test.ts` (which also rewrites it: `UPDATE_ACCESS_PNGS=1`); a theme the table lacks is drawn here,
 * as the web's.
 */
import type { AccessIcon } from "@app/core";
import { drawnAccessPngs, keyIconOf, type AccessPng } from "./access-icons";
import { ACCESS_PNGS } from "./access-pngs.built";

const made = new Map<string, AccessPng[]>();
export function accessPngs(theme: string): AccessPng[] {
  let list = made.get(theme);
  if (!list) {
    const built = ACCESS_PNGS[theme];
    list = built
      ? Object.entries(built).map(([id, [width, height, pixelRatio, b64]]) => ({ id, uri: `data:image/png;base64,${b64}`, width, height, pixelRatio }))
      : drawnAccessPngs(theme);
    made.set(theme, list);
  }
  return list;
}

export const accessKeyIcon = (theme: string, icons: readonly AccessIcon[], maybe: boolean): { uri: string; width: number; height: number } =>
  keyIconOf(accessPngs(theme), icons, maybe);
