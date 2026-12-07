/**
 * (T1418 PROPOSAL MOCK, NEVER MERGED: branch mock/T1418-rules-header) THE WATER RULES TAB'S FIXED HEADER AT THE LARGEST TEXT
 * SIZE, as whole looks for the pictures (owner 2026-12-06 "Draw options first (Recommended)": at 2x the fixed header takes
 * about 60% of the screen). Test bed's build: `canifishthis://testbed/rulesheader?look=today|A|B|C`. Every look starts past
 * 1.3x only; at or under it the header is as built.
 *   today  as built.
 *   A  only the name and the day stay fixed; the sun times, the part, "Other parts…", the four chips and the land notes
 *      scroll away with the rules (they are at the top of the page when it opens).
 *   B  all stays fixed, made shorter: the four chips are one row that scrolls sideways, the land notes too.
 *   C  the name, the day and the four chips (one sideways row) stay fixed; the sun times, the part, "Other parts…" and the
 *      land notes scroll away with the rules.
 * No words are new in any look.
 */
import { useEffect, useSyncExternalStore } from "react";
import { Linking } from "react-native";
import { LABEL_SCALE } from "../type";
import { useCappedScale } from "../textScale";

export type HeaderLook = "today" | "A" | "B" | "C";
let look: HeaderLook = "today";
const subs = new Set<() => void>();
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const get = () => look;

/** the look in force: "today" at or under 1.3x, whatever was asked */
export function useHeaderLook(): HeaderLook {
  const l = useSyncExternalStore(subscribe, get, get);
  const grown = useCappedScale() > LABEL_SCALE;
  useEffect(() => {
    const sub = Linking.addEventListener("url", ({ url }) => {
      const m = /^canifishthis:\/\/testbed\/rulesheader\?(.*)$/.exec(url);
      if (!m) return;
      const q = new URLSearchParams(m[1]).get("look") as HeaderLook | null;
      if (q && q !== look) { look = q; subs.forEach((f) => f()); }
    });
    return () => sub.remove();
  }, []);
  return grown ? l : "today";
}
