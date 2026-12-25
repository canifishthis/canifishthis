/**
 * (T230) THE IN-SEASON BANNERS on a Regulations page: each provincial in-season change matched to this water (or part)
 * and in effect on the page's day — "In-season change (Oct 15–Nov 30): <verbatim text> — source ›". No words of its own
 * (core `inSeasonBanner`); which changes, from `@app/ui` `useInSeasonBanners`. INFORMATIONAL: drawn above the rules,
 * never changing them; the attention bar is not a water-status colour.
 *
 * (T472, owner 2026-11-07) One card line just above the species table ("In-season change (since May 16, 2025)", or
 * "3 in-season changes"), a press on it folds or opens the notices under it. Never hidden. (T1513) The line and its notices
 * are one box; "Show" / "Hide" says what a press does.
 *
 * (T694) An unread notice says so: "New · …" / "Updated · …" on the line (core `inSeasonSummary`) and a mark on its
 * card. (T700) Opened from the bell's inbox at a notice, the notices are open.
 *
 * (T899, owner 2026-11-19: "in season notices should default open") OPEN BY DEFAULT: every open of the page shows each
 * notice under the line; a press on the line still folds them, a second opens them again.
 *
 * (T1167, owner 2026-11-25 "Banner only, but louder"; 2026-11-26 "A: warning amber with a mark") A notice IN FORCE wears
 * the page's WARNING amber, as the no-access block does (`palette.warning` bar, its band `palette.noAccessBand` as the
 * ground, the words ink) and the caution mark (core `warn`, hidden from a screen reader), and the Keep tab's status line
 * points at it (`InSeasonYear`); one in the two weeks before its stated range reads "Upcoming …" with its dates and stays
 * grey (owner "A: grey, as pictured"). First on the page, above the answer, either way.
 */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Icon } from "../icons";
import { INSEASON_WORDS, inSeasonLineTone, inSeasonSourcesOf, inSeasonSummary, type InSeasonBannerVM, type InSeasonTone } from "@app/core";
import { useInSeasonFocus } from "@app/ui";
import { LABEL_PROPS, TYPE } from "../type";
import { GUTTER, RADIUS, SPACE, type Palette } from "../theme";
import { MIN_HIT } from "./hit";
import { SourceRow } from "../SourceRow";

