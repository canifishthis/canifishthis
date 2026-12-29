/**
 * What a saved spot recorded: the water that day and the weather. EVERYTHING HERE IS A RECORD, NOT A READING — each
 * figure was copied in when the spot was made and carries its own date (see SpotScreen).
 */
import { View } from "react-native";
import { Text } from "../Text";
import { atItsHour, DAY_PANEL_WORDS, savedGauges, spotReadingFigure, visitDay, type VisitSpot } from "@app/data/spots";
import { SPOT_RECORD_WORDS } from "@app/core";
import { DonorPanel } from "../DonorPanel";
import { TYPE, typeAt } from "../type";
import type { Palette } from "../theme";
import { Block, Meta } from "./parts";

/** "What the water was doing": the frozen donor panel, the day's own gauges, or the spot's own reading. */
export function WaterRecord({ spot: visit, palette, names }: {
  spot: VisitSpot; palette: Palette;
  /** (T819 item 7) the release's station names: the reading's station is named, its code after it */
  names?: ReadonlyMap<string, string>;
}) {
  const spot = atItsHour(visit);   // (T1927)
  const r = spot.reading;
  const fig = spotReadingFigure(r);   // the quantity the reading shows (T106), never whichever value is present
  // Q161: a trip on an earlier day than the save shows that day's gauges, never the save day's (`savedGauges`)
  const gauges = savedGauges(spot);
  return (
    <Block palette={palette} title={SPOT_RECORD_WORDS.water}>
      {/*
        THE SAME COMPONENT THE CONDITIONS SCREEN USES, on frozen data.
        
        This was a hand-rolled copy: a big number, a unit, and a percentile spelled
        "p4" where the map said "p4th" and the sheet said "p0.4th". It also showed one
        station where the app had shown a panel of four, so a spot recorded what the
        app never said.
        
        `spot.panel` is the answer `answerFrom` produced at capture time, stored
        verbatim. `DonorPanel` renders it exactly as it rendered it that day — the
        range, the words, the donors and what each contributed — with no map, because
        a saved spot carries no tiles, and no horizon chips, because you cannot
        re-forecast the past.
      */}
      {gauges === "pending" ? (
        <Text selectable testID="spot-gauges-pending" style={{ ...TYPE.small, color: palette.sub }}>
          {DAY_PANEL_WORDS.pending(visitDay(spot))}
        </Text>
      ) : gauges === "flow" ? (
        <Text selectable testID="spot-gauges-flow" style={{ ...TYPE.small, color: palette.sub }}>
          {DAY_PANEL_WORDS.flowOnly}
        </Text>
      ) : spot.panel && !spot.panelLate ? (
        <>
          <DonorPanel palette={palette} value={spot.panel}
                      day={new Date(spot.visitedAt)} />
          {/* (T819 item 3 → T823) the release's "small next to its gauge" sentence, frozen with the estimate: Python
              decides when and words it */}
          {spot.smallWater ? (
            <Text selectable testID="spot-small-water" style={{ ...TYPE.small, color: palette.ink }}>{spot.smallWater}</Text>
          ) : null}
          {gauges === "day" ? (
            <Text selectable testID="spot-gauges-day" style={{ ...TYPE.small, color: palette.sub }}>
              {DAY_PANEL_WORDS.ofTheDay(visitDay(spot))}
            </Text>
          ) : r && <Meta palette={palette} at={r.at} backfilled={r.backfilled}
                         station={r.station} names={names} />}
        </>
      ) : r && fig ? (
        // A spot saved before the estimate was frozen. Its own reading is all there is,
        // and it is still a true record of that day.
        <>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8,
                         flexWrap: "wrap" }}>
            <Text selectable style={{ ...typeAt("figureBig", 32), color: palette.live }}>
              {fig.figure}
            </Text>
            <Text selectable style={{ ...TYPE.figure, color: palette.sub }}>{fig.unit}</Text>
            {r.percentile != null && (
              <Text selectable style={{ ...TYPE.figure, color: palette.sub }}>
                {SPOT_RECORD_WORDS.standing(r.percentile)}
              </Text>
            )}
          </View>
          {/* (T2118) a visit at a spot from a share link holds no estimate, and its warning all the same */}
          {spot.smallWater ? <Text selectable testID="spot-small-water" style={{ ...TYPE.small, color: palette.ink }}>{spot.smallWater}</Text> : null}
          <Meta palette={palette} at={r.at} backfilled={r.backfilled} station={r.station} names={names} />
        </>
      ) : (
        <Text selectable style={{ ...TYPE.small, color: palette.sub }}>
          {SPOT_RECORD_WORDS.noReading}
        </Text>
      )}
    </Block>
  );
}
