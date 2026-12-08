import type { ReactElement } from "react";
import { RefreshControl } from "react-native";

/** The phone's: the system control in its default look, running `onRefresh`; none without an action (see `pullRefresh.d.ts`). */
export function pullRefresh(refreshing: boolean, onRefresh: (() => void) | undefined): ReactElement | undefined {
  return onRefresh ? <RefreshControl testID="more-refresh" refreshing={refreshing} onRefresh={onRefresh} /> : undefined;
}
