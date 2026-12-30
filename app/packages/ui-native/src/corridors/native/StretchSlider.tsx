/**
 * (T2158, owner 2026-12-30: "always just be the full river and you slide the ends to change the size you download? Or we have a seperate km slider in
 * menu under map") THE RIVER AS A BAR under the map, its two ends slid: the same stretch the map's two rings hold (`MapStretch`), so either moves both.
 * A finger takes the end nearer to it and holds it to its release. Decides nothing: the km are core's (`moveRing`, `stepRing`).
 */
import { useRef, useState, type ComponentRef } from "react";
import { PanResponder, View } from "react-native";
import type { Stretch } from "@app/core/corridor-save";
import { BackExclusion } from "@app/map/back-exclusion";
import { MIN_HIT } from "../../regs/hit";
import { round, SPACE, type Palette } from "../../theme";

const THUMB = 26, CORE = 9, TRACK = 8;
/**
 * The bar's own margin, and how far in from its sides the ends stop, px. With the window's margin (12) a touch on the bar begins at 24 and an end stands 40 px from the screen's edge: clear of Android's back
 * swipe (30 dp) and of the iPhone's (`EDGE_BACK.zone`, 24), its middle clear of Android's widest (50 dp) too. A slide that began there closed the window.
 */
export const MARGIN = SPACE.s3, SIDE = SPACE.s4;
/** Two ends nearer than this on the bar cannot be told apart by a finger: which one it slides is told by the way it goes, px. */
const TOGETHER = 12;

/** One end: the map's ring, on the bar. A control of its own to a screen reader; a finger on it slides the bar. */
function Thumb({ i, left, label, value, palette, step }: { i: 0 | 1; left: number; label: string; value: string; palette: Palette; step: (i: 0 | 1, dir: 1 | -1) => void }) {
  return (
    <View testID={`corridor-slider-${i}`} accessible accessibilityRole="adjustable" accessibilityLabel={label}
          accessibilityValue={{ text: value }} accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) => step(i, e.nativeEvent.actionName === "increment" ? 1 : -1)}
          style={{ position: "absolute", left, width: THUMB, height: THUMB, borderRadius: round(THUMB), borderWidth: 3, borderColor: palette.ink,
                   backgroundColor: palette.card, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: CORE, height: CORE, borderRadius: round(CORE), backgroundColor: palette.accent }} />
    </View>
  );
}

/** The end a finger takes, `px` along a bar `span` px long: the nearer one; null: not to be told yet. */
export function endTaken(at: Stretch, total: number, span: number, px: number): 0 | 1 | null {
  const [a, b] = [(at[0] / total) * span, (at[1] / total) * span];
  return b - a < TOGETHER ? null : Math.abs(px - a) <= Math.abs(px - b) ? 0 : 1;
}

export function StretchSlider({ at, total, labels, values, palette, move, step, hold }: {
  at: Stretch; total: number; labels: readonly [string, string]; values: readonly [string, string]; palette: Palette;
  /** end `i` slid to `km` */ move: (i: 0 | 1, km: number) => void; step: (i: 0 | 1, dir: 1 | -1) => void; hold: (on: boolean) => void;
}) {
  const [width, setWidth] = useState(0);
  const span = Math.max(1, width - THUMB - 2 * SIDE);
  /** where the bar begins on the screen: a touch is told by the screen, for it can land on an end, which is a view of its own */
  const bar = useRef<ComponentRef<typeof View>>(null), begins = useRef(0);
  const now = useRef({ at, total, span, move, hold });
  now.current = { at, total, span, move, hold };
  const pan = useRef<ReturnType<typeof PanResponder.create> | null>(null);
  pan.current ??= (() => {
    let i: 0 | 1 | null = 0, from: Stretch = [0, 0];
    const end = () => now.current.hold(false);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // the window's scroll never takes a slide that has begun
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        from = now.current.at;
        i = endTaken(from, now.current.total, now.current.span, e.nativeEvent.pageX - begins.current - SIDE - THUMB / 2);
        now.current.hold(true);
      },
      onPanResponderMove: (_e, g) => {
        if (i === null && g.dx === 0) return;
        i ??= g.dx < 0 ? 0 : 1;
        now.current.move(i, from[i] + (g.dx / now.current.span) * now.current.total);
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  })();
  const x = at.map((km) => (km / total) * span);
  return (
    <View testID="corridor-slider" style={{ height: MIN_HIT, marginHorizontal: MARGIN, justifyContent: "center" }} ref={bar}
          onLayout={(e) => { setWidth(e.nativeEvent.layout.width); bar.current?.measureInWindow((x: number) => { begins.current = x; }); }} {...pan.current.panHandlers}>
      <View pointerEvents="none" style={{ position: "absolute", left: SIDE + THUMB / 2, right: SIDE + THUMB / 2, height: TRACK, backgroundColor: palette.line2 }} />
      <View pointerEvents="none" style={{ position: "absolute", left: SIDE + THUMB / 2 + x[0]!, width: x[1]! - x[0]!, height: TRACK, backgroundColor: palette.accent }} />
      {([0, 1] as const).map((i) => <Thumb key={i} i={i} left={SIDE + x[i]!} label={labels[i]} value={values[i]} palette={palette} step={step} />)}
      <BackExclusion />
    </View>
  );
}
