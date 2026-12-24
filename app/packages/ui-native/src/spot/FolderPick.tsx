/** (T1317) MOVE TO FOLDER: the folders to choose from, and "Not in a folder", over the spot page. The current one is marked. */
import { ScrollView, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { FOLDER_WORDS, SPOT_PAGE_WORDS } from "@app/core";
import { useBackLayer } from "@app/ui";
import type { Folder } from "@app/data/spots";
import { TYPE } from "../type";
import type { Palette } from "../theme";
import { Icon } from "../icons";
import { Button } from "../Button";
import { hitProps } from "../regs/hit";

export function FolderPick({ palette, folders, current, onPick, onCancel }: {
  palette: Palette; folders: readonly Folder[]; current: string | null; onPick: (folder: string | null) => void; onCancel: () => void;
}) {
  useBackLayer(true, onCancel);
  const rows: { id: string | null; name: string }[] = [{ id: null, name: FOLDER_WORDS.none }, ...folders];
  return (
    <View testID="folder-pick" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, justifyContent: "center", padding: 18,
                                         backgroundColor: palette.wash }}>
      <View accessibilityRole="menu" accessibilityLabel={SPOT_PAGE_WORDS.folderPick.title}
            style={{ maxHeight: "90%", gap: 4, padding: 16, borderRadius: palette.r.box, borderWidth: 1, borderColor: palette.line2, backgroundColor: palette.card }}>
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink, paddingBottom: 6 }}>{SPOT_PAGE_WORDS.folderPick.title}</Text>
        {/* (T1731) many folders scroll inside the box: the last one and Cancel are always reachable */}
        <ScrollView style={{ flexGrow: 0 }}>
        {rows.map((r) => (
          <Pressable key={r.id ?? "none"} {...hitProps({ w: 280, h: 48 })} onPress={() => onPick(r.id)} accessibilityRole="menuitem"
                     aria-checked={r.id === current} testID={`folder-pick-${r.id ?? "none"}`}
                     style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ ...TYPE.body, flex: 1, color: palette.ink }}>{r.name}</Text>
            {r.id === current ? <Icon name="check" colour={palette.accent} size={20} /> : null}
          </Pressable>
        ))}
        </ScrollView>
        <Button palette={palette} kind="ghost" label={SPOT_PAGE_WORDS.folderPick.cancel} onPress={onCancel} />
      </View>
    </View>
  );
}
