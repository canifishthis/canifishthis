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
import { accessLabel, accessTagsLabel, foldAccessTags, accessKindTone, readableOn, ACCESS_TAGS_FAILED, type AccessDraw, type AccessFrame, type AccessNotice, type PlaceChip } from "@app/core";
import { TYPE } from "../type";
import { NO_ACCESS_BAND, laid, type Palette } from "../theme";
import { Icon } from "../icons";
import { useCappedScale } from "../textScale";
import { MIN_HIT } from "./hit";
import { proposal } from "../proposal";

/**
 * (T1358, owner 2026-12-01, T1191 option A) THE TAGS: a chip row pinned in the sticky header, drawn exactly as Python wrote
 * them (T1357: the words, the order, which chip is the warning) — this component decides nothing. `No public access` (the
 * frame's `warn`) wears the warning amber, the rest are plain chips; a tap on the row opens the sentence under it, a second
 * tap closes it. A screen reader says the chips, then the sentence.
 *
 * Only a release with no `access-tags` file arrives as `banner`: the 0.10 strips below, kept for it alone (said once, at
 * `regsAccessDraw`).
 */
export function AccessNoticeBlock({ access, palette, place = [] }: { access: AccessDraw; palette: Palette;
  /** (T1191, owner P3: "area names plus ranked chips") the page's place chips (`@app/ui` `usePlaceChips`), drawn AFTER the
   *  access tags in the same row; none: a release without the place facts */
  place?: readonly PlaceChip[];
}) {
  if (access.kind === "failed") return <><AccessFailed palette={palette} />{place.length > 0 && <PlaceRow place={place} palette={palette} />}</>;
  if (access.kind === "tags") return access.frame.tags.length ? <TagRow frame={access.frame} palette={palette} place={place} />
    : place.length ? <PlaceRow place={place} palette={palette} /> : null;
  if (!access.notices.length) return place.length ? <PlaceRow place={place} palette={palette} /> : null;
  return (
    <View testID="access-notices">
      {access.notices.map((n) => <Strip key={n.tier} notice={n} palette={palette} />)}
      {place.length > 0 && <PlaceRow place={place} palette={palette} />}
    </View>
  );
}

/** One chip of the row: the access tags' geometry (T1358), its frame by what it says — the warning amber on its tint for
 *  `No public access`, the closed red for a closed place chip, the muted frame otherwise. Not pressable (the row is). */
function TagChip({ text, look, palette, testID, capped = false, tier }: { text: string; look: "warn" | "closed" | "plain"; palette: Palette; testID: string;
  /** (T1489 PROPOSAL c) the chip's words keep their normal size at a large OS text size */ capped?: boolean;
  /** (T1489 round 2) a land tag's kind: with `?p=t1489k:a|b|c` the chip is coloured by it */ tier?: string }) {
  const kindLook = (proposal("t1489k") ?? "a") as "a" | "b" | "c";   // round 3: A is the default (owner pick); `t1489k:b|c` still shows the others
  const tone = kindLook && tier ? accessKindTone(tier) : null;
  if (kindLook && tone !== null) {
    const kind = { closed: palette.closed, restricted: palette.restricted, indigenous: palette.indigenous, private: palette.parcelPrivate }[tone];
    const words = { maxFontSizeMultiplier: capped ? 1 : undefined } as const;
    if (kindLook === "a") {
      return (
        <View testID={testID} style={{ borderLeftWidth: 4, borderLeftColor: kind, borderWidth: 1, borderColor: palette.line2, borderRadius: 0,
                                       paddingVertical: 4, paddingHorizontal: 10, backgroundColor: laid(kind, palette.card, 0.16) }}>
          <Text {...words} style={[TYPE.metaBold, { color: palette.ink }]}>{text}</Text>
        </View>
      );
    }
    if (kindLook === "b") {
      return (
        <View testID={testID} style={{ borderWidth: 1.5, borderColor: kind, borderRadius: 0, paddingVertical: 4, paddingHorizontal: 10,
                                       backgroundColor: palette.card, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, backgroundColor: kind }} />
          <Text {...words} style={[TYPE.metaBold, { color: palette.ink }]}>{text}</Text>
        </View>
      );
    }
    return (
      <View testID={testID} style={{ borderRadius: 0, paddingVertical: 5, paddingHorizontal: 10, backgroundColor: kind }}>
        <Text {...words} style={[TYPE.metaBold, { color: readableOn(kind, palette.ink, palette.card) }]}>{text}</Text>
      </View>
    );
  }
  return (
    <View testID={testID}
          style={{ borderRadius: palette.r.pill, borderWidth: 1.5, paddingVertical: 4, paddingHorizontal: 10,
                   borderColor: look === "warn" ? palette.warning : look === "closed" ? palette.closed : palette.sub,
                   backgroundColor: look === "warn" ? palette.noAccessBand : palette.card }}>
      <Text maxFontSizeMultiplier={capped ? 1 : undefined} style={[TYPE.metaBold, { color: palette.ink }]}>{text}</Text>
    </View>
  );
}

