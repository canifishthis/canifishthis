/**
 * (T1578) THE ACCESS IMAGES AS PNGs, per platform (AGENTS 34a): the phone's come built (`access-pngs.native.ts`: drawing them held a
 * phone's JS thread about 1.5 s the first time a lake with access marks opened); the web draws them (`access-pngs.web.ts`: its first
 * bundle does not carry the table, and its JIT draws them in a few tens of ms).
 */
import type { AccessIcon } from "@app/core";
import type { AccessPng } from "./access-icons";

/** Every access image of this theme (every combination, plain and brown), as PNGs; made once per theme. */
export declare function accessPngs(theme: string): AccessPng[];
/** One of those for the key under a lake's map: a PNG data URI and its CSS size (the map's own pixels), so key and map cannot disagree. */
export declare function accessKeyIcon(theme: string, icons: readonly AccessIcon[], maybe: boolean): { uri: string; width: number; height: number };
