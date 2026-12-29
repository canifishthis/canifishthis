/**
 * (T909) THE TOP BAR'S PARTS that the bar controls (`BarControls.native.tsx` / `.web.tsx`) and the Help page share with it:
 * the bar's measures, the bell's and the refresh button's pictures, the refresh button and the phone's pair of controls
 * (`PhoneBarControls`). They live apart from `TopBar.tsx` so the platform file does not import the bar that imports it.
 * `TopBar.tsx` re-exports the pictures and the measures.
 */
import type { ReactNode } from "react";
import { LoadingState } from "./LoadingState";
import { useCoachTarget } from "./CoachMarks";
import { View, useWindowDimensions } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { bellCount, type SyncVM } from "@app/core";
import { Icon } from "./icons";
import { SyncRing } from "./SyncRing";
import { LABEL_SCALE, TYPE } from "./type";
import { round, SPACE, type Palette } from "./theme";
import { hitProps } from "./regs/hit";
import type { BarControlsProps } from "./BarControls";

/** The bar's measures: inset from the screen's edges, the field, the slab under it, the sync slot and its dot. */
export const TOP_BAR = { top: 10, side: 14, field: 44, slab: 3, wide: 720, panel: 440, slot: 40, dot: 8,
                         /** (T231) the error badge, and the progress ring's box round the glyph */
                         badge: 15, ring: 26 } as const;

/**
 * (T2040) A ROUND MARK WITH A NUMBER OR A SIGN IN IT, on an icon's upper right: the bell's count, the refresh button's "!".
 * The words follow the reader's text size to `LABEL_SCALE` and the circle grows by as much, round the same middle, so what
 * it says always fits inside it. `size`, `top` and `right` are the measures at text size 1.
 * Not `LABEL_PROPS`: its one-line rule clips the line box (15 px) at the circle's inside (12 px).
 */
function CornerMark({ testID, label, size, top, right, fill, ink, edge, padding = 0 }: {
  testID: string; label: string; size: number; top: number; right: number; fill: string; ink: string; edge: string; padding?: number;
}) {
  const { fontScale } = useWindowDimensions();
  const box = Math.ceil(size * Math.min(Math.max(fontScale || 1, 1), LABEL_SCALE));
  const out = (box - size) / 2;
  return (
    <View testID={testID}
          style={{ position: "absolute", top: top - out, right: right - out, minWidth: box, height: box, paddingHorizontal: padding,
                   borderRadius: round(box), backgroundColor: fill, borderWidth: 1.5, borderColor: edge,
                   alignItems: "center", justifyContent: "center" }}>
      <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.metaBoldSmall, color: ink }}>{label}</Text>
    </View>
  );
}

/** The bell and its count, as the top bar draws them; exported so the Help page (T248) shows the same picture. */
export function BellGlyph({ palette, count }: { palette: Palette; count: number }) {
  return (
    <View importantForAccessibility="no-hide-descendants" aria-hidden>
      <Icon name="bell" colour={palette.sub} size={20} />
      {count > 0 && <CornerMark testID="inseason-count" label={bellCount(count)} size={16} top={-7} right={-9} padding={3}
                                fill={palette.attention} ink={palette.card} edge={palette.card} />}
    </View>
  );
}

/**
 * The sync icon: a hairline divides it from the field (it is a control, not part of what is typed); the dot sits on
 * the glyph's upper right, ringed in the card so it reads on the stroke. Needs-a-refresh is the one state that asks
 * for a look, so it alone is dotted — in `attention`, never a water-status colour (a red dot beside closed water reads
 * as "closed"); checking dims the glyph to `faint` while it turns.
 *
 * (T231) DOWNLOADING: a ring of progress round the glyph (`SyncRing`, accent on a `line` track) and the dot. DONE: the
 * glyph gives way to a check in the accent for a moment after a check the reader asked for. ERROR (owner 2026-10-28:
 * "ERROR badge (red)"): a badge in `closed` — the app's error red, as the failed-boot screen and a danger button use
 * it — with a "!" in `onAccent`, where the dot sits; the tap then opens what failed (the Shell's `SyncErrorSheet`).
 */
