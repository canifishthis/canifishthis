import type { ReactElement } from "react";

/** A browser has no pull down: nothing (see `pullRefresh.d.ts`). */
export function pullRefresh(_refreshing: boolean, _onRefresh: (() => void) | undefined): ReactElement | undefined {
  return undefined;
}
