/** (T1411 step 2) A phone's corridor place on the water's Map tab. See `./CorridorSave.d.ts`. */
import { useEffect, useRef } from "react";
import { Linking } from "react-native";
import type { CorridorWater } from "./CorridorSave";

/**
 * The test bed's seed (`./native/bench.ts`), in the test bed's build only: Metro inlines EXPO_PUBLIC_PAN_PROBE, so any
 * other build's bundle need not carry the seed (and app.config.js refuses the flag in production; build-apk.sh `--prod`
 * and build-ios-testflight.sh unset it).
 */
const seedLink: typeof import("./native/bench").seedLink | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  process.env.EXPO_PUBLIC_PAN_PROBE === "1" ? require("./native/bench").seedLink : null;

export function CorridorSave({ water }: { water: CorridorWater | null }) {
  const now = useRef(water);
  now.current = water;
  useEffect(() => {
    if (!seedLink) return;
    const sub = Linking.addEventListener("url", ({ url }) => { seedLink(url, now.current); });
    return () => sub.remove();
  }, []);
  return null;
}
