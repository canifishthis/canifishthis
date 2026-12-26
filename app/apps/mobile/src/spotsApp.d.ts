/** (T1423) The app's spots: the state and the Shell props for them (`spotsApp.native.ts`), or on the shipped web none (`spotsApp.web.ts`). */
import type { ShellProps } from "@app/ui-native";
import type { refreshSpot } from "@app/data/spots";

export interface SpotsAppDeps {
  /** the release's source once one is in use */
  dataSource: Parameters<typeof refreshSpot>[2] | null;
  weather: Parameters<typeof refreshSpot>[1];
  feed: Parameters<typeof refreshSpot>[3];
  hydat: NonNullable<Parameters<typeof refreshSpot>[4]>["hydat"];
  /** the device's word on being online (the Updates log's simulated offline included) */
  online: () => boolean;
}
export type SpotsApp = Pick<ShellProps, "spots" | "photos" | "refreshing" | "refreshNone" | "spotsError" | "spotsReady" | "onSaveSpot" | "onPatchSpot" | "onDeleteSpot" | "onRefreshSpots" | "onDayFlow">;
export declare function useSpotsApp(deps: SpotsAppDeps): SpotsApp;
