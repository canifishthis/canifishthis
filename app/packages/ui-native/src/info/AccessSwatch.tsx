/**
 * (T1401, T1364 part 2; owner 2026-12-04) AN ACCESS MARK IN THE KEY: the SAME generated image the map draws for it (`@app/map`
 * `access-icons.ts`: a solid icon, 26 px high, no box, a paper edge; brown with a "?" disc when it may be private), so key and
 * map cannot disagree. The words beside it carry the meaning for a screen reader: the image is decoration.
 */
import { useMemo } from "react";
import { Image } from "react-native";
import type { AccessIcon } from "@app/core";
import { accessKeyIcon } from "@app/map/colours";
import { SWATCH_CELL } from "../Legend";

/**
 * (T1555, owner 2026-12-13 "the legend should be smaller icons") THE KEY'S SIZE FOR AN ACCESS MARK: the map's own image at
 * 0.7 of its size, so one icon's box is the key's 24 px cell (`SWATCH_CELL`, the same cell the other keys' swatches stand in).
 * The map draws the mark twice its image size (`INFO_ACCESS_SCALE`) so a thumb finds it; a key sample is a reminder of the
 * mark, not the mark. Nothing here decides a colour or a shape: the image is the map's.
 */
export const KEY_ICON_SCALE = 0.7;

/** the key's swatch cell for these marks: every row of one key shares the widest, never under the key's 24 */
export function accessKeyCell(theme: string, marks: readonly { icons: readonly AccessIcon[]; maybe?: boolean }[]): number {
  return Math.max(SWATCH_CELL, ...marks.map((m) => Math.ceil(accessKeyIcon(theme, m.icons, !!m.maybe).width * KEY_ICON_SCALE)));
}

export function AccessSwatch({ theme, icons, maybe = false, testID }: { theme: string; icons: readonly AccessIcon[]; maybe?: boolean; testID?: string }) {
  const img = useMemo(() => accessKeyIcon(theme, icons, maybe), [theme, icons.join(), maybe]);  // eslint-disable-line react-hooks/exhaustive-deps
  return <Image testID={testID} source={{ uri: img.uri }} accessible={false} accessibilityIgnoresInvertColors resizeMode="contain"
                style={{ width: img.width * KEY_ICON_SCALE, height: img.height * KEY_ICON_SCALE }} />;
}
