/**
 * THE SPOTS TAB (T48, owner 2026-10-22: a tab again, after a spell as the map rail's menu): your saved spots, the map
 * sent to one ("Show" — the Map tab, framed on it), one opened, and the two ways to add one (owner 2026-10-22: At my
 * location, Pick on the map). What it says is `@app/ui` `spotsMenu`. The long press on either map stays, and every way of adding ends in the ONE capture flow (route `addSpot`).
 *
 * Spots are THE ONLY USER-AUTHORED DATA IN THE APP, and a spot is STANDALONE: a location, a title, notes and
 * photographs, not an annotation on a waterbody. A pin on an unnamed lake is the normal case (97.6% of BC's water carries
 * no registry item), so such a row looks like any other.
 *
 * A tab root, not a surface: back from it is the Map tab (the route's tab rule); a spot opened from it is the route's too.
 */
import { ErrorState } from "./ErrorState";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { SPOTS_MENU } from "@app/core";
import type { PhotoStore } from "@app/data/spots";
import type { FolderBook, FolderPageVM, PlacedSpotsVM, SpotsMenuVM } from "@app/ui";
import { Icon } from "./icons";
import { TYPE } from "./type";
import { SectionHead } from "./SectionHead";
import { GUTTER, type Palette } from "./theme";
import { hitProps } from "./regs/hit";
import { CoachSpot } from "./CoachMarks";
import { arrowFocusProps } from "./arrowFocus";
import { SpotRow } from "./SpotRow";
import { FolderPage } from "./spot/FolderPage";
import { FolderPick } from "./spot/FolderPick";
import { PlacedPage } from "./spot/PlacedPage";
import { useGiveBack } from "./useSay";
import { FolderNameForm, FolderRowView } from "./spot/FolderParts";

export function SpotsScreen({ palette, vm, onOpen, onShow, onAdd, onRefresh, refreshing, photoStore, backupLine, contact, onReport, book, page, placed, onLeavePlaced }: {
  /** (T901) the web notice's "Join the test": the contact address, or the Report form */
  contact?: string | null; onReport?: (ask: string) => void;
  palette: Palette; vm: SpotsMenuVM;
  onOpen: (id: string) => void;
  /** The Map tab, framed on the spot with its pin. */
  onShow: (id: string) => void;
  /** Add: the add page opens (its own page, not rows in this list) */
  onAdd: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** S1: where a spot's first photo is drawn from. Absent -> the row says NO PHOTO. */
  photoStore?: Pick<PhotoStore, "uri">;
  /** (T732) What the phone's backup holds (core `backupLine`): said under the list, so nothing is left out silently. */
  backupLine?: string | null;
  /** (T1334) the folders' book and the open folder's page (`folderPage`); absent: a plain list, no folders */
  book?: FolderBook | null; page?: FolderPageVM | null;
  /** (T1838) the spots at one place a map mark stands for, and back from them to the list; absent or null: the list or a folder */
  placed?: PlacedSpotsVM | null; onLeavePlaced?: () => void;
}) {
  useGiveBack(!!(placed || (book && page)));   // (T2125) back from a folder: on its row
  if (placed && onLeavePlaced)
    return (
      <View testID="spots-screen" style={{ flex: 1, backgroundColor: palette.card }}>
        <PlacedPage palette={palette} page={placed} onBack={onLeavePlaced} onOpen={onOpen} onShow={onShow} photoStore={photoStore} />
      </View>
    );
  return <SpotsBody palette={palette} vm={vm} onOpen={onOpen} onShow={onShow} onAdd={onAdd} onRefresh={onRefresh} refreshing={refreshing}
                    photoStore={photoStore} backupLine={backupLine} book={book ?? null} page={page ?? null} />;
}

