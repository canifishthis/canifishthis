/**
 * (T230) THE IN-SEASON BANNERS on a Regulations page: each provincial in-season change matched to this water (or part)
 * and in effect on the page's day — "In-season change (Oct 15–Nov 30): <verbatim text> — source ›". No words of its own
 * (core `inSeasonBanner`); which changes, from `@app/ui` `useInSeasonBanners`. INFORMATIONAL: drawn above the rules,
 * never changing them; the attention bar is not a water-status colour.
 *
 * (T472, owner 2026-11-07) One card line just above the species table ("In-season change (since May 16, 2025) · see", or
 * "3 in-season changes · see"), the Access notice strip's pattern — a press on it folds or opens the notices under it.
 * Never hidden.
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
import { INSEASON_WORDS, P1_WORDS, inSeasonLineTone, inSeasonSourcesOf, inSeasonSummary, type InSeasonBannerVM, type InSeasonTone } from "@app/core";
import { p1Look } from "./proposal";
import { useInSeasonFocus } from "@app/ui";
import { TYPE } from "../type";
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
  const p1 = p1Look("1513");
  if (p1) return <P1Notice look={p1} banners={banners} summary={summary} open={open} setOpen={setOpen} palette={palette} ground={look(line.tone)} warn={line.warn} />;
  return (
    <View testID="inseason-banners">
      <Pressable testID="inseason-line" onPress={() => setOpen((o) => !o)} accessibilityRole="button" aria-expanded={open}
                 accessibilityLabel={summary}
                 style={{ marginTop: 10, marginBottom: 2, marginHorizontal: GUTTER, borderRadius: RADIUS.box,
                          borderLeftWidth: 6, ...look(line.tone),
                          minHeight: 44, paddingVertical: 8, paddingLeft: 12, paddingRight: 14, justifyContent: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {line.warn && <Text testID="inseason-warn" aria-hidden style={[TYPE.regsBodyBold, { color: palette.ink }]}>{line.warn}</Text>}
          <Text testID="inseason-summary" style={[TYPE.regsBodyBold, { color: palette.ink, flex: 1 }]}>{summary}</Text>
          <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
        </View>
      </Pressable>
      {open && banners.map((b) => (
        <View key={b.id} testID="inseason-banner"
              style={{ marginTop: 10, marginBottom: 2, marginHorizontal: GUTTER, borderRadius: RADIUS.box,
                       borderLeftWidth: 6, ...look(b.tone),
                       paddingTop: 10, paddingBottom: 4, paddingLeft: 12, paddingRight: 14 }}>
          {b.mark && (
            <Text testID="inseason-mark" style={[TYPE.metaBold, { color: palette.ink, marginBottom: 2 }]}>{b.mark}</Text>
          )}
          <Text accessibilityRole="alert" style={[TYPE.regsBody, { color: palette.ink }]}>
            {b.warn && <Text testID="inseason-banner-warn" aria-hidden style={TYPE.regsBodyBold}>{`${b.warn} `}</Text>}
            <Text style={TYPE.regsBodyBold}>{b.head}: </Text>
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

/**
 * (0.12.1 proposal T1513, lane P1) THE NOTICE AS ONE BOX, by the option shown (`?p1513=`): the header and its text in one
 * frame, the title said once, no "· see". A: "Hide ⌃" / "Show ⌄" words at the header's right. B: a full-width "Hide the
 * notice" / "Show the notice" row at the box's foot. C: a larger chevron at the header's left, the text indented under the
 * title. The whole header is one 48 px press in every option.
 */
function P1Notice({ look, banners, summary, open, setOpen, palette, ground, warn }: {
  look: "a" | "b" | "c" | "d"; banners: readonly InSeasonBannerVM[]; summary: string; open: boolean; setOpen: (f: (o: boolean) => boolean) => void;
  palette: Palette; ground: object; warn: string | null }) {
  const title = summary.replace(` · ${INSEASON_WORDS.see}`, "");
  const one = banners.length === 1;
  const toggle = () => setOpen((o) => !o);
  const indent = look === "c" ? SPACE.s6 : warn ? SPACE.s5 : 0;
  const head = (
    <Pressable testID="inseason-line" onPress={toggle} accessibilityRole="button" aria-expanded={open} accessibilityLabel={title}
               style={{ minHeight: MIN_HIT + SPACE.s1, paddingVertical: SPACE.s2, justifyContent: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {look === "c" && <Icon name={open ? "expand" : "next"} colour={palette.ink} size={24} />}
        {warn && <Text testID="inseason-warn" aria-hidden style={[TYPE.regsBodyBold, { color: palette.ink }]}>{warn}</Text>}
        <Text testID="inseason-summary" style={[TYPE.regsBodyBold, { color: palette.ink, flex: 1 }]}>{title}</Text>
        {look === "a" && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={[TYPE.metaBold, { color: palette.accent }]}>{open ? P1_WORDS.hide : P1_WORDS.show}</Text>
            <Icon name={open ? "collapse" : "expand"} colour={palette.accent} size={20} />
          </View>
        )}
      </View>
    </Pressable>
  );
  const foot = look === "b" && (
    <Pressable testID="inseason-foot" onPress={toggle} accessibilityRole="button" aria-expanded={open}
               style={{ minHeight: MIN_HIT + SPACE.s1, marginTop: open ? SPACE.s2 : 0, borderTopWidth: 1, borderTopColor: palette.line2, flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
      <Text style={[TYPE.metaBold, { color: palette.accent }]}>{open ? P1_WORDS.hideNotice : P1_WORDS.showNotice}</Text>
      <Icon name={open ? "collapse" : "expand"} colour={palette.accent} size={20} />
    </Pressable>
  );
  return (
    <View testID="inseason-banners" style={[{ marginTop: SPACE.s3, marginHorizontal: GUTTER, borderRadius: RADIUS.box, borderLeftWidth: 6,
                                             paddingLeft: SPACE.s3, paddingRight: SPACE.s3 }, ground]}>
      {head}
      {open && banners.map((b, i) => (
        <View key={b.id} testID="inseason-banner" style={{ paddingLeft: indent, paddingBottom: SPACE.s2,
                                                         ...(i === 0 && look !== "c" ? { borderTopWidth: 1, borderTopColor: palette.line2, paddingTop: SPACE.s2 } : { paddingTop: 0 }) }}>
          {b.mark && <Text testID="inseason-mark" style={[TYPE.metaBold, { color: palette.ink }]}>{b.mark}</Text>}
          <Text accessibilityRole="alert" style={[TYPE.regsBody, { color: palette.ink }]}>
            {!one && <Text style={TYPE.regsBodyBold}>{b.head}: </Text>}
            {b.text}
          </Text>
          {b.where && <Text testID="inseason-where" style={[TYPE.metaBold, { color: palette.ink, marginTop: 4 }]}>{b.where}</Text>}
          <Text style={[TYPE.meta, { color: palette.sub, marginTop: 4 }]}>{b.note}</Text>
          <SourceRow vm={inSeasonSourcesOf(b)} palette={palette} testID="inseason-source" />
        </View>
      ))}
      {foot}
    </View>
  );
}
