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
import { Image, ScrollView, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { WebSpotsNotice, webSpotsNotice } from "./WebSpotsNotice";
import { SPOTS_LIST_WORDS, SPOTS_MENU } from "@app/core";
import type { PhotoStore } from "@app/data/spots";
import { usePhotoUris, type SpotsMenuRow, type SpotsMenuVM } from "@app/ui";
import { Icon } from "./icons";
import { TYPE } from "./type";
import { GUTTER, type Palette } from "./theme";
import { hitProps } from "./regs/hit";
import { CoachSpot } from "./CoachMarks";
import { arrowFocusProps } from "./arrowFocus";

export function SpotsScreen({ palette, vm, onOpen, onShow, onAdd, onRefresh, refreshing, photoStore, backupLine, contact, onReport }: {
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
}) {
  // (T302) the web keeps no spots: they live in the phone app, said in the list's place (spots saved here earlier stay, unshown)
  if (webSpotsNotice()) return <WebSpotsNotice palette={palette} contact={contact ?? null} {...(onReport ? { onReport } : {})} />;
  return (
    <View testID="spots-screen" style={{ flex: 1, backgroundColor: palette.card }}>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 16, paddingBottom: 12, flexDirection: "row", alignItems: "center",
                     gap: 12, borderBottomWidth: 1.5, borderBottomColor: palette.ink }}>
        <Text accessibilityRole="header" style={{ ...TYPE.screen, color: palette.ink, flex: 1 }}>{vm.title}</Text>
        {/* (T819 item 11) ADD, ALWAYS IN SIGHT: a square in the header; (T1315) it opens the add page and moves no row of the
            list (with no spots yet the empty page's own button is the same one) */}
        {vm.add !== null && (
          <CoachSpot k="spots:pick">
          <Pressable {...hitProps({ w: 44, h: 44 })} onPress={onAdd} accessibilityRole="button"
                     accessibilityLabel={vm.add.a11yLabel} testID="spots-add"
                     style={({ pressed }) => ({ minWidth: 44, height: 44, paddingHorizontal: 12, flexDirection: "row",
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
        {vm.empty && <EmptyState palette={palette} title={vm.empty.title} body={vm.empty.body} />}
        {vm.stale !== null && onRefresh && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16,
                         backgroundColor: palette.tint }}>
            <Text testID="spots-stale" style={{ ...TYPE.small, flex: 1, color: palette.sub }}>{vm.stale}</Text>
            <Button palette={palette} kind="small" label={SPOTS_MENU.refresh} a11yLabel={SPOTS_MENU.refreshLabel} onPress={onRefresh} busy={refreshing} />
          </View>
        )}
        {vm.rows.map((r) => (
          <SpotRow key={r.id} row={r} palette={palette} photoStore={photoStore}
                   onOpen={() => onOpen(r.id)} onShow={() => onShow(r.id)} />
        ))}
        {backupLine && vm.rows.length > 0 ? (
          <Text testID="spots-backup" style={{ ...TYPE.small, fontSize: 12, color: palette.sub, paddingHorizontal: 20,
                                               paddingTop: 10, paddingBottom: 6 }}>{backupLine}</Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

function SpotRow({ row, palette, onOpen, onShow, photoStore }: {
  row: SpotsMenuRow; palette: Palette; onOpen: () => void; onShow: () => void;
  photoStore?: Pick<PhotoStore, "uri">;
  /** (T732) What the phone's backup holds (core `backupLine`): said under the list, so nothing is left out silently. */
  backupLine?: string | null;
}) {
  const first = row.photo === null ? [] : [row.photo];
  const thumb = usePhotoUris(photoStore, first).get(row.photo ?? "") ?? null;
  return (
    <View style={{ flexDirection: "row", alignItems: "stretch", borderTopWidth: 1, borderTopColor: palette.line }}>
      <Pressable {...hitProps({ w: 200, h: 46 })} onPress={onOpen} accessibilityRole="button" accessibilityLabel={row.title}
                 style={({ pressed }) => ({
                   flex: 1, flexDirection: "row", gap: 13, paddingVertical: 13, paddingLeft: 20, paddingRight: 8,
                   alignItems: "flex-start", backgroundColor: pressed ? palette.wash : palette.card,
                 })}>
        <View style={{ width: 48, height: 48, borderRadius: palette.r.box, backgroundColor: palette.tint,
                       overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
          {thumb ? (
            <Image source={{ uri: thumb }} style={{ width: "100%", height: "100%" }}
                   resizeMode="cover" accessibilityLabel="" />
          ) : (
            <Text style={{ ...TYPE.micro, fontSize: 9, fontWeight: "700", letterSpacing: 0.6,
                           color: palette.faint }}>{SPOTS_LIST_WORDS.noPhoto}</Text>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ ...TYPE.name, fontSize: 17, color: palette.ink }} numberOfLines={1}>{row.title}</Text>
          {/* The reading is what it WAS, not what it is. A spot is a record of a day. */}
          <Text testID={`spot-row-${row.id}`}
                style={{ ...TYPE.small, fontSize: 12, lineHeight: 17, color: palette.sub, marginTop: 3 }}>
            {row.lines}
          </Text>
        </View>
      </Pressable>
      <Pressable {...hitProps({ w: 64, h: 46 })} onPress={onShow} accessibilityRole="button" accessibilityLabel={row.showLabel}
                 style={({ pressed }) => ({
                   width: 64, alignItems: "center", justifyContent: "center", gap: 3,
                   borderLeftWidth: 1, borderLeftColor: palette.line,
                   backgroundColor: pressed ? palette.wash : palette.card,
                 })}>
        <Icon name="map" colour={palette.accent} size={18} />
        <Text style={{ ...TYPE.micro, fontSize: 11, fontWeight: "600", color: palette.accent }}>
          {SPOTS_MENU.show}
        </Text>
      </Pressable>
    </View>
  );
}
