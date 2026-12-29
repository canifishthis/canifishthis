/**
 * (T1317) THE ⋯ MENU of the spot page and of a visit's page: a card of rows under the header, each a name with a line of detail, over
 * a backdrop that closes it. The system back closes it first (a back layer). Rows are the page's; this decides nothing.
 */
import { View, type ViewInstance } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { SPOT_PAGE_WORDS } from "@app/core";
import { useBackLayer } from "@app/ui";
import { TYPE } from "../type";
import type { Palette } from "../theme";
import { hitProps } from "../regs/hit";
import { errorTone } from "@app/core";
import { toneColour } from "../tone";
import { useCappedScale } from "../textScale";
import { useReadFirst } from "../useSay";

export interface MenuRow { key: string; label: string; detail?: string; danger?: boolean; onPress: () => void }

export function SpotMenu({ palette, rows, onClose }: { palette: Palette; rows: readonly MenuRow[]; onClose: () => void }) {
  useBackLayer(true, onClose);
  const first = useReadFirst<ViewInstance>();   // (T2125) the page under it is out of reach (`PageFrame` `covered`)
  // (T1418, owner 2026-12-06 "a lot of menus sucks in larger text") the menu widens with the reader's text size (280 at
  // the default, as before), held inside the screen by its maxWidth, so its words keep their lines
  const width = Math.round(280 * useCappedScale());
  return (
    <View testID="page-menu" accessibilityViewIsModal style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
      <Pressable {...hitProps({ w: 300, h: 300 })} onPress={onClose} accessibilityRole="button" accessibilityLabel={SPOT_PAGE_WORDS.menu.close}
                 testID="page-menu-close" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
      <View accessibilityRole="menu" style={{ position: "absolute", top: 54, right: 14, width, maxWidth: "92%", borderRadius: palette.r.box,
                                              borderWidth: 1, borderColor: palette.line2, backgroundColor: palette.card }}>
        {rows.map((r, i) => (
          <Pressable key={r.key} ref={i === 0 ? first : undefined} {...hitProps({ w: 280, h: 52 })} onPress={() => { onClose(); r.onPress(); }} accessibilityRole="menuitem"
                     accessibilityLabel={r.detail ? `${r.label}. ${r.detail}` : r.label} testID={`menu-${r.key}`}
                     style={{ minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, justifyContent: "center", gap: 2,
                              borderTopWidth: i === 0 ? 0 : 1, borderTopColor: palette.line }}>
            <Text style={{ ...TYPE.bodyStrong, color: toneColour(palette, errorTone(!!r.danger, "ink")) }}>{r.label}</Text>
            {r.detail ? <Text style={{ ...TYPE.caption, color: palette.sub }}>{r.detail}</Text> : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}
