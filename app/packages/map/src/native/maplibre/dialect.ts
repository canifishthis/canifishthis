/**
 * (T1154) MAPLIBRE NATIVE'S DIALECT of the phone's style: what `nativeStyle` (the neutral composition, `native-style.ts`)
 * hands this engine differently, and why. Moved here unchanged from `native-style.ts`; `tools/style-golden.test.ts` holds
 * the composed styles byte for byte across the move.
 *
 *   tiles        the archives as `pmtiles://file://…` (`PMTILES` over the installed files). The binding's patch reads tile
 *                ids only for a `pmtiles://file` address (`MLRNVectorSource.kt`); on any other the map loses its colours
 *                with no error, so `native-style.test.ts` pins it.
 *   the rest     what every phone engine does alike (promoteId dropped, the area layers' values as literal tables, the
 *                generated images under a name per theme): `../engineStyle.ts`, moved there unchanged by T1155.
 */
import type { StyleDialect } from "../../native-style";
import { PMTILES } from "../../tile-access";
import { areaLayer, phoneFinish } from "../engineStyle";

export const maplibreDialect: StyleDialect = {
  id: "maplibre-native",
  tiles: PMTILES,
  areaLayer,
  finish: phoneFinish,
};
