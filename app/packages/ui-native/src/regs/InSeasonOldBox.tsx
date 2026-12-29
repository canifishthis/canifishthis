/**
 * (T2095, owner 2026-12-28, picture B "one box for both") THE SAVED IN-SEASON CHANGES ARE OLD: said above the page's answer (when: core
 * `inSeasonOldAt`), open or closed. DFO's closures old too (`dfo`): this one box says both, its button asks for both, and `DfoGapBox` is not drawn.
 */
import { SOURCE_AUTHORITIES, authorityWeb, inSeasonOldPage } from "@app/core";
import { checkFeedsNow } from "@app/ui";
import type { Palette } from "../theme";
import type { DfoGapAsk } from "./DfoGapBox";
import { OldListsBox } from "./OldListsBox";

export const InSeasonOldBox = ({ at, url, dfo, palette }: { at: string; url: string; palette: Palette;
                                                            dfo: (Omit<DfoGapAsk, "gap"> & { readonly at: string }) | null }) => (
  <OldListsBox id="inseason-old" words={inSeasonOldPage(at, dfo && dfo.at)} markAt="flex-start" palette={palette}
               web={[{ name: SOURCE_AUTHORITIES.inseason.name, url }, ...(dfo ? [authorityWeb("dfo")] : [])]}
               salmonFailed={!!dfo?.salmonFailed} onRetry={dfo ? dfo.onRetry : checkFeedsNow} />
);
