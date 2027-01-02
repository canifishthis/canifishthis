/**
 * T35 — the Licence tab drawn from `LicenceVM` (prototype `licence()`): the "Licence" section — who is fishing (two
 * choices) and the answer's cards (T2205: the choices say who it is for, so the profile's label is not said again) — no source line (owner 2026-11-04: the licence sources sheet only
 * restated the items, so it and every way into it are removed).
 * On a closed day there is no VM (core: nothing is said under it, so no section). No logic.
 */
import { View } from "react-native";
import { WORDS, type LicenceVM, type Who } from "@app/core";
import { SPACE, type Palette } from "../theme";
import { LicenceAnswer } from "./LicenceAnswer";
import type { KeepActions } from "./LineText";
import { TabSection } from "./TabSection";
import type { FishImages } from "./types";
import { WhoSelector } from "./WhoSelector";

export function LicenceTab({ vm, who, palette, actions, onWho, images }: {
  vm: LicenceVM; who: Who; palette: Palette; actions: KeepActions; onWho: (w: Who) => void; images?: FishImages;
}) {
  return (
    <TabSection title={WORDS.TAB_LICENCE} palette={palette} testID="licence-tab">
      <WhoSelector vm={vm} who={who} palette={palette} onWho={onWho} actions={actions} />
      <View style={{ marginTop: SPACE.s4 }}>
        <LicenceAnswer blocks={vm.blocks} palette={palette} actions={actions} images={images} />
      </View>
    </TabSection>
  );
}
