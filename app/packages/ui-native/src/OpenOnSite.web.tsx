/** (T2213) The browser's: nothing, the reader is on the website already. See `OpenOnSite.d.ts`. */
import type { ReactNode } from "react";
import type { Palette } from "./theme";

export function OpenOnSite(_: { palette: Palette; label: string; url: string; testID: string }): ReactNode {
  return null;
}
