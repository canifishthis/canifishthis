/**
 * (0.12.1 proposals round 2, lane P4: AGENTS 34d; T1505, owner 2026-12-11 "standard is useless. so maybe closed up and
 * sharpest as 2 seperate items ... the image previews are of the river and show the quality you should expect. and it
 * should show how much memory is left and how much this will take up / if you can fit it") THE SAVE WINDOW'S TWO LEVELS,
 * Close-up and Sharpest, in the look the owner is shown. Every picture is of the river itself, at the zoom an angler looks
 * at it closely, drawn only from the tiles the level saves. Words are core's (`CORRIDOR_FIT_WORDS`, `corridorFit`).
 *
 *   A  side by side: the two pictures as the choice, then one Space card (this save, it fits, two bars with their words).
 *   B  rows: one row per level (picture, name, what it shows, size, fits), then the space as two lines.
 *   C  one big picture: a two-way switch over one big picture of the level chosen, then the Space card as A.
 */
import type { ProposalLook } from "@app/core";
import { CORRIDOR_FIT_WORDS, type CorridorFit } from "@app/core/corridor-save";
import { View } from "react-native";
import { Card } from "../../Card";
import { Chip } from "../../Chip";
import { Icon } from "../../icons";
import { Pressable } from "../../Pressable";
import { Text } from "../../Text";
import { MIN_HIT } from "../../regs/hit";
import { LABEL_PROPS, TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { LivePicture } from "./LivePicture";
import { Meter } from "./SatelliteBlock";
import { LOOK_PROBE } from "./lookProbe";

export interface SaveLevel {
  readonly name: string;
  readonly title: string;
  readonly note: string;
  readonly size: string;
  readonly label: string;
  readonly on: boolean;
  /** cannot be saved by this engine (Sharpest): marked plainly */
  readonly cant: boolean;
  readonly tileMax: number;
  readonly press: () => void;
}

/** the camera zoom every picture is drawn at: close, where the levels differ (Close-up's z15 tiles stretched, Sharpest's z16) */
const LOOK_ZOOM = 16;

function Picture({ l, spot, palette }: { l: SaveLevel; spot: readonly [number, number] | null; palette: Palette }) {
  return spot ? <LivePicture key={`${l.name}-${spot.join(",")}`} at={spot} detail="closeup" palette={palette} name={l.name}
                             zoom={LOOK_PROBE.zoom ?? LOOK_ZOOM} tileMax={l.tileMax} />
    : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: palette.line2 }} />;
}

function Fits({ fit, l, palette }: { fit: CorridorFit; l: SaveLevel; palette: Palette }) {
  if (l.cant) return <Text style={{ ...TYPE.metaBold, color: palette.closed }}>{CORRIDOR_FIT_WORDS.cant}</Text>;
  if (!l.on || fit.fits === null || !fit.line) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
      <Icon name={fit.fits ? "check" : "close"} colour={fit.fits ? palette.accent : palette.closed} size={16} />
      <Text style={{ ...TYPE.small, flexShrink: 1, color: fit.fits ? palette.ink : palette.closed }}>{fit.line}</Text>
    </View>
  );
}

/** the Space card: this save and whether it fits, the phone's free space and the satellite space, each a bar with its words */
export function SpaceCard({ fit, cant, palette }: { fit: CorridorFit; cant: boolean; palette: Palette }) {
  return (
    <Card palette={palette} testID="corridor-save-space">
      <View style={{ gap: SPACE.s2 }}>
        <View style={{ gap: SPACE.s1 }}>
          {fit.thisSave && <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{fit.thisSave}</Text>}
          {cant ? <Text style={{ ...TYPE.small, color: palette.closed }}>{CORRIDOR_FIT_WORDS.why}</Text>
            : fit.line && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
                <Icon name={fit.fits ? "check" : "close"} colour={fit.fits ? palette.accent : palette.closed} size={16} />
                <Text style={{ ...TYPE.small, color: fit.fits ? palette.ink : palette.closed }}>{fit.line}</Text>
              </View>
            )}
        </View>
        {fit.phone && (
          <View style={{ gap: SPACE.s1 }}>
            {fit.phoneShare !== null && <Meter value={fit.phoneShare} palette={palette} testID="corridor-save-phone-bar" />}
            <Text style={{ ...TYPE.small, color: palette.sub }}>{fit.phone}</Text>
          </View>
        )}
        <View style={{ gap: SPACE.s1 }}>
          <Meter value={fit.room.share} palette={palette} testID="corridor-save-room-bar" />
          <Text style={{ ...TYPE.small, color: palette.sub }}>{fit.room.used}</Text>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{fit.room.left}</Text>
        </View>
      </View>
    </Card>
  );
}

