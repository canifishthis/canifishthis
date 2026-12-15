/** THE WEB'S ACCESS PNGs (T1578; typed with the phone's by `./access-pngs.d.ts`): drawn here, once per theme (`access-icons.ts`). */
import type { AccessIcon } from "@app/core";
import { drawnAccessPngs, keyIconOf, type AccessPng } from "./access-icons";

export const accessPngs = (theme: string): AccessPng[] => drawnAccessPngs(theme);

export const accessKeyIcon = (theme: string, icons: readonly AccessIcon[], maybe: boolean): { uri: string; width: number; height: number } =>
  keyIconOf(accessPngs(theme), icons, maybe);
