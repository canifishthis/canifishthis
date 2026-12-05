/** (T1411 step 2) A phone's corridor place on the water's Map tab. See `./CorridorSave.d.ts`. */
import { useEffect, useRef } from "react";
import { Linking } from "react-native";
import { benchLink, type BenchWater } from "./bench";
import { onTestbed } from "../testbedFlag";

export function CorridorSave({ water }: { water: BenchWater | null }) {
  const now = useRef(water);
  now.current = water;
  // the test bed's bench only (never a shipped build): its links keep the water open here as a corridor
  useEffect(() => {
    if (!onTestbed()) return;
    const sub = Linking.addEventListener("url", ({ url }) => { benchLink(url, now.current); });
    return () => sub.remove();
  }, []);
  return null;
}
