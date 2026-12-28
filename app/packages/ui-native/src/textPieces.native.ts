/** (T2034) A phone draws its own text and no translator takes it apart: the children stay as written. The website's: `textPieces.web.ts`. */
import type { ReactNode } from "react";

export function wholePieces(children: ReactNode): ReactNode {
  return children;
}

export const translated = (): boolean => false;
