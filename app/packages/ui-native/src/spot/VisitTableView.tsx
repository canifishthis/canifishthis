/**
 * (T1317, owner 2026-11-30: "will start by showing the far right with hour before and after and now") THE ONE TABLE, drawn from
 * `visitTable` (core, from the visit's frozen record): a pinned column of row names, the days of the week before and then the hour
 * before / at / after scrolling sideways, OPENING scrolled to the far right (the hours), the visit's own hour highlighted. A cell the
 * record does not hold is drawn empty and is read aloud as "not recorded".
 */
import { useRef } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";
import { Text } from "../Text";
import { SPOT_PAGE_WORDS as W, type VisitTable } from "@app/core";
import { LABEL_PROPS, LABEL_SCALE, TYPE } from "../type";
import { useScaleUpTo } from "../textScale";
import type { Palette } from "../theme";

/** the row's name and its unit ("Pressure hPa", the longest, T1982) */
const NAME_W = 96;
const CELL_W = 56;
const ROW_H = 30;
/** (T1317 review) the cells grow with the system text size up to the app's label cap, and (T2033) so do the words in them: never cut */

export function VisitTableView({ table, palette }: { table: VisitTable; palette: Palette }) {
  const k = useScaleUpTo(LABEL_SCALE);
  const NAME = Math.round(NAME_W * k), CELL = Math.round(CELL_W * k), ROW = Math.round(ROW_H * k);
  const scroller = useRef<ScrollViewInstance | null>(null);
  const head = { ...TYPE.caption, textAlign: "center", color: palette.sub } as const;
  return (
    <View testID="visit-table" role="group" accessibilityLabel={W.visit.tableLabel} style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.line }}>
        {/* the pinned names */}
        <View style={{ width: NAME, borderRightWidth: 1, borderColor: palette.ink }}>
          <View style={{ height: ROW }} />
          {table.rows.map((r) => (
            <View key={r.key} style={{ height: ROW, justifyContent: "center" }}>
              <Text {...LABEL_PROPS} aria-hidden style={{ ...TYPE.small, color: palette.ink }}>
                {r.label}{" "}<Text {...LABEL_PROPS} style={{ ...TYPE.caption, color: palette.sub }}>{r.unit}</Text>
              </Text>
            </View>
          ))}
        </View>
        <ScrollView ref={(r) => { scroller.current = r; }} horizontal testID="visit-table-scroll" showsHorizontalScrollIndicator={false}
                    // OPEN ON THE HOURS: once the content is laid out, the far right
                    onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
          <View>
            <View style={{ flexDirection: "row", height: ROW, alignItems: "center" }}>
              {table.cols.map((c) => (
                <View key={c.key} style={{ width: CELL, height: ROW, justifyContent: "center",
                                           borderLeftWidth: c.group === "hour" && c.key === "before" ? 1 : 0, borderColor: palette.ink,
                                           backgroundColor: c.at ? palette.tint : "transparent" }}>
                  <Text {...LABEL_PROPS} aria-hidden style={{ ...head, fontWeight: c.at ? "700" : "400", color: c.at ? palette.ink : palette.sub }}>{c.head}</Text>
                </View>
              ))}
            </View>
            {table.rows.map((r) => (
              <View key={r.key} testID={`visit-table-row-${r.key}`} style={{ flexDirection: "row", height: ROW, alignItems: "center" }}>
                {r.cells.map((cell, i) => {
                  const c = table.cols[i]!;
                  return (
                    <View key={c.key} testID={`visit-cell-${r.key}-${c.key}`} accessible role="group" accessibilityLabel={r.said[i]}
                          style={{ width: CELL, height: ROW, justifyContent: "center",
                                   borderLeftWidth: c.group === "hour" && c.key === "before" ? 1 : 0, borderColor: palette.ink,
                                   backgroundColor: c.at ? palette.tint : "transparent" }}>
                      <Text {...LABEL_PROPS} aria-hidden style={{ ...TYPE.figure, fontSize: 13, textAlign: "center", color: cell === "" ? palette.faint : palette.ink }}>
                        {cell === "" ? "" : cell}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text aria-hidden style={{ ...TYPE.caption, color: palette.faint }}>{W.visit.tableFoot.before}</Text>
        <Text aria-hidden style={{ ...TYPE.caption, color: palette.faint }}>{W.visit.tableFoot.after}</Text>
      </View>
    </View>
  );
}