export function SaveLevels({ look, levels, fit, spot, palette, pick }: {
  look: ProposalLook; levels: readonly SaveLevel[]; fit: CorridorFit; spot: readonly [number, number] | null;
  palette: Palette; pick: string;
}) {
  const chosen = levels.find((l) => l.on) ?? levels[0]!;
  const frame = (on: boolean) => ({ padding: on ? 3 : 4, borderWidth: on ? 2 : 1, borderColor: on ? palette.accent : palette.line2,
                                    backgroundColor: on ? palette.tint : palette.card });
  if (look === "B")
    return (
      <View style={{ gap: SPACE.s2 }}>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{pick}</Text>
        <View accessibilityRole="radiogroup" style={{ gap: SPACE.s2 }}>
          {levels.map((l) => (
            <Pressable key={l.name} onPress={l.press} accessibilityRole="radio" aria-checked={l.on} accessibilityLabel={l.label}
                       testID={`option-${l.name}`}
                       style={{ flexDirection: "row", gap: SPACE.s3, minHeight: MIN_HIT, ...frame(l.on) }}>
              <View style={{ width: 120 }}><Picture l={l} spot={spot} palette={palette} /></View>
              <View style={{ flex: 1, gap: SPACE.s1, paddingVertical: SPACE.s1 }}>
                <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{l.title}</Text>
                <Text style={{ ...TYPE.small, color: palette.ink }}>{l.note}</Text>
                <Text style={{ ...TYPE.small, color: palette.sub }}>{l.size}</Text>
                <Fits fit={fit} l={l} palette={palette} />
              </View>
            </Pressable>
          ))}
        </View>
        <View style={{ gap: SPACE.s1 }}>
          {fit.phone && <Text style={{ ...TYPE.small, color: palette.ink }}>{fit.phone}</Text>}
          <Text style={{ ...TYPE.small, color: palette.ink }}>{fit.room.left}</Text>
          {chosen.cant && <Text style={{ ...TYPE.small, color: palette.closed }}>{CORRIDOR_FIT_WORDS.why}</Text>}
        </View>
      </View>
    );
  if (look === "C")
    return (
      <View style={{ gap: SPACE.s2 }}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: SPACE.s2 }}>
          {levels.map((l) => (
            <Chip key={l.name} palette={palette} look="toggle" label={l.title} on={l.on} onPress={l.press} grow
                  a11yLabel={l.label} testID={`option-${l.name}`} />
          ))}
        </View>
        <Picture l={chosen} spot={spot} palette={palette} />
        <View style={{ gap: SPACE.s1 }}>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{chosen.note}</Text>
          {chosen.cant && <Text style={{ ...TYPE.metaBold, color: palette.closed }}>{CORRIDOR_FIT_WORDS.cant}</Text>}
        </View>
        <SpaceCard fit={fit} cant={chosen.cant} palette={palette} />
      </View>
    );
  return (
    <View style={{ gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{pick}</Text>
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: SPACE.s2 }}>
        {levels.map((l) => (
          <Pressable key={l.name} onPress={l.press} accessibilityRole="radio" aria-checked={l.on} accessibilityLabel={l.label}
                     testID={`option-${l.name}`} style={{ flex: 1, minHeight: MIN_HIT, gap: SPACE.s1, ...frame(l.on) }}>
            <Picture l={l} spot={spot} palette={palette} />
            <View style={{ paddingHorizontal: SPACE.s1, gap: SPACE.s1 }}>
              <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{l.title}</Text>
              <Text style={{ ...TYPE.small, color: palette.sub }}>{l.size}</Text>
              {l.cant && <Text style={{ ...TYPE.metaBold, color: palette.closed }}>{CORRIDOR_FIT_WORDS.cant}</Text>}
            </View>
          </Pressable>
        ))}
      </View>
      <SpaceCard fit={fit} cant={chosen.cant} palette={palette} />
    </View>
  );
}
