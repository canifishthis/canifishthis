/**
 * (T1332 stage C, owner's pick "B+A") THE ONE SHUT FOLD, "More about this lake / river": the rank-4 facts (drainage, elevations,
 * rapids, shoreline, shoal, the lake survey report). Shut, it says one line of what is inside (core's `summary`); the survey
 * report is an outbound link. An OpenStreetMap row carries its † and, open, the credit under the rows. Core's `moreAbout` gives
 * the rows and every word.
 */
import type { ReactNode } from "react";
import { INFO_CARD_WORDS, type MoreFold } from "@app/core";
import { Text } from "../Text";
import { InfoLink, InfoRow, InfoSection } from "../InfoPanels";
import { openLink } from "../openLink";
import type { Palette } from "../theme";
import { TYPE } from "../type";

export function MoreAboutFold({ fold, palette, children }: { fold: MoreFold; palette: Palette; children?: ReactNode }) {
  return (
    <InfoSection testID="info-more" title={fold.title} summary={fold.summary} open={false} palette={palette}>
      {fold.rows.map((r) => r.url !== null
        ? <InfoLink key={r.key} testID={`info-more-${r.key}`} kind="external" label={r.label} palette={palette} onPress={() => { void openLink(r.url!); }} />
        : <InfoRow key={r.key} testID={`info-more-${r.key}`} label={r.label} value={r.value ?? ""} sub={r.sub} palette={palette} />)}
      {children}
      {fold.rows.some((r) => r.osm) && (
        <Text testID="info-more-osm" style={{ ...TYPE.small, color: palette.sub }}>{INFO_CARD_WORDS.osmCredit}</Text>
      )}
    </InfoSection>
  );
}
