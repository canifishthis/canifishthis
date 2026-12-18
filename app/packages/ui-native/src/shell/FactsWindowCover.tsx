/**
 * (T1629, owner 2026-12-17: "switching tabs in the card between options like facts and map causes a big very fast flash where map
 * loads in then jumps ... the map you can see recolors too. Just feels unprofessional") THE FACTS MAP SLOT'S OWN GROUND, until the
 * kept browse map has drawn what the slot asked of it (`factsWindow.ts` `drawn`: its fit and its Facts look). The slot is
 * see-through from its claim; without this the reader saw the browse map at the old camera and in the old look for a moment, then
 * the jump and the recolour. The cover is drawn by the slot (inside its box, under the name and the Key), so it stands in the same
 * frame as the claim; it comes off when the map says it is drawn, or after `FIT_LATE_MS` (reported).
 *
 * THE LOOK OF THE COVER is the owner's pick (AGENTS 34d), three options built behind the test bed's flags (`useTestbedFlag`, off
 * everywhere else, so A): A the card's tint ground with the loading words (as Conditions and the Facts map space, the default);
 * B the tint ground alone (short waits); C the tint ground alone that fades out in 200 ms once the map is drawn.
 */
import { useEffect, useRef, useState } from "react";
import { Animated } from "react-native";
import { WATER_SCREEN_WORDS } from "@app/core";
import { LoadingState } from "../LoadingState";
import type { Palette } from "../theme";
import { NATIVE_DRIVER, useReducedMotion } from "../motion";
import { useTestbedFlag } from "../testbedFlag";
import { useFactsWindowDrawn } from "./factsWindow";

/** option C: how long the cover takes to fade out */
export const COVER_FADE_MS = 200;

export function FactsWindowCover({ palette, testID }: { palette: Palette; testID: string }) {
  const drawn = useFactsWindowDrawn();
  const optionB = useTestbedFlag("facts-cover-b", false);
  const optionC = useTestbedFlag("facts-cover-c", false);
  const reduced = useReducedMotion();
  const fades = optionC && !reduced;
  const fade = useRef(new Animated.Value(1)).current;
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!drawn) { fade.setValue(1); setGone(false); return undefined; }
    if (!fades) return undefined;
    const a = Animated.timing(fade, { toValue: 0, duration: COVER_FADE_MS, useNativeDriver: NATIVE_DRIVER });
    a.start(({ finished }) => { if (finished) setGone(true); });
    return () => a.stop();
  }, [drawn, fades, fade]);
  if (drawn && (!fades || gone)) return null;
  // a plain tint ground, the card's own (as `info-depth-map-space`): never the map's, never a hole
  return (
    <Animated.View testID={testID} pointerEvents="none"
                   style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: palette.tint, justifyContent: "center", opacity: fade }}>
      {!optionB && !optionC && <LoadingState palette={palette} size={64} label={WATER_SCREEN_WORDS.loading} style={{ alignItems: "center" }} />}
    </Animated.View>
  );
}
