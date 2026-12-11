/**
 * (T1505 round 3, test bed only) The save window's pictures moved for a measure: where along the river (km from the
 * stretch's lower end), the camera zoom, and the Sharpest picture's sharpest tile zoom. Set by the test bed's link
 * `canifishthis://testbed/corridor?probe=look&km=30&z=17&max=18` (`./bench.ts`); null: the proposal's own.
 */
export const LOOK_PROBE: { km: number | null; zoom: number | null; sharpMax: number | null } = { km: null, zoom: null, sharpMax: null };