function SpotsBody({ palette, vm, onOpen, onShow, onAdd, onRefresh, refreshing, photoStore, backupLine, book, page }: {
  palette: Palette; vm: SpotsMenuVM; onOpen: (id: string) => void; onShow: (id: string) => void; onAdd: () => void;
  onRefresh?: () => void; refreshing?: boolean; photoStore?: Pick<PhotoStore, "uri">; backupLine?: string | null;
  book: FolderBook | null; page: FolderPageVM | null;
}) {
  // the one overlay of the list: the new folder's name, or the folder picker of a spot (long press)
  const [layer, setLayer] = useState<"new" | { move: string; from: string | null } | null>(null);
  const pickFolder = layer !== null && layer !== "new" ? layer : null;
  const picker = book && pickFolder && (
    <FolderPick palette={palette} folders={book.folders} current={pickFolder.from} onCancel={() => setLayer(null)}
                onPick={(id) => { setLayer(null); void book.move([pickFolder.move], id); }} />
  );
  if (book && page)
    return (
      <View testID="spots-screen" style={{ flex: 1, backgroundColor: palette.card }}>
        <FolderPage palette={palette} page={page} said={book.said} photoStore={photoStore}
                    onBack={() => book.openFolder(null)} onOpen={onOpen} onShow={onShow}
                    onMoveSpot={(id) => setLayer({ move: id, from: page.id })}
                    onRename={(n) => book.rename(page.id, n)}
                    onMoveIn={(ids) => void book.move(ids, page.id)}
                    onDelete={() => { book.openFolder(null); void book.remove(page.id); }} />
        {picker}
      </View>
    );
  return (
    <View testID="spots-screen" style={{ flex: 1, backgroundColor: palette.card }}>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 16, paddingBottom: 12, flexDirection: "row", alignItems: "center",
                     flexWrap: "wrap", gap: 12, borderBottomWidth: 1.5, borderBottomColor: palette.ink }}>
        <Text accessibilityRole="header" style={{ ...TYPE.screen, color: palette.ink, flexGrow: 1, flexShrink: 0, maxWidth: "100%" }}>{vm.title}</Text>
        {/* (T1418: at the largest text the row wraps, so the button drops under the title; its height grows with its label) (T819 item 11) ADD, ALWAYS IN SIGHT: a square in the header; (T1315) it opens the add page and moves no row of the
            list (with no spots yet the empty page's own button is the same one) */}
        {vm.add !== null && (
          <CoachSpot k="spots:pick">
          <Pressable {...hitProps({ w: 44, h: 44 })} onPress={onAdd} accessibilityRole="button"
                     accessibilityLabel={vm.add.a11yLabel} testID="spots-add"
                     style={({ pressed }) => ({ minWidth: 44, minHeight: 44, paddingHorizontal: 12, flexDirection: "row",
                                                alignItems: "center", justifyContent: "center", gap: 6,
                                                borderWidth: 1.5, borderColor: palette.ink, borderRadius: palette.r.box,
                                                backgroundColor: pressed ? palette.wash : palette.card })}>
            <Icon name="spots" colour={palette.accent} size={16} />
            <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{vm.add.label}</Text>
          </Pressable>
          </CoachSpot>
        )}
      </View>
      <ScrollView {...arrowFocusProps()}>
        {vm.error !== null && (
          <ErrorState palette={palette} size="body" message={vm.error} style={{ padding: 20 }} />
        )}
        {book?.error && <ErrorState palette={palette} size="body" message={book.error} style={{ padding: 20 }} />}
        {book?.said && <ErrorState palette={palette} size="body" message={book.said} style={{ padding: 20 }} />}
        {vm.stale !== null && onRefresh && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16,
                         backgroundColor: palette.tint }}>
            <Text testID="spots-stale" style={{ ...TYPE.small, flex: 1, color: palette.sub }}>{vm.stale}</Text>
            <Button palette={palette} kind="small" label={SPOTS_MENU.refresh} a11yLabel={SPOTS_MENU.refreshLabel} onPress={onRefresh} busy={refreshing} />
          </View>
        )}
        {vm.folders && (
          <View testID="spots-folders">
            <View style={SECTION}><SectionHead palette={palette}>{vm.folders.heading}</SectionHead></View>
            {vm.folders.rows.map((f) => <FolderRowView key={f.id} row={f} palette={palette} onOpen={() => book?.openFolder(f.id)} />)}
            <Pressable {...hitProps({ w: 200, h: 48 })} onPress={() => setLayer("new")} accessibilityRole="button"
                       accessibilityLabel={vm.folders.newFolder.a11yLabel} testID="folder-new"
                       style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: GUTTER,
                                borderTopWidth: 1, borderTopColor: palette.line }}>
              <Icon name="plus" colour={palette.accent} size={20} />
              <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{vm.folders.newFolder.label}</Text>
            </Pressable>
            {vm.folders.looseHeading && (
              <View style={{ ...SECTION, paddingTop: 24 }}><SectionHead palette={palette} testID="spots-loose-heading">{vm.folders.looseHeading}</SectionHead></View>
            )}
          </View>
        )}
        {vm.empty && <EmptyState palette={palette} title={vm.empty.title} body={vm.empty.body} />}
        {vm.rows.map((r) => (
          <SpotRow key={r.id} row={r} palette={palette} photoStore={photoStore}
                   onOpen={() => onOpen(r.id)} onShow={() => onShow(r.id)}
                   {...(book && vm.folders ? { onMove: () => setLayer({ move: r.id, from: null }) } : {})} />
        ))}
        {backupLine && vm.count > 0 ? (
          <Text testID="spots-backup" style={{ ...TYPE.caption, color: palette.sub, paddingHorizontal: 20,
                                               paddingTop: 10, paddingBottom: 6 }}>{backupLine}</Text>
        ) : null}
      </ScrollView>
      {layer === "new" && book && (
        <FolderNameForm palette={palette} initial={null} onCancel={() => setLayer(null)}
                        onSave={async (n) => { const why = await book.create(n); if (why === null) setLayer(null); return why; }} />
      )}
      {picker}
    </View>
  );
}

const SECTION = { paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 8 } as const;
