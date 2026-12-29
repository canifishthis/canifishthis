/**
 * (T1334) A FOLDER'S PAGE: back to the Spots list, the folder's name and count, its spots (the list's rows), and a ⋯ menu with
 * Rename / Move spots in / Delete. Delete asks first and says its spots go to "Not in a folder" (none is deleted). An empty folder
 * says how to fill it. Words and presses are the host's (`@app/ui` `folderPage`, `useFolderBook`); this decides nothing.
 */
import { useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { SPOT_FOLDER_WORDS as W } from "@app/core";
import type { PhotoStore } from "@app/data/spots";
import { useBackLayer, type FolderPageVM } from "@app/ui";
import { Icon } from "../icons";
import { TYPE } from "../type";
import type { Palette } from "../theme";
import { usePageName } from "../useSay";
import { FrameRows, PageFrame } from "./PageFrame";
import { SpotMenu, type MenuRow } from "./SpotMenu";
import { FolderConfirm, FolderNameForm, MoveInPick } from "./FolderParts";
import { SpotRow } from "../SpotRow";

export function FolderPage({ palette, page, said, onBack, onOpen, onShow, onMoveSpot, onRename, onMoveIn, onDelete, photoStore }: {
  palette: Palette; page: FolderPageVM;
  /** the last change that could not be saved */
  said: string | null;
  onBack: () => void;
  onOpen: (id: string) => void; onShow: (id: string) => void;
  /** long press on a spot: the folder picker for it */
  onMoveSpot: (id: string) => void;
  onRename: (name: string) => Promise<string | null>;
  onMoveIn: (ids: string[]) => void;
  onDelete: () => void;
  photoStore?: Pick<PhotoStore, "uri">;
}) {
  const [menu, setMenu] = useState(false);
  const [layer, setLayer] = useState<"rename" | "moveIn" | "delete" | null>(null);
  // the open folder is the shell's state, not a route: system back must close it to the list (its menu, form, pick and
  // question register their own layers above this one, so back closes those first)
  useBackLayer(true, onBack);
  const heading = usePageName(page.title);
  const rows: MenuRow[] = [
    { key: "rename", label: W.rename, onPress: () => setLayer("rename") },
    { key: "move-in", label: W.moveIn, onPress: () => setLayer("moveIn") },
    { key: "delete", label: W.delete, detail: page.deleteDetail, danger: true, onPress: () => setLayer("delete") },
  ];
  return (
    <View testID="folder-page" style={{ flex: 1, backgroundColor: palette.card }}>
      <PageFrame palette={palette} back={{ text: W.back, onPress: onBack }} editing={false} editLabel="" onCancel={() => {}}
                 onMore={() => setMenu(true)} moreLabel={W.more} error={said} saveLabel="" bars={[]}
                 ask={layer === "delete" && (
                   <FolderConfirm palette={palette} title={page.confirm.title} detail={page.confirm.detail} onCancel={() => setLayer(null)}
                                  onConfirm={() => { setLayer(null); onDelete(); }} />
                 )}
                 covered={menu} overlay={<>
                   {menu && <SpotMenu palette={palette} rows={rows} onClose={() => setMenu(false)} />}
                   {layer === "rename" && (
                     <FolderNameForm palette={palette} initial={page.title}
                                     onSave={async (n) => { const why = await onRename(n); if (why === null) setLayer(null); return why; }}
                                     onCancel={() => setLayer(null)} />
                   )}
                   {layer === "moveIn" && (
                     <MoveInPick palette={palette} choices={page.choices} onCancel={() => setLayer(null)}
                                 onMove={(ids) => { setLayer(null); onMoveIn(ids); }} />
                   )}
                 </>}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Icon name="folder" colour={palette.accent} size={24} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text ref={heading} accessibilityRole="header" testID="folder-title" style={{ ...TYPE.screen, color: palette.ink }}>{page.title}</Text>
            <Text testID="folder-count" style={{ ...TYPE.small, color: palette.sub, marginTop: 2 }}>{page.countLine}</Text>
          </View>
        </View>
        {page.empty && (
          <View testID="folder-empty" style={{ gap: 4 }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{page.empty.title}</Text>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{page.empty.hint}</Text>
          </View>
        )}
        <FrameRows>
          {page.rows.map((r) => (
            <SpotRow key={r.id} row={r} palette={palette} photoStore={photoStore}
                     onOpen={() => onOpen(r.id)} onShow={() => onShow(r.id)} onMove={() => onMoveSpot(r.id)} />
          ))}
        </FrameRows>
      </PageFrame>
    </View>
  );
}
