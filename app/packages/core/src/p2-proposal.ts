/**
 * (0.12.1 proposal lane P2, DEV ONLY, never ships) THE SWITCH for the map-chrome proposals. The owner picks one option per
 * question; only that option is built for real in a new chat, and this file goes. Read once from the page address on the web
 * (`?p2credits=a|b|c`, `?p2key=a|b|c`, `?p2expand=a|b|c`, `?p2here=a|b|c`); the phone has no address, so it reads none: Today.
 * The words are the proposals' own, here so no component types one (rule 33).
 */
const search = (): URLSearchParams => {
  const loc = (globalThis as { location?: { search?: string } }).location;
  return new URLSearchParams(loc?.search ?? "");
};
const Q = search();
const pick = (k: string): string | null => Q.get(`p2${k}`);

export const P2 = {
  /** T1497 / T1504 / T1488: where the map's credits stand and whether they fold (a: always, b: fold into (i), c: solid strip) */
  credits: pick("credits") ?? "b",   // round 3: the owner picked B (fold) after all
  /** T1498: the Key button (a: the word + today's bars, b: the word + bars in the map's colours, c: the word + colour squares) */
  key: pick("key") ?? "b",   // round 2: the owner picked B in Q2 ("Key" + bars in the map's colours)
  /** T1483 / T1488: the water Map tab's whole-water button (a: none, b: in the rail under Layers, c: small) */
  expand: pick("expand") ?? "a",   // round 2: the owner picked: the button goes
  /** T1510: the "you are here" mark on the gauge map (a: big pin, b: pin on a ring, c: target) */
  here: pick("here") ?? "b",   // round 2: the owner picked B (pin on a ring)
  /** (round 2) T1483: the Map tab's bar: a: trimmed, b: trimmed + links on one row, c: only name, steps, button, "More about this water" */
  lean: pick("lean"),
  /** (round 2) no purple text: a: ink + underline, b: teal (live token) + underline, c: bold ink */
  /** (round 3) T1483: the owner's own Map tab design: a: sheet + subtitle, b: in-place ask + second line, c: sheet + subtitle + "More" */
  r3: pick("r3") ?? "a",   // round 4: the owner picked A
  /** (round 3) T1497: the look of the folded credits "i": a: round info mark, b: "Credits" tag, c: (c) square */
  fold: pick("fold") ?? "d",
  /** (round 3) keep the credits words open (no fold), to shoot the open state */
  foldOpen: pick("foldopen") === "1",
  /** the Key button shows its word only from this window width up (px): below it the bars alone (the word would wrap the picker) */
  keyWordMin: 360,
  /** the credits fold after this long (ms) */
  foldMs: 5000,
  /** the credits row's height when it stands UNDER the key and the switch (px) */
  creditRow: 28,
} as const;

export const P2_WORDS = {
  key: "Key",
  creditsFold: "Show the map credits",
  creditsFoldMark: "i",
  creditsTag: "Credits",
  creditsC: "\u00a9",
  confirmTitle: (name: string) => `Go to ${name}?`,
  confirmBody: "You will leave this stream's map.",
  go: "Go",
  stay: "Stay",
  placeFrom: (a: string, b: string) => `From ${a} to ${b}`,
} as const;
