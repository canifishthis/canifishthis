/**
 * TIDAL WATER's words: the K7 tidal note, whole, so the water page, the map view of a wholly tidal water and the regs
 * page say the same thing; a test pins every finished line (AGENTS.md rule 33). (T692, owner 2026-11-12) The tidal
 * fill on the map is drawn and labelled but no longer opens a sheet when tapped; the words are the banner's only.
 *
 * Nothing here is a regulation of this app: the freshwater regulations stop at tidal water, and the federal (DFO) tidal
 * rules govern it.
 */
export const TIDAL_SHEET_WORDS = {
  body: [
    "Tidal water: a different regulation system. The B.C. freshwater fishing regulations do not apply here: no provincial "
      + "rule, quota, closure, gear rule, licence or stamp.",
    "See the federal (DFO) tidal waters sport fishing regulations or the Fishing BC app; a federal Tidal Waters Sport "
      + "Fishing Licence is required.",
  ],
} as const;

/** (T1850, T2144) the level a tidal gauge is ranked by, in an alert and on the gauge's page */
export const TIDAL_MEAN = (reading: string, unit: string): string =>
  `The average of the last 25 hours, high and low tides together, is ${reading} ${unit}.`;
