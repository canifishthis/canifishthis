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
  credits: pick("credits"),
  /** T1498: the Key button (a: the word + today's bars, b: the word + bars in the map's colours, c: the word + colour squares) */
  key: pick("key"),
  /** T1483 / T1488: the water Map tab's whole-water button (a: none, b: in the rail under Layers, c: small) */
  expand: pick("expand"),
  /** T1510: the "you are here" mark on the gauge map (a: big pin, b: pin on a ring, c: target) */
  here: pick("here"),
  /** the credits fold after this long (ms) */
  foldMs: 5000,
  /** the credits row's height when it stands UNDER the key and the switch (px) */
  creditRow: 28,
} as const;

export const P2_WORDS = {
  key: "Key",
  creditsFold: "Show the map credits",
  creditsFoldMark: "i",
} as const;
