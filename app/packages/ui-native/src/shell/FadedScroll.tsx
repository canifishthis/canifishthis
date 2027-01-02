import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SPACE, type Palette } from "../theme";

/** (T2122) the fade's steps down to the card's edge: the card's own colour over the last line, thicker and thicker */
const FADE = [0.25, 0.5, 0.75, 0.9] as const;

/** (T2122) whether a line or more stands below what the card shows, `at` px down its rows */
export const moreBelow = (rows: number, seen: number, at: number): boolean => seen > 0 && rows - seen - at > SPACE.s3;

/** (T2122, the owner's yes to ui-g-tidy 2026-12-28) What is opened over a map's card, scrolling: while more stands below, the last line fades, which says so. */
export function FadedScroll({ palette, children }: { palette: Palette; children: ReactNode }) {
  const [all, setAll] = useState(0), [seen, setSeen] = useState(0), [at, setAt] = useState(0);
  return (
    <View style={{ flexShrink: 1 }}>
      <ScrollView testID="map-key-scroll" scrollEventThrottle={32} onScroll={(e) => setAt(e.nativeEvent.contentOffset.y)}
                  onLayout={(e) => setSeen(e.nativeEvent.layout.height)} onContentSizeChange={(_w, h) => setAll(h)}
                  style={{ flexGrow: 0, flexShrink: 1 }}>
        {children}
      </ScrollView>
      {moreBelow(all, seen, at) && (
        <View testID="map-key-more" aria-hidden pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          {FADE.map((opacity) => <View key={opacity} style={{ height: SPACE.s2, backgroundColor: palette.card, opacity }} />)}
        </View>
      )}
    </View>
  );
}