export function SyncButton({ palette, sync, onPress, bare = false, words }: {
  palette: Palette; sync: SyncVM; onPress?: () => void;
  /** (T300) the More tab's: the same button and states, a plain square with no field edge, and not the tour's target */
  bare?: boolean;
  /** (T2123) More's: the words beside the icon, part of the same button */
  words?: string;
}) {
  const target = useCoachTarget("sync");   // (T257) the first-run tour points at it
  return (
    <Pressable {...hitProps({ w: TOP_BAR.slot + 4, h: TOP_BAR.field })} ref={bare ? undefined : target} testID={bare ? "more-sync-button" : "sync-button"} onPress={onPress} disabled={sync.kind === "checking"}
               accessibilityRole="button" accessibilityLabel={sync.label} accessibilityHint={sync.hint}
               aria-busy={sync.kind === "checking" || sync.kind === "downloading"}
               style={({ pressed }) => ({ ...(words ? { flex: 1, flexDirection: "row", gap: SPACE.s2, paddingLeft: (TOP_BAR.slot + 4 - TOP_BAR.ring) / 2 } : { width: TOP_BAR.slot + 4, justifyContent: "center" }),
                                          alignSelf: "stretch", alignItems: "center", borderLeftWidth: bare ? 0 : 1, borderLeftColor: palette.line,
                                          ...(bare ? { minHeight: TOP_BAR.field, borderRadius: palette.r.chip } : {}),
                                          backgroundColor: pressed ? palette.wash : "transparent" })}>
      <SyncGlyph palette={palette} sync={sync} />
      {words && <Text testID="more-sync-label" style={{ ...TYPE.small, color: palette.sub, flex: 1 }}>{words}</Text>}
    </Pressable>
  );
}

/**
 * THE SYNC ICON'S PICTURE, in each state. Exported so the Help page (T248) draws the very glyph the button wears — a
 * state added here is drawn there, and a help picture cannot drift from the icon.
 */
export function SyncGlyph({ palette, sync }: { palette: Palette; sync: SyncVM }) {
  const D = TOP_BAR.dot, B = TOP_BAR.badge, R = TOP_BAR.ring;
  const dotted = sync.kind === "stale" || sync.kind === "downloading";
  return (
    <View importantForAccessibility="no-hide-descendants" aria-hidden
          style={{ width: R, height: R, alignItems: "center", justifyContent: "center" }}>
      {sync.kind === "downloading" && (
        <View style={{ position: "absolute", top: 0, left: 0 }}>
          <SyncRing progress={sync.progress ?? 0} size={R} track={palette.line} colour={palette.accent} />
        </View>
      )}
      {sync.kind === "checking" && (
        // CHECKING (T257): the app's one spinner, the fish, circling the glyph — through the one delayed show, so a quick
        // check never flashes it (still, under reduced motion)
        <View testID="sync-checking" style={{ position: "absolute", top: 0, left: 0 }}>
          <LoadingState palette={palette} size={R} colour={palette.accent} />
        </View>
      )}
      {sync.kind === "done" ? (
        <View testID="sync-done"><Icon name="check" colour={palette.accent} size={20} /></View>
      ) : (
        <Icon name="sync" colour={sync.kind === "checking" ? palette.accent : palette.sub}
              size={sync.kind === "downloading" || sync.kind === "checking" ? 14 : 18} />
      )}
      {dotted && (
        <View testID="sync-dot"
              style={{ position: "absolute", top: -1, right: -2, width: D + 3, height: D + 3, borderRadius: round(D + 3),
                       backgroundColor: palette.card, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: D, height: D, borderRadius: round(D), backgroundColor: palette.attention }} />
        </View>
      )}
      {sync.kind === "error" && (
        <CornerMark testID="sync-error" label="!" size={B} top={-4} right={-6} fill={palette.closed} ink={palette.onAccent} edge={palette.card} />
      )}
    </View>
  );
}

/**
 * (T230) THE BELL: the provincial in-season changes not placed on the map yet, the updates that failed and the data
 * update's state — a bell with their count, in `attention` (never a water-status colour); its tap opens the notice.
 * (owner 2026-10-29) ALWAYS DRAWN beside the sync button: with nothing pending it has no badge and opens "No notifications".
 */
function NoticeButton({ palette, count, label, onPress }: { palette: Palette; count: number; label: string; onPress: () => void }) {
  const target = useCoachTarget("bell");   // (T257) the first-run tour points at it
  return (
    <Pressable {...hitProps({ w: TOP_BAR.slot + 4, h: TOP_BAR.field })} ref={target} testID="inseason-bell" onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
               style={({ pressed }) => ({ width: TOP_BAR.slot + 4, alignSelf: "stretch", alignItems: "center",
                                          justifyContent: "center", borderLeftWidth: 1, borderLeftColor: palette.line,
                                          backgroundColor: pressed ? palette.wash : "transparent" })}>
      <BellGlyph palette={palette} count={count} />
    </Pressable>
  );
}

/**
 * (T909) THE PHONE'S BAR CONTROLS: the bell and the refresh button at the field's right end. `BarControls.native.tsx` is
 * this; `BarControls.web.tsx` draws it only in a store-shots build (T319), which photographs the phone's screens.
 */
export function PhoneBarControls({ palette, notices, sync, onSync }: BarControlsProps): ReactNode {
  return (
    <>
      {notices && <NoticeButton palette={palette} count={notices.count} label={notices.label} onPress={notices.onPress} />}
      {sync && <SyncButton palette={palette} sync={sync} onPress={onSync} />}
    </>
  );
}
