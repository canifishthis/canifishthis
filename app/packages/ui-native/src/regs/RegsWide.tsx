/**
 * T45 — THE REGULATIONS VIEW ON A WIDE SCREEN: the pieces `RegsScreen` arranges when the layout class (@app/ui
 * `useLayoutClass`) is not a phone. A phone draws none of them (the design, golden parity).
 *
 *   tablet (≥ 900)                              desktop (≥ 1280)
 *   ┌ frame column (WATER_FRAME, 1280 max) ┐    ┌ frame column ─────────────────────────────────┐
 *   │ name row · date · Map                │    │ name row · Map                                │
 *   │ place · the four tabs                │    │ place                                         │
 *   │     ┌ reading column ┐               │    │ ┌ side ──────┐    ┌ reading column ┐         │
 *   │     │ the page        │               │    │ │ date pill  │    │ the page       │         │
 *   │     │                 │               │    │ │ sections   │    │ (one scroll)   │         │
 *   │     └─────────────────┘               │    │ │            │    └────────────────┘         │
 *   └──────────────────────────────────────┘    │ └────────────┘                                │
 *                                                └───────────────────────────────────────────────┘
 *
 * THE READING COLUMN is a measure INSIDE the view, not the frame's: the frame (T44) still owns the gutters, the 1280
 * column and the header, so the back, the strip, the name row and the content's left edge (the place label, the side
 * column) stay where the Conditions and Map views have them. Only the page's own lines are held to about 70 characters
 * (REGS_WIDE.measure), centred in the room the page has.
 *
 * No words and no logic: the date pill and the section list are the header's and the tab store's. (T810 cutover, owner
 * 2026-11-17 23:29 "Remove it (Recommended)") The pin bar, over the column and in the side, is gone.
 */
import { useSyncExternalStore } from "react";
import { View } from "react-native";
import { WORDS, type HeaderVM, type SunDay, type Tab } from "@app/core";
import { hitProps } from "./hit";
import { useCoachTarget } from "../CoachMarks";
import type { LayoutClass } from "@app/ui";
import { REGS_WIDE, SPACE, type Palette } from "../theme";
import { WaterInset } from "../WaterFrame";
import type { TabStore } from "./tabStore";
import { DatePill, SunLine } from "./RegsHeader";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { TYPE } from "../type";

/**
 * The page's lines held to the reading measure, centred; a phone: the whole width. (T1630) One view at every width, plain on a phone, so a
 * window that changes class keeps what the reader opened on the page; its testID too, by which tools/seo matches the three layouts.
 */
export function ReadingColumn({ layout, testID, children }: { layout: LayoutClass; testID?: string; children: React.ReactNode }) {
  return <View testID={testID} style={layout !== "phone" ? { width: "100%", maxWidth: REGS_WIDE.measure, alignSelf: "center" } : undefined}>{children}</View>;
}

/**
 * The desktop side column, at the frame's left (its words at the frame's gutter, where the Conditions view's start):
 * the day control and the four sections as a list (a press scrolls the page to one; the one in view is marked) — what a
 * reader reaches for while reading, so the main column is just the page. Outside the page's
 * scroll, so it stays put while the page moves.
 */
/** the section rows are 44 px presses the side column wide */
const ROW_HIT = hitProps({ w: REGS_WIDE.side, h: 44 });

export function RegsSide({ header, store, palette, onDate, onTab, sun = null }: {
  header: HeaderVM; store: TabStore; palette: Palette; onDate: () => void; onTab: (t: Tab) => void;
  /** (T878) the picked day's sun at the water, under the date pill; null: the pill alone */
  sun?: SunDay | null;
}) {
  // (T1607 item 7, owner 2026-12-16 "C: sticky side nav") the day in its own block on top, then the sections as plain full-width rows, a bar at the
  // left of the one in view
  const selected = useSyncExternalStore(store.subscribe, store.getTab, store.getTab);
  const coach = useCoachTarget("regs:tabs");   // the first-run tour points at the sections
  return (
    <View testID="regs-side" style={{ width: REGS_WIDE.side, borderRightWidth: 1, borderRightColor: palette.line }}>
      <WaterInset style={{ paddingTop: 12, paddingBottom: 12, alignItems: "flex-start", marginBottom: 4, borderBottomWidth: 1, borderBottomColor: palette.line }}>
        <DatePill h={header} palette={palette} onDate={onDate} />
        {!!sun && <SunLine sun={sun} palette={palette} align="start" />}
      </WaterInset>
      <WaterInset style={{ paddingBottom: 12 }}>
        <View ref={coach} collapsable={false} accessibilityRole="tablist" accessibilityLabel={WORDS.TABS_LABEL} aria-orientation="vertical" testID="regs-section-list">
          {header.tabs.map((t) => {
            const on = t.tab === selected;
            return (
              <Pressable key={t.tab} accessibilityRole="tab" aria-selected={on} accessibilityLabel={t.label} onPress={() => onTab(t.tab)} {...ROW_HIT}
                         style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: SPACE.s3, borderLeftWidth: 4, borderLeftColor: on ? palette.ink : "transparent",
                                  backgroundColor: on ? palette.tint : "transparent" }}>
                <Text style={{ ...TYPE.bodyStrong, color: on ? palette.ink : palette.sub }}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </WaterInset>
    </View>
  );
}
