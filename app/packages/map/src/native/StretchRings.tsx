/**
 * (T1411, owner's pick A 2026-12-06: "I like A drag the rings") THE TWO RINGS' TOUCH: what a finger takes hold of to drag a
 * ring along the river. The rings themselves are drawn by the map (`./corridorStretch.ts`), so they move with it exactly;
 * over each sits a square the finger can take (`RING_HOLD`, 56 px; two close rings split it, the nearer wins: `./ringHold.ts`, T1500), placed where the map puts the ring
 * when the camera rests and after each move. WHILE THE CAMERA MOVES (a pan, a fling, a zoom) the squares take no touch: a square
 * kept where the ring was would part from the ring drawn (T1449), so a finger then goes to the map; they take touches again,
 * at the rings' new places, once it rests. A ring already HELD keeps its touch to its release (a drag is never dropped), and
 * the screen reader's steps (by km, no screen point) stay on through a move.
 *
 * A DRAG: the finger's place on the map (the ring's place when it was taken, plus how far the finger has gone) is turned
 * into a [lon, lat] by the map (`MapViewHandle.unproject`), and handed to the caller (`MapStretch.drag`), who snaps it to
 * the river (`@app/core/corridor-save` `snapKm`) and hands back the rings' new places. One ask of the map at a time; the
 * finger's latest place is asked next, the ones between are dropped (the ring follows the finger, never a queue behind it).
 *
 * A SCREEN READER cannot drag: each ring is an adjustable control, named ("Start of the part") with its km as its value
 * ("8 km from the mouth", said again after each step); swiping up or down moves it a step (`MapStretch.step`).
 *
 * A phone's only (`native/`): the web has no corridors (owner 2026-12-05).
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import { PanResponder, StyleSheet, View, type PanResponderInstance } from "react-native";
import { reportFailure } from "@app/core";
import type { MapStretch } from "../map-props";
import type { MapViewHandle } from "./mapbox/types";
import { BackExclusion } from "./mapbox/BackExclusion";
import { ringHolds } from "./ringHold";

type Pt = readonly [number, number];

export function StretchRings({ map, stretch, rest, moving = false }: {
  map: RefObject<MapViewHandle | null>; stretch: MapStretch;
  /** changes each time the camera rests */ rest: unknown;
  /** the camera is moving (between the map's will-change and did-change): no new touch on a square, none to go stale */ moving?: boolean }) {
  const [at, setAt] = useState<readonly (Pt | null)[]>([null, null]);
  /** the ring a finger holds now (it keeps its touch through a camera move) */
  const [held, setHeld] = useState<0 | 1 | null>(null);
  const now = useRef(stretch);
  now.current = stretch;
  const placed = useRef(at);
  placed.current = at;
  const [a, b] = stretch.draw.rings;

  // WHERE THE MAP PUTS THE RINGS: asked when the camera rests and when a ring moves
  useEffect(() => {
    const m = map.current;
    if (moving) return;
    if (!m) return;
    let live = true;
    Promise.all([a, b].map((c) => m.project([c[0], c[1]]))).then(
      (ps) => { if (live) setAt(ps.map((p) => [p[0]!, p[1]!] as Pt)); },
      reportFailure);
    return () => { live = false; };
  }, [map, a[0], a[1], b[0], b[1], rest, moving]);  // eslint-disable-line react-hooks/exhaustive-deps

  // THE DRAG: the finger's latest place, one ask of the map at a time
  const busy = useRef(false);
  const want = useRef<{ i: 0 | 1; x: number; y: number } | null>(null);
  const pump = () => {
    const w = want.current, m = map.current;
    if (!w || !m || busy.current) return;
    want.current = null;
    busy.current = true;
    m.unproject([w.x, w.y])
      .then((c) => now.current.drag(w.i, [c[0]!, c[1]!]), reportFailure)
      .finally(() => { busy.current = false; pump(); });
  };
  const hold = useRef<PanResponderInstance[] | null>(null);
  hold.current ??= ([0, 1] as const).map((i) => {
    let from: Pt = [0, 0];
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // the map never takes a drag a ring has begun
      onPanResponderTerminationRequest: () => false,
      // (T1579) the caller hears when a ring is taken and let go: its slow work (the size, the pictures) waits for the release
      onPanResponderGrant: () => { from = placed.current[i] ?? [0, 0]; setHeld(i); now.current.hold?.(true); },
      onPanResponderMove: (_e, g) => { want.current = { i, x: from[0] + g.dx, y: from[1] + g.dy }; pump(); },
      onPanResponderRelease: () => { setHeld((h) => (h === i ? null : h)); now.current.hold?.(false); },
      onPanResponderTerminate: () => { setHeld((h) => (h === i ? null : h)); now.current.hold?.(false); },
    });
  });

  const holds = ringHolds(at);
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill} testID="corridor-rings">
      {holds.map((h, i) => h && (
        <View key={i} {...(!moving || held === i ? hold.current![i]!.panHandlers : {})} testID={`corridor-ring-${i}`}
              accessible accessibilityRole="adjustable" accessibilityLabel={stretch.labels[i]}
              accessibilityValue={{ text: stretch.values[i] }}
              accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
              onAccessibilityAction={(e) => now.current.step(i as 0 | 1, e.nativeEvent.actionName === "increment" ? 1 : -1)}
              style={{ position: "absolute", ...h }}>
          <BackExclusion />
        </View>
      ))}
    </View>
  );
}
