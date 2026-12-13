/**
 * (T1551, owner 2026-12-13: "the text under white sturgeon for the license should be maybe inset a little bit or just made to look
 * like it is under sturgeon better") THE PROPOSAL SWITCH for the licence line under a fish row (the White Sturgeon Conservation
 * Licence line). One look ships by default; the owner picks, then this file and the other looks go (AGENTS 34d).
 *
 *  - A  inset under the fish: the line starts where the fish's name starts (the default meanwhile)
 *  - B  joined to the fish's block: the same tinted card as the row, a rule above the line
 *  - C  a sub-line of the fish's name: smaller and muted, right under the name
 *  - D  Today: full width, under the row, no inset
 *
 * Read at each draw from `globalThis.__STAMP_LOOK`, so the pictures can switch it without a rebuild.
 */
import { Linking } from "react-native";

export type StampLook = "A" | "B" | "C" | "D";

/** The test bed's link `canifishthis://testbed/stamp?look=D` sets the look on a phone (where no page script can); only on the test
 *  bed's probe switch (`globalThis.__panProbe`, as `camProbe`), else nothing listens. Taken up at the first draw. */
let listening = false;
function listen(): void {
  if (listening || !(globalThis as { __panProbe?: boolean }).__panProbe) return;
  listening = true;
  Linking.addEventListener("url", ({ url }) => {
    const m = /^canifishthis:\/\/testbed\/stamp\?look=([ABCD])$/.exec(url);
    if (m) (globalThis as { __STAMP_LOOK?: string }).__STAMP_LOOK = m[1];
  });
}

export const stampLook = (): StampLook => {
  listen();
  const v = (globalThis as { __STAMP_LOOK?: string }).__STAMP_LOOK;
  return v === "B" || v === "C" || v === "D" ? v : "A";
};
/** the name's left edge in a fish row: the 64 px picture and the 10 px gap */
export const STAMP_INSET = 74;
