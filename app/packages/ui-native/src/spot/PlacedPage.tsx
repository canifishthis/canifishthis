/**
 * (T1838) THE SPOTS AT ONE PLACE: what a tap on the map's "2 spots at this place" mark opens. Back to the Spots list, the count as the title,
 * and the list's rows, whatever folder each spot is in. No ⋯: a place is not a folder. Words and presses are the host's (`@app/ui` `placedSpots`).
 */
import { View } from "react-native";
import { SPOT_FOLDER_WORDS } from "@app/core";
import type { PhotoStore } from "@app/data/spots";
import { useBackLayer, type PlacedSpotsVM } from "@app/ui";
import { Icon } from "../icons";
import { SpotRow } from "../SpotRow";
import { Text } from "../Text";
import type { Palette } from "../theme";
import { usePageName } from "../useSay";
import { TYPE } from "../type";
import { FrameRows, PageFrame } from "./PageFrame";

export function PlacedPage({ palette, page, onBack, onOpen, onShow, photoStore }: {
  palette: Palette; page: PlacedSpotsVM; onBack: () => void;
  onOpen: (id: string) => void; onShow: (id: string) => void; photoStore?: Pick<PhotoStore, "uri">;
}) {
  // the page is the rail's state, not a route: system back closes it to the list, as it does a folder's page
  useBackLayer(true, onBack);
  const heading = usePageName(page.title);
  return (
    <View testID="placed-page" style={{ flex: 1, backgroundColor: palette.card }}>
      <PageFrame palette={palette} back={{ text: SPOT_FOLDER_WORDS.back, onPress: onBack }} editing={false} editLabel="" onCancel={() => {}}
                 moreLabel="" error={null} saveLabel="" bars={[]} ask={null}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Icon name="spots" colour={palette.accent} size={24} />
          <Text ref={heading} accessibilityRole="header" testID="placed-title" style={{ ...TYPE.screen, color: palette.ink, flex: 1, minWidth: 0 }}>{page.title}</Text>
        </View>
        <FrameRows>
          {page.rows.map((r) => (
            <SpotRow key={r.id} row={r} palette={palette} photoStore={photoStore} onOpen={() => onOpen(r.id)} onShow={() => onShow(r.id)} />
          ))}
        </FrameRows>
      </PageFrame>
    </View>
  );
}
