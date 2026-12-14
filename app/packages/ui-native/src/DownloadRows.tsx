/**
 * (T1549) THE BELL'S DOWNLOAD ROWS: each satellite download going, waiting, saved or stopped, with its thin bar and its line
 * ("42% · 18 of 43 MB"). Presentational: the words are core's (`downloadRows`). Not tappable: nothing opens from a row.
 */
import type { DownloadsVM } from "@app/core/corridor-download";
import { View } from "react-native";
import { Text } from "./Text";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

export function DownloadRows({ vm, palette, header }: { vm: DownloadsVM; palette: Palette; header: boolean }) {
  return (
    <View testID="notice-downloads" style={{ gap: SPACE.s2 }}>
      {header && <Text accessibilityRole="header" style={{ ...TYPE.section, color: palette.sub }}>{vm.section}</Text>}
      {vm.rows.map((r) => {
        const tone = r.view === "failed" ? palette.closed : r.view === "done" ? palette.open : r.view === "waiting" ? palette.sub : palette.accent;
        return (
          <View key={r.id} testID="download-row" accessible accessibilityLabel={r.label}
                style={{ gap: SPACE.s1, padding: SPACE.s3, borderWidth: 1, borderColor: palette.line, borderLeftWidth: SPACE.s1, borderLeftColor: tone,
                         backgroundColor: palette.card }}>
            <Text style={{ ...TYPE.metaBold, color: palette.sub }}>{r.tag}</Text>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.water}</Text>
            {r.share !== null && (
              <View testID="download-row-bar" accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100}
                    aria-valuenow={Math.round(r.share * 100)} style={{ height: 6, backgroundColor: palette.line }}>
                <View style={{ width: `${Math.round(r.share * 100)}%`, height: 6, backgroundColor: tone }} />
              </View>
            )}
            <Text testID="download-row-line" style={{ ...TYPE.small, color: r.view === "failed" ? palette.closed : palette.ink }}>{r.line}</Text>
          </View>
        );
      })}
    </View>
  );
}
