/**
 * (T1820) DFO'S CLOSURES WERE NOT CHECKED, OR TOO LONG AGO: said on a page that says the water is open, above it, in the in-season
 * notice's own look (what and when: core `dfoGap`). One notice for all of it (owner 2026-12-22: "try again should be in the notice not below"):
 * salmon rules that did not load are a line of it, and its button asks for both.
 */
import { authorityWeb, dfoGapPage, type DfoGap } from "@app/core";
import type { Palette } from "../theme";
import { OldListsBox } from "./OldListsBox";

export interface DfoGapAsk {
  readonly gap: DfoGap;
  /** the salmon rules did not load: said in the box, never a second time under it */
  readonly salmonFailed: boolean;
  readonly onRetry: () => Promise<void>;
}

export const DfoGapBox = ({ gap, salmonFailed, onRetry, palette }: DfoGapAsk & { palette: Palette }) => (
  <OldListsBox id="dfo-gap" words={dfoGapPage(gap)} web={[authorityWeb("dfo")]} salmonFailed={salmonFailed} onRetry={onRetry} palette={palette} />
);
