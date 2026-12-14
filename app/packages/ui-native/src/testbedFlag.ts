/**
 * (T459) A TEST-BED SWITCH, for shots that show an owner two looks from one build: the link
 * `canifishthis://testbed/flag?name=<name>&on=0|1` (`adb shell am start -d …`) sets `name`, and every view reading it
 * draws again. Only on the test bed's build (`globalThis.__panProbe`, `EXPO_PUBLIC_PAN_PROBE=1`); anywhere else the
 * default, and nothing listens. Removed with the choice it was made for.
 */
import { useEffect, useState } from "react";
import { Linking } from "react-native";

/** On the test bed's build (`EXPO_PUBLIC_PAN_PROBE=1`, never a shipped build): its links and switches answer. */
export const onTestbed = (): boolean => !!(globalThis as { __panProbe?: boolean }).__panProbe;
const on = onTestbed;
const flags = new Map<string, boolean>();
const picks = new Map<string, string>();
const subs = new Set<() => void>();
let listening = false;

/** The flag's value: `dflt` until a link sets it (test bed only). */
export function useTestbedFlag(name: string, dflt: boolean): boolean {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!on()) return;
    if (!listening) {
      listening = true;
      console.log(`[flag] ${JSON.stringify({ listening: name })}`);
      Linking.addEventListener("url", ({ url }) => {
        console.log(`[flag] ${JSON.stringify({ url })}`);
        const m = /^canifishthis:\/\/testbed\/flag\?(.*)$/.exec(url);
        if (!m) return;
        const q = new URLSearchParams(m[1]);
        const n = q.get("name");
        if (!n) return;
        flags.set(n, q.get("on") === "1");
        const v = q.get("v");
        if (v !== null) picks.set(n, v);
        console.log(`[flag] ${JSON.stringify({ name: n, on: flags.get(n) })}`);
        for (const s of subs) s();
      });
    }
    const s = () => bump((x) => x + 1);
    subs.add(s);
    return () => { subs.delete(s); };
  }, []);
  return flags.get(name) ?? dflt;
}

/** (T1564) A TEST-BED PICK among whole options (`...flag?name=<name>&on=1&v=<option>`): the option's name, `dflt` until a link sets it. */
export function useTestbedPick(name: string, dflt: string): string {
  useTestbedFlag(name, false);
  return picks.get(name) ?? dflt;
}
