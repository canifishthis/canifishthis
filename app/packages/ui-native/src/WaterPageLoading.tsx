/**
 * (T910) THE WATER'S REGULATIONS PAGE WHILE ITS CODE COMES (the web loads the page later: `part` in shell/WaterModeHost):
 * the face WaterScreen draws while its water's sheet comes — the water frame (the view strip, the name row still to
 * come) and the spinner in the body — so the two waits look the same and neither is an empty box
 * (`WaterPageLoading.test.tsx` renders both and holds them equal). No `onBack`: in the app the frame's back is the
 * Shell's (`WaterViewsContext`), as it is for the page itself.
 *
 * (T1929) Every page of a water waits like this (`WaterPartLoading`: Conditions, Facts, Map), with the water's name once it is known, and so
 * does a tapped water that is still being looked up (`shell/WaterOpening.tsx`). `trouble`: `part`'s line with "Try again".
 */
import { useUnits, useWater } from "@app/ui";
import { WATER_SCREEN_WORDS } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import type { ReactElement } from "react";
import { View } from "react-native";
import { useKeptTab } from "./keptTab";
import { LoadingState } from "./LoadingState";
import { RegsWaiting } from "./regs/NetWaiting";
import { WaterFrame, WaterTitle } from "./WaterFrame";
import type { Face } from "./Faces";
import type { PartWait } from "./part";
import type { Palette } from "./theme";

export function WaterPageLoading({ palette, face = "regulations", name = null, kept = null, trouble = null, failed = false }:
    { palette: Palette; face?: Face; name?: string | null; /** (T1152) the tab the page came with, in place of the loading sign */ kept?: ReactElement | null } & Partial<PartWait>) {
  return (
    <WaterFrame palette={palette} face={face} name={name} title={<WaterTitle name={name} palette={palette} />}>
      {failed ? trouble : kept ? <>{kept}<RegsWaiting palette={palette} />{trouble}</> : <LoadingState palette={palette} size={110} label={WATER_SCREEN_WORDS.loading}
                    style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <RegsWaiting palette={palette} />
        {trouble}
      </LoadingState>}
    </WaterFrame>
  );
}

/** (T1929) The Conditions, Facts or Map page of a water while its code comes. */
export function WaterPartLoading({ face, source, item, palette, desk, part, tapSid, ...wait }: { face: Face; source: WaterSource; item: ItemId | null; palette: Palette; desk?: { readonly side: "facts" | "map" };
    /** the reach asked for: none is the one the page opens on */ part?: number | null; tapSid?: SectionId | null } & PartWait) {
  const sheet = useWater(source, item), units = useUnits();
  const came = useKeptTab(face === "info" ? "info" : "conditions", face === "info" || face === "conditions" ? item : null, palette, units, { side: desk?.side, reach: { section: null, asked: part != null || tapSid != null } });
  return <WaterPageLoading palette={palette} face={face} name={sheet.state === "ready" ? sheet.value?.name ?? null : null}
                           kept={came} {...wait} />;
}

/** (T1929) A tab of its own (More, Spots) while its code comes. */
export function TabLoading({ palette, trouble, failed }: { palette: Palette } & PartWait) {
  return (
    <View testID="tab-loading" style={{ flex: 1, backgroundColor: palette.card }}>
      {failed ? trouble : <LoadingState palette={palette} size={110} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>{trouble}</LoadingState>}
    </View>
  );
}
