/**
 * (T1702) EVERYDAY NAMES that no map or stocking record prints, for search alone: a water's page, the map and the rules never say one.
 * Dawson, 2026-12-22, said yes on the All findings page to "Add a short list of everyday names that only the search uses." Each
 * points at the water by its whole name on the map, in its region, so a new release needs no change here. A name goes in only when it
 * means one water in B.C.
 */
export interface Nickname { say: string; name: string; region: string }

export const NICKNAMES: readonly Nickname[] = [
  { say: "Kal Lake", name: "Kalamalka Lake", region: "8" },
  { say: "Cap River", name: "Capilano River", region: "2" },
  { say: "Middle Shuswap", name: "Shuswap River", region: "8" },
  { say: "Lower Shuswap", name: "Shuswap River", region: "8" },
  // (T2126) the rule book's own names for waters the map calls something else
  { say: "Maydoe Lake", name: "Cowboy Lakes", region: "5" },
  { say: "East Fork White River", name: "East White River", region: "4" },
  { say: "North Fork White River", name: "North White River", region: "4" },
];
