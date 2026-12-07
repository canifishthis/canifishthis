/**
 * (T235, T1380) THE ONE LIST of the Sources and licences page: a heading per publisher, and under it each dataset it
 * publishes, what the app shows from it, its licence (linked) and the words the licence asks for. The publisher is said once,
 * in the heading, never on a row. Draws core's `licencesVM` and decides nothing.
 */
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { LICENCE_WORDS, WORDS, type LicencesVM } from "@app/core";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { Divider } from "../Divider";
import { hitProps } from "../regs/hit";
import { openLink } from "../openLink";

/** (T1203) a long id (the tile build) breaks wherever it must at a large text size, never runs off the screen */
export const BREAK_ANYWHERE = { overflowWrap: "anywhere" } as Record<string, unknown>;
/**
 * (T1380, the owner's picture `T1380-sources-A.png`) A PUBLISHER'S HEADING: the section heading's size, in ink, a rule under it. The
 * closest shared parts are `TYPE.sectionHead` and `Divider` (a `line` rule, not the picture's ink one); no shared part joins them.
 */
export function GroupHead({ palette, children }: { palette: Palette; children: string }) {
  return (
    <View style={{ gap: SPACE.s1 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.sectionHead, color: palette.ink }}>{children}</Text>
      <Divider palette={palette} />
    </View>
  );
}

const open = (url: string) => { void openLink(url); };

/** (T243) a link on its own line is a 44 px row (the touch-target floor), its words centred in it */
const LINK_ROW = { minHeight: 44, justifyContent: "center" } as const;

/** One licence of a row: linked when it has a text to open, else its name alone. */
function LicenceLine({ name, label, url, palette }: { name: string; label: string; url: string | null; palette: Palette }) {
  return url ? (
    <Pressable {...hitProps({ w: 120, h: 44 })} onPress={() => open(url)} accessibilityRole="link"
               accessibilityLabel={LICENCE_WORDS.licenceFor(name, label)} style={LINK_ROW}>
      <Text style={{ ...TYPE.small, color: palette.accent }}>{`${LICENCE_WORDS.licence}: ${label} ${WORDS.LINK_OUT}`}</Text>
    </Pressable>
  ) : (
    <Text style={{ ...TYPE.small, color: palette.sub }}>{`${LICENCE_WORDS.licence}: ${label}`}</Text>
  );
}

export function LicencesList({ vm, palette }: { vm: LicencesVM; palette: Palette }) {
  return (
    <View testID="sources-licences" style={{ gap: SPACE.s4 }}>
      {vm.groups.map((g) => (
        <View key={g.publisher} testID={`publisher-${g.rows[0]!.k}`} style={{ gap: SPACE.s2 }}>
          <GroupHead palette={palette}>{g.publisher}</GroupHead>
          <View style={{ borderBottomWidth: 1, borderBottomColor: palette.line }}>
        {g.rows.map((r) => (
          <View key={r.k} testID={`licence-${r.k}`}
                style={{ paddingVertical: SPACE.s3 - 2, gap: 2, borderTopWidth: 1, borderTopColor: palette.line }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.name}</Text>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{`${LICENCE_WORDS.shows}: ${r.shows}`}</Text>
            {r.details.map((d) => (
              <Text key={d} selectable testID={`licence-detail-${r.k}`} style={{ ...TYPE.small, color: palette.sub, ...BREAK_ANYWHERE }}>{d}</Text>
            ))}
            <LicenceLine name={r.name} label={r.licenceLabel} url={r.licenceUrl} palette={palette} />
            {r.wording !== null && (
              <Text selectable testID={`licence-words-${r.k}`} style={{ ...TYPE.small, fontStyle: "italic", color: palette.sub }}>
                {r.wording}
              </Text>
            )}
            {r.also.map((a) => (
              <View key={a.licenceLabel} testID={`licence-also-${r.k}`} style={{ gap: 2 }}>
                <LicenceLine name={r.name} label={a.licenceLabel} url={a.licenceUrl} palette={palette} />
                {a.wording !== null && (
                  <Text selectable style={{ ...TYPE.small, fontStyle: "italic", color: palette.sub }}>{a.wording}</Text>
                )}
              </View>
            ))}
            {r.url !== null && (
              <Pressable {...hitProps({ w: 120, h: 44 })} onPress={() => open(r.url!)} accessibilityRole="link" accessibilityLabel={`${LICENCE_WORDS.open}: ${r.name}`} style={LINK_ROW}>
                <Text style={{ ...TYPE.small, color: palette.accent }}>{`${LICENCE_WORDS.open} ${WORDS.LINK_OUT}`}</Text>
              </Pressable>
            )}
            {r.files.length > 0 && (
              <View testID={`licence-files-${r.k}`} style={{ gap: 2 }}>
                <Text style={{ ...TYPE.small, color: palette.sub }}>{LICENCE_WORDS.files}</Text>
                {r.files.map((f) => (
                  <Pressable {...hitProps({ w: 120, h: 44 })} key={f.url} onPress={() => open(f.url)} accessibilityRole="link"
                             accessibilityLabel={LICENCE_WORDS.filesFor(r.name, f.label)} style={LINK_ROW}>
                    <Text style={{ ...TYPE.small, color: palette.accent }}>{`${f.label} ${WORDS.LINK_OUT}`}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ))}
          </View>
        </View>
      ))}
    </View>
  );
}
