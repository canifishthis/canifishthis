/**
 * (T54, T147) THE 0.10 ACCESS NOTICES of a Regulations page: the no-access banner and the gentle note (private land, a
 * reserve, permit-only land). No logic and no words of its own: core's `pageAccessNotices` says what, `@app/ui`
 * `useAccessNotices` says for which part (T387: the page's part, never the tapped section).
 *
 * (T367, owner 2026-11-03: "it should live in the stickied header since it is important info … make sure it doesnt make
 * screen size too small") Each notice is ONE slim strip pinned under the page's header, outside the scroll: its title in
 * bold, then what the land is by name, cut to one line; a tap opens the whole sentence under it, a second tap closes it.
 * The banner wears the WARNING amber (T165, `palette.warning`: a bar of it down the left, its tint as the ground,
 * `palette.noAccessBand`); the note wears the ACCENT, so the two never read as one fact. No dotted swatch before the
 * title: at strip size it read as an ellipsis (owner, T367 round 4). Every word in ink, which holds 7:1 on both tints. No map link (T367): a link that does
 * not highlight the area only moved the reader.
 */
import { useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { accessKindTone, accessLabel, accessTagsLabel, ACCESS_FOLD_FROM_SCALE, ACCESS_TAGS_FAILED, foldAccessTags, NET_WORDS, type AccessDraw, type AccessFrame, type AccessNotice, type PlaceChip } from "@app/core";
import { Button } from "../Button";
import { TYPE } from "../type";
import { NO_ACCESS_BAND, laid, SPACE, type Palette } from "../theme";
import { Icon } from "../icons";
import { useCappedScale } from "../textScale";
import { MIN_HIT } from "./hit";

/**
 * (T1358, owner 2026-12-01, T1191 option A) THE TAGS: a chip row pinned in the sticky header, drawn exactly as Python wrote
 * them (T1357: the words, the order, which chip is the warning) — this component decides nothing. `No public access` (the
 * frame's `warn`) wears the warning amber, the rest are plain chips; a tap on the row opens the sentence under it, a second
 * tap closes it. A screen reader says the chips, then the sentence.
 *
 * Only a release with no `access-tags` file arrives as `banner`: the 0.10 strips below, kept for it alone (said once, at
 * `regsAccessDraw`).
 */
export function AccessNoticeBlock({ access, palette, place = [], row }: { access: AccessDraw; palette: Palette;
  /** (T1554) the pinned header's ground and the rule under the row; default the card and the hairline */
  row?: RowGround;
  /** (T1191, owner P3: "area names plus ranked chips") the page's place chips (`@app/ui` `usePlaceChips`), drawn AFTER the
   *  access tags in the same row; none: a release without the place facts */
  place?: readonly PlaceChip[];
}) {
  if (access.kind === "failed") return <><AccessFailed palette={palette} row={row} again={access.again} />{place.length > 0 && <PlaceRow place={place} palette={palette} row={row} />}</>;
  if (access.kind === "tags") return access.frame.tags.length ? <TagRow frame={access.frame} palette={palette} place={place} row={row} />
    : place.length ? <PlaceRow place={place} palette={palette} row={row} /> : null;
  if (!access.notices.length) return place.length ? <PlaceRow place={place} palette={palette} row={row} /> : null;
  return (
    <View testID="access-notices">
      {access.notices.map((n) => <Strip key={n.tier} notice={n} palette={palette} />)}
      {place.length > 0 && <PlaceRow place={place} palette={palette} row={row} />}
    </View>
  );
}

/** (T1554) the pinned header's ground and the rule under the row (T1554): the card and the hairline when none is given */
export interface RowGround { ground: string; rule: string }

/** One chip of the row: the access tags' geometry (T1358), its frame by what it says — the warning amber on its tint for
 *  `No public access`, the closed red for a closed place chip, the muted frame otherwise. Not pressable (the row is). */
function TagChip({ text, look, palette, testID, fit = "whole" }: { text: string; look: "warn" | "closed" | "plain"; palette: Palette; testID: string;
  /** (T1558) one line, giving way to the chevron and ending in "…" (the row, opened, shows it whole) */
  fit?: ChipFit }) {
  return (
    <View testID={testID}
          style={{ ...fitStyle(fit), borderRadius: palette.r.pill, borderWidth: 1.5, paddingVertical: 4, paddingHorizontal: 10,
                   borderColor: look === "warn" ? palette.warning : look === "closed" ? palette.closed : palette.sub,
                   backgroundColor: look === "warn" ? palette.noAccessBand : palette.card }}>
      <Text numberOfLines={fit === "whole" ? undefined : 1} style={[TYPE.metaBold, { color: palette.ink }]}>{text}</Text>
    </View>
  );
}
/** (T1558) how a chip meets a row too short for it: `whole` keeps its words (the open row wraps); `give` is the last chip, which
 *  shrinks and ends in "…"; `hold` is an earlier chip, which gives way only when the last one has nothing left to give */
export type ChipFit = "whole" | "give" | "hold";
const SHRINK = { flexShrink: 1, minWidth: 0 };
const HOLD = { flexShrink: 0.01, minWidth: 0 };
const fitStyle = (fit: ChipFit) => (fit === "give" ? SHRINK : fit === "hold" ? HOLD : null);

/**
 * (T1489, owner 2026-12-10: "tint plus bar ... the colors match the colors in map") A LAND TAG: its kind laid light over the
 * card with a 4 px bar of it down the left, in the map's own colour for that land (`color.indigenous.fill`, `color.parcel.private`,
 * `color.status.closed` for no access, `color.status.restricted` for a permit). The words stay in ink; the colour is a second channel.
 * A tag of a kind the map has no colour for wears the plain chip.
 */
function LandTag({ text, tier, warn, palette, testID, fit = "whole" }: { text: string; tier: string; warn: boolean; palette: Palette; testID: string; fit?: ChipFit }) {
  const tone = accessKindTone(tier);
  if (tone === null) return <TagChip testID={testID} text={text} look={warn ? "warn" : "plain"} palette={palette} fit={fit} />;
  const kind = { closed: palette.closed, restricted: palette.restricted, indigenous: palette.indigenous, private: palette.parcelPrivate }[tone];
  return <LandChip testID={testID} text={text} colour={kind} palette={palette} fit={fit} />;
}
/** The land look itself: the kind's colour in a 4 px bar down the left and laid light over the card. Shared by the land tags and the
 *  place chip of a park (T1554, owner 2026-12-13: the "In ... Park" chip is plain white while its siblings wear the map's colour). */
function LandChip({ text, colour, palette, testID, fit }: { text: string; colour: string; palette: Palette; testID: string; fit: ChipFit }) {
  return (
    <View testID={testID} style={{ ...fitStyle(fit), borderLeftWidth: 4, borderLeftColor: colour, borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box,
                                   paddingVertical: SPACE.s1, paddingHorizontal: SPACE.s2, backgroundColor: laid(colour, palette.card, LAND_TAG_TINT) }}>
      <Text numberOfLines={fit === "whole" ? undefined : 1} style={[TYPE.metaBold, { color: palette.ink }]}>{text}</Text>
    </View>
  );
}
/** how much of its colour a land tag's ground carries */
export const LAND_TAG_TINT = 0.16;

/** The chip row's box (the tags' row, T1358) and its chips' wrap: one shape for the tags and the place chips alone. */
const rowStyle = (palette: Palette, g?: RowGround) => ({ backgroundColor: g?.ground ?? palette.card, borderBottomWidth: 1, borderBottomColor: g?.rule ?? palette.line,
                                          minHeight: MIN_HIT, paddingVertical: 8, paddingHorizontal: 14, justifyContent: "center" as const });
const CHIPS = { flexDirection: "row" as const, flexWrap: "wrap" as const, alignItems: "center" as const, gap: 6 };

/** (T1558) the closed row: no wrap, so the chevron shares the chips' line */
const ONE_LINE = { ...CHIPS, flexWrap: "nowrap" as const };

const placeChipViews = (place: readonly PlaceChip[], palette: Palette, fitOf: (i: number) => ChipFit = () => "whole", from = 0) => place.map((c, i) => c.land === "park" && c.tone !== "closed"
  ? <LandChip key={`p:${c.text}`} testID={`place-chip-${c.tone}`} text={c.text} colour={palette.park} palette={palette} fit={fitOf(from + i)} />
  : <TagChip key={`p:${c.text}`} testID={`place-chip-${c.tone}`} text={c.text} look={c.tone === "closed" ? "closed" : "plain"} palette={palette} fit={fitOf(from + i)} />);

/** (T1191) The place chips alone (a part on no land with tags): the same row, said, not pressed (it opens no sentence). */
function PlaceRow({ place, palette, row }: { place: readonly PlaceChip[]; palette: Palette; row?: RowGround }) {
  return (
    <View testID="place-chips" accessible accessibilityLabel={place.map((c) => c.text).join(", ")} style={rowStyle(palette, row)}>
      <View style={CHIPS}>{placeChipViews(place, palette)}</View>
    </View>
  );
}

/** (T1358, rule 32) The tags could not load: one plain line in the chip area, in core's words, with "Try again" beside it (under it
 *  where the row has no room). */
function AccessFailed({ palette, row, again }: { palette: Palette; row?: RowGround;
  /** (T1976) ask for the file again; none: asking cannot help */
  again?: () => void }) {
  return (
    <View testID="access-notices">
      <View testID="access-failed" style={{ backgroundColor: row?.ground ?? palette.card, borderBottomWidth: 1, borderBottomColor: row?.rule ?? palette.line,
                                            paddingVertical: again ? 0 : 8, paddingHorizontal: 14, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s3 }}>
        <Text accessibilityRole="alert" style={[TYPE.meta, { color: palette.ink }]}>{ACCESS_TAGS_FAILED}</Text>
        {again && <Button palette={palette} kind="link" size="meta" label={NET_WORDS.part.retry} onPress={again} testID="access-retry" />}
      </View>
    </View>
  );
}

function TagRow({ frame, palette, place, row }: { frame: AccessFrame; palette: Palette; place: readonly PlaceChip[]; row?: RowGround }) {
  const [open, setOpen] = useState(false);
  const scale = useCappedScale();
  // (T1489, owner: "fold at large text only") two or more gentle land tags say one tag at a large text size; a tap lists them
  const fold = scale >= ACCESS_FOLD_FROM_SCALE ? foldAccessTags(frame.tags) : null;
  const loose = fold ? fold.loose : frame.tags;
  // (T1558) the chips in order: the folded one, the loose tags, the place chips; closed, the last gives way and the rest hold
  const first = fold?.folded ? 1 : 0, total = first + loose.length + place.length;
  const fitOf = (i: number): ChipFit => (open ? "whole" : i === total - 1 ? "give" : "hold");
  return (
    <View testID="access-notices">
      <Pressable testID="access-tags" onPress={() => setOpen((o) => !o)} accessibilityRole="button" aria-expanded={open}
                 accessibilityLabel={accessTagsLabel(frame, place.map((c) => c.text))}
                 style={{ ...rowStyle(palette, row), minHeight: MIN_HIT }}>
        {/* (T1558, owner 2026-12-13: "extra line for the expand button wasting space") CLOSED: the chips are one line and the
            chevron is pinned at its right end, so it never takes a line of its own; a chip too long for the room shrinks and
            ends in "…" (the chips run in order, so the last gives way first). OPEN: the chips wrap, whole, and the sentence follows. */}
        <View style={open ? CHIPS : ONE_LINE}>
          {fold?.folded && <TagChip testID="access-tag-folded" text={fold.folded.text} look="plain" palette={palette} fit={fitOf(0)} />}
          {loose.map((t, i) => (
            <LandTag key={t.tier} tier={t.tier} warn={t.warn} testID={t.warn ? "access-tag-warn" : "access-tag"} text={t.tag} palette={palette} fit={fitOf(first + i)} />
          ))}
          {/* (T1191 P3) the place chips after the access tags */}
          {placeChipViews(place, palette, fitOf, first + loose.length)}
          {/* the chevron follows the last chip, on its line, as big as the chips' words */}
          <View style={{ flexShrink: 0 }}>
            <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={TYPE.metaBold.fontSize * scale} />
          </View>
        </View>
        {open && fold?.folded && (
          <View testID="access-folded-list" style={{ ...CHIPS, marginTop: SPACE.s1 }}>
            {fold.folded.tags.map((t) => <LandTag key={t.tier} tier={t.tier} warn={false} testID="access-tag" text={t.tag} palette={palette} />)}
          </View>
        )}
        {open && <Text testID="access-text" style={[TYPE.meta, { color: palette.ink, marginTop: 6 }]}>{frame.text}</Text>}
      </Pressable>
    </View>
  );
}

function Strip({ notice, palette }: { notice: AccessNotice; palette: Palette }) {
  const [open, setOpen] = useState(false);
  const banner = notice.tier === "no_access";
  const [bar, ground] = banner ? [palette.warning, palette.noAccessBand]
    : [palette.accent, laid(palette.accent, palette.card, NO_ACCESS_BAND)];
  return (
    <Pressable testID={banner ? "access-banner" : "access-note"} onPress={() => setOpen((o) => !o)}
               accessibilityRole="button" aria-expanded={open}
               accessibilityLabel={accessLabel(notice)}
               style={{ backgroundColor: ground, borderLeftWidth: 4, borderLeftColor: bar, borderBottomWidth: 1,
                        borderBottomColor: palette.line, minHeight: 36, paddingVertical: 8, paddingLeft: 12,
                        paddingRight: 14, justifyContent: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text testID="access-title" numberOfLines={open ? undefined : 1} style={[TYPE.meta, { color: palette.ink, flex: 1 }]}>
          <Text style={TYPE.metaBold}>{notice.title}</Text>{` · ${notice.brief}`}
        </Text>
        <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </View>
      {open && (
        <Text testID="access-text" accessibilityRole={banner ? "alert" : undefined}
              style={[TYPE.meta, { color: palette.ink, marginTop: 4 }]}>{notice.text}</Text>
      )}
    </Pressable>
  );
}
