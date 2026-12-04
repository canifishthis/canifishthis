/**
 * (T1401, T1364 part 2; owner 2026-12-04) AN ACCESS MARK IN THE KEY: the SAME generated image the map draws for it (`@app/map`
 * `access-icons.ts`: a solid icon, 26 px high, no box, a paper edge; brown with a "?" disc when it may be private), so key and
 * map cannot disagree. The words beside it carry the meaning for a screen reader: the image is decoration.
 */
import { useMemo } from "react";
import { Image } from "react-native";
import type { AccessIcon } from "@app/core";
import { accessKeyIcon } from "@app/map/colours";

export function AccessSwatch({ theme, icons, maybe = false, testID }: { theme: string; icons: readonly AccessIcon[]; maybe?: boolean; testID?: string }) {
  const img = useMemo(() => accessKeyIcon(theme, icons, maybe), [theme, icons.join(), maybe]);  // eslint-disable-line react-hooks/exhaustive-deps
  return <Image testID={testID} source={{ uri: img.uri }} accessible={false} accessibilityIgnoresInvertColors resizeMode="contain"
                style={{ width: img.width, height: img.height }} />;
}