/** The chip row's box (the tags' row, T1358) and its chips' wrap: one shape for the tags and the place chips alone. */
const rowStyle = (palette: Palette) => ({ backgroundColor: palette.card, borderBottomWidth: 1, borderBottomColor: palette.line,
                                          minHeight: MIN_HIT, paddingVertical: 8, paddingHorizontal: 14, justifyContent: "center" as const });
const CHIPS = { flexDirection: "row" as const, flexWrap: "wrap" as const, alignItems: "center" as const, gap: 6 };

const placeChipViews = (place: readonly PlaceChip[], palette: Palette) => place.map((c) => (
  <TagChip key={`p:${c.text}`} testID={`place-chip-${c.tone}`} text={c.text} look={c.tone === "closed" ? "closed" : "plain"} palette={palette} />
));

/** (T1191) The place chips alone (a part on no land with tags): the same row, said, not pressed (it opens no sentence). */
function PlaceRow({ place, palette }: { place: readonly PlaceChip[]; palette: Palette }) {
  return (
    <View testID="place-chips" accessible accessibilityLabel={place.map((c) => c.text).join(", ")} style={rowStyle(palette)}>
      <View style={CHIPS}>{placeChipViews(place, palette)}</View>
    </View>
  );
}

/** (T1358, rule 32) The tags could not load: one plain line in the chip area, in core's words. */
function AccessFailed({ palette }: { palette: Palette }) {
  return (
    <View testID="access-notices">
      <View testID="access-failed" style={{ backgroundColor: palette.card, borderBottomWidth: 1, borderBottomColor: palette.line,
                                            paddingVertical: 8, paddingHorizontal: 14 }}>
        <Text accessibilityRole="alert" style={[TYPE.meta, { color: palette.ink }]}>{ACCESS_TAGS_FAILED}</Text>
      </View>
    </View>
  );
}

function TagRow({ frame, palette, place }: { frame: AccessFrame; palette: Palette; place: readonly PlaceChip[] }) {
  const [open, setOpen] = useState(false);
  const scale = useCappedScale();
  // (T1489 PROPOSAL, a web dev switch `?p=t1489:a|b|c|d`; none: today's row) a = fold two or more land tags into one, always ·
  // b = the same, only at a large OS text size · c = keep the chips, their words held at the normal size · d = fold, naming the kinds
  const pick = proposal("t1489") ?? "b";   // round 3: fold at large text only is the default
  const folds = pick === "a" || pick === "d" || (pick === "b" && scale >= 1.15);
  const fold = folds ? foldAccessTags(frame.tags, pick === "d" ? "names" : "count") : null;
  const loose = fold ? fold.loose : frame.tags;
  return (
    <View testID="access-notices">
      <Pressable testID="access-tags" onPress={() => setOpen((o) => !o)} accessibilityRole="button" aria-expanded={open}
                 accessibilityLabel={accessTagsLabel(frame, place.map((c) => c.text))}
                 style={{ ...rowStyle(palette), minHeight: MIN_HIT }}>
        <View style={CHIPS}>
            {fold?.folded && <TagChip testID="access-tag-folded" text={fold.folded.text} look="plain" palette={palette} />}
            {loose.map((t) => (
              <TagChip key={t.tier} tier={t.tier} testID={t.warn ? "access-tag-warn" : "access-tag"} text={t.tag} look={t.warn ? "warn" : "plain"} palette={palette}
                       capped={pick === "c"} />
            ))}
            {/* (T1191 P3) the place chips after the access tags */}
            {placeChipViews(place, palette)}
          {/* the chevron follows the last chip, on its line, as big as the chips' words */}
          <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={TYPE.metaBold.fontSize * scale} />
        </View>
        {open && fold?.folded && (
          <View testID="access-folded-list" style={{ ...CHIPS, marginTop: 6 }}>
            {fold.folded.tags.map((t) => <TagChip key={t.tier} tier={t.tier} testID="access-tag" text={t.tag} look="plain" palette={palette} />)}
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
