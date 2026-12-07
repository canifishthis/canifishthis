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
import { ScrollView, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { accessLabel, accessTagsLabel, ACCESS_TAGS_FAILED, type AccessDraw, type AccessFrame, type AccessNotice } from "@app/core";
import { TYPE } from "../type";
import { NO_ACCESS_BAND, laid, type Palette } from "../theme";
import { Icon } from "../icons";
import { useCappedScale } from "../textScale";

/**
 * (T1358, owner 2026-12-01, T1191 option A) THE TAGS: a chip row pinned in the sticky header, drawn exactly as Python wrote
 * them (T1357: the words, the order, which chip is the warning) — this component decides nothing. `No public access` (the
 * frame's `warn`) wears the warning amber, the rest are plain chips; a tap on the row opens the sentence under it, a second
 * tap closes it. A screen reader says the chips, then the sentence.
 *
 * Only a release with no `access-tags` file arrives as `banner`: the 0.10 strips below, kept for it alone (said once, at
 * `regsAccessDraw`).
 */
export function AccessNoticeBlock({ access, palette, oneRow = false }: { access: AccessDraw; palette: Palette;
  /** (T1418 MOCK, look B) the tags are one row that scrolls sideways */
  oneRow?: boolean }) {
  if (access.kind === "failed") return <AccessFailed palette={palette} />;
  if (access.kind === "tags") return access.frame.tags.length ? <TagRow frame={access.frame} palette={palette} oneRow={oneRow} /> : null;
  if (!access.notices.length) return null;
  return (
    <View testID="access-notices">
      {access.notices.map((n) => <Strip key={n.tier} notice={n} palette={palette} />)}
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

function TagRow({ frame, palette, oneRow = false }: { frame: AccessFrame; palette: Palette; oneRow?: boolean }) {
  const [open, setOpen] = useState(false);
  const scale = useCappedScale();
  const chips = frame.tags.map((t) => (
    <View key={t.tier} testID={t.warn ? "access-tag-warn" : "access-tag"}
          style={{ borderRadius: palette.r.pill, borderWidth: 1.5, paddingVertical: 4, paddingHorizontal: 10,
                   borderColor: t.warn ? palette.warning : palette.sub,
                   backgroundColor: t.warn ? palette.noAccessBand : palette.card }}>
      <Text style={[TYPE.metaBold, { color: palette.ink }]}>{t.tag}</Text>
    </View>
  ));
  const chevron = <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={TYPE.metaBold.fontSize * scale} />;
  if (oneRow) return (
    <View testID="access-notices" style={{ backgroundColor: palette.card, borderBottomWidth: 1, borderBottomColor: palette.line }}>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}
                    contentContainerStyle={{ paddingVertical: 8, paddingLeft: 14, paddingRight: 6, gap: 6, flexDirection: "row", alignItems: "center" }}>
          {chips}
        </ScrollView>
        <Pressable testID="access-tags" onPress={() => setOpen((o) => !o)} accessibilityRole="button" aria-expanded={open}
                   accessibilityLabel={accessTagsLabel(frame)} style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center", paddingRight: 8 }}>
          {chevron}
        </Pressable>
      </View>
      {open && <Text testID="access-text" style={[TYPE.meta, { color: palette.ink, marginHorizontal: 14, marginBottom: 8 }]}>{frame.text}</Text>}
    </View>
  );
  return (
    <View testID="access-notices">
      <Pressable testID="access-tags" onPress={() => setOpen((o) => !o)} accessibilityRole="button" aria-expanded={open}
                 accessibilityLabel={accessTagsLabel(frame)}
                 style={{ backgroundColor: palette.card, borderBottomWidth: 1, borderBottomColor: palette.line, minHeight: 44,
                          paddingVertical: 8, paddingHorizontal: 14, justifyContent: "center" }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
            {frame.tags.map((t) => (
              <View key={t.tier} testID={t.warn ? "access-tag-warn" : "access-tag"}
                    style={{ borderRadius: palette.r.pill, borderWidth: 1.5, paddingVertical: 4, paddingHorizontal: 10,
                             borderColor: t.warn ? palette.warning : palette.sub,
                             backgroundColor: t.warn ? palette.noAccessBand : palette.card }}>
                <Text style={[TYPE.metaBold, { color: palette.ink }]}>{t.tag}</Text>
              </View>
            ))}
          {/* the chevron follows the last chip, on its line, as big as the chips' words */}
          <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={TYPE.metaBold.fontSize * scale} />
        </View>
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