export function InSeasonBanners({ banners: all, palette }: { banners: readonly InSeasonBannerVM[]; palette: Palette }) {
  // (T318) a change with no words of its own is never drawn as an empty card with only its link (owner's phone, 0.3.0)
  const banners = all.filter((b) => b.text.trim());
  const [open, setOpen] = useState(true);   // (T899) open on every open of the page
  const focused = useInSeasonFocus(banners.map((b) => b.id));
  useEffect(() => { if (focused) setOpen(true); }, [focused]);
  const summary = inSeasonSummary(banners);
  if (!summary) return null;
  // (T1167) a tone's bar and ground: the warning amber's (in force) or grey (upcoming)
  const look = (t: InSeasonTone) => (t === "warn" ? { borderLeftColor: palette.warning, backgroundColor: palette.noAccessBand }
    : { borderLeftColor: palette.sub, backgroundColor: palette.tint });
  const line = inSeasonLineTone(banners);
  const one = banners.length === 1;
  // (T1513, owner 2026-12-10 "A: Hide/Show at right") ONE BOX: the header and the notices in one frame (one bar, one ground),
  // the title said once (one notice: its head is the header, not said again over its text), "Show" / "Hide" with a larger
  // chevron at the header's right; the whole header one press at least 48 px tall
  return (
    <View testID="inseason-banners" style={{ marginTop: SPACE.s3, marginBottom: 2, marginHorizontal: GUTTER, borderRadius: RADIUS.box,
                                             borderLeftWidth: 6, paddingHorizontal: SPACE.s3, ...look(line.tone) }}>
      <Pressable testID="inseason-line" onPress={() => setOpen((o) => !o)} accessibilityRole="button" aria-expanded={open}
                 accessibilityLabel={summary}
                 style={{ minHeight: MIN_HIT + SPACE.s1, paddingVertical: SPACE.s2, justifyContent: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
          {line.warn && <Text testID="inseason-warn" aria-hidden style={[TYPE.regsBodyBold, { color: palette.ink }]}>{line.warn}</Text>}
          <Text testID="inseason-summary" style={[TYPE.regsBodyBold, { color: palette.ink, flex: 1 }]}>{summary}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
            <Text testID="inseason-toggle" {...LABEL_PROPS} style={[TYPE.metaBold, { color: palette.accent }]}>{open ? INSEASON_WORDS.hide : INSEASON_WORDS.show}</Text>
            <Icon name={open ? "collapse" : "expand"} colour={palette.accent} size={20} />
          </View>
        </View>
      </Pressable>
      {open && banners.map((b, i) => (
        <View key={b.id} testID="inseason-banner"
              style={{ paddingTop: SPACE.s2, paddingBottom: SPACE.s2, ...(i === 0 ? { borderTopWidth: 1, borderTopColor: palette.line2 } : {}),
                       ...(b.tone !== line.tone ? look(b.tone) : {}) }}>
          {b.mark && (
            <Text testID="inseason-mark" style={[TYPE.metaBold, { color: palette.ink, marginBottom: 2 }]}>{b.mark}</Text>
          )}
          {/* (T1767) on a side creek: the river the Province's words are about, above them */}
          {b.river && <Text testID="inseason-river" style={[TYPE.metaBold, { color: palette.ink, marginBottom: SPACE.s1 }]}>{b.river}</Text>}
          <Text accessibilityRole="alert" style={[TYPE.regsBody, { color: palette.ink }]}>
            {!one && b.warn && <Text testID="inseason-banner-warn" aria-hidden style={TYPE.regsBodyBold}>{`${b.warn} `}</Text>}
            {!one && <Text style={TYPE.regsBodyBold}>{b.head}: </Text>}
            {b.text}
          </Text>
          {/* (T518) where on this water, in the change's own ends, when it covers only part of the page */}
          {b.where && <Text testID="inseason-where" style={[TYPE.metaBold, { color: palette.ink, marginTop: 4 }]}>{b.where}</Text>}
          <Text style={[TYPE.meta, { color: palette.sub, marginTop: 4 }]}>{b.note}</Text>
          {/* (T1031 item 3) the notice's page as the one Source line: "Source  B.C. in-season changes ↗" */}
          <SourceRow vm={inSeasonSourcesOf(b)} palette={palette} testID="inseason-source" />
        </View>
      ))}
    </View>
  );
}

/** (T1967) The page was opened at a notice in the bell, and the picked day is not one of its days (`useInSeasonOtherDay`): its days, in the
 *  quiet notice's look. */
export function InSeasonOtherDay({ line, palette }: { line: string; palette: Palette }) {
  return (
    <View testID="inseason-other-day" style={{ marginTop: SPACE.s3, marginHorizontal: GUTTER, borderRadius: RADIUS.box, borderLeftWidth: 6,
                                               padding: SPACE.s3, borderLeftColor: palette.sub, backgroundColor: palette.tint }}>
      <Text accessibilityLiveRegion="polite" style={[TYPE.regsBodyBold, { color: palette.ink }]}>{line}</Text>
    </View>
  );
}

/**
 * (T1658) The changes came and the file that says which waters they are on did not: no notice can be drawn on its page, so
 * the page says that instead of nothing (a missed closure reads as "no change"). The in-force notice's own look and place.
 */
export function InSeasonMissing({ url, palette }: { url: string; palette: Palette }) {
  return (
    <View testID="inseason-missing" style={{ marginTop: SPACE.s3, marginHorizontal: GUTTER, borderRadius: RADIUS.box,
                                             borderLeftWidth: 6, padding: SPACE.s3, borderLeftColor: palette.warning,
                                             backgroundColor: palette.noAccessBand }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Text aria-hidden style={[TYPE.regsBodyBold, { color: palette.ink }]}>{INSEASON_WORDS.warn}</Text>
        <Text accessibilityRole="alert" style={[TYPE.regsBodyBold, { color: palette.ink, flex: 1 }]}>{INSEASON_WORDS.missing}</Text>
      </View>
      <Text style={[TYPE.regsBody, { color: palette.ink, marginTop: SPACE.s1 }]}>{INSEASON_WORDS.missingNote}</Text>
      <SourceRow vm={inSeasonSourcesOf({ url })} palette={palette} testID="inseason-missing-source" />
    </View>
  );
}
