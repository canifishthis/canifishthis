/** (T723 G6) The browser's: no Settings page to open. See `OpenSettings.d.ts`. */
import type { ReactNode } from "react";
import { MY_LOCATION } from "@app/core";
import type { Palette } from "./theme";

export function OpenSettings(_: { palette: Palette; line: string | null | undefined; inset?: number; onOpen?: () => void }): ReactNode {
  return null;
}

/** (T2060) a location refused in a browser is allowed in the browser, not in the device's settings */
export const refusalSaid = (line: string): string => (line === MY_LOCATION.denied ? MY_LOCATION.deniedWeb : line);
