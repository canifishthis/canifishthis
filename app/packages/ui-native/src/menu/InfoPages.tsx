/**
 * The menu's reading pages — About, Sources and credits. Each draws one VM from core/menu/ and decides nothing; a link
 * only says where it goes. (Owner 2026-10-22) Display and Contact are drawn on the More tab itself (`MoreScreen`).
 */
import { Platform, View } from "react-native";
import { Chevron } from "../Chevron";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { BUILD_INFO_WORDS, CHANGELOG_WORDS, changelogVM, LICENCE_WORDS, MENU_WORDS, PRIVACY_URL, WORDS, type AboutEnvVM, type AboutVM, type SourcesVM } from "@app/core";
import { Credits } from "../Credits";
import { LicencesList } from "./Licences";
import { NoticesList } from "./Notices";
import { BREAK_ANYWHERE } from "../breakAnywhere";
import { TYPE } from "../type";
import { useCappedScale } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { hitProps } from "../regs/hit";
import { openOfficial } from "./openOfficial";
import { openLink } from "../openLink";
import { Badge, BadgeRow } from "../Badge";
import { useState } from "react";
import { Button } from "../Button";
import { BUILD_COPY_WAY, copyBuild } from "./copyBuild";

const open = (url: string) => { void openLink(url); };
/** (T285) the official Synopsis: its link on the web, our copy on a phone (openOfficial.web / .native) */
const officialAt = (url: string) => () => openOfficial(url);

/** (T243) a link on its own line is a 44 px row (the touch-target floor), its words centred in it */
const LINK_ROW = { minHeight: 44, justifyContent: "center" } as const;

export function AboutPage({ vm, palette, onSources, onReport, onChangelog, onDeveloper }: { vm: AboutVM; palette: Palette;
                            /** (T1434) a LONG PRESS on the app's version row opens the Developer card: given only in a development or staging build (`LAB_ON`); absent, the row has no handler at all */
                            onDeveloper?: () => void;
                            /** (T234 v1.1) open What's new (every version) */ onChangelog?: () => void;
                            /** (T237) open Report a problem */ onReport?: () => void;
                            /** (T235) open Sources and licences */ onSources?: () => void }) {
  const scale = useCappedScale();   // (T1201) the versions' label column, one width for every row, grows with the text
  return (
    <>
      {vm.env && <EnvBadge vm={vm.env} palette={palette} />}
      <Text style={{ ...TYPE.body, color: palette.ink }}>{vm.what}</Text>
      {/* THE AUTHORITY DISCLAIMER: boxed in ink so it cannot be read as a footnote */}
      <View testID="about-not-official" style={{ borderWidth: 1.5, borderColor: palette.ink, padding: SPACE.s3,
                                                 backgroundColor: palette.tint }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.notOfficial}</Text>
      </View>
      <Pressable {...hitProps({ w: 120, h: 44 })} onPress={officialAt(vm.official.url)} accessibilityRole="link" accessibilityLabel={vm.official.label} style={LINK_ROW}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{`${vm.official.label} ${WORDS.LINK_OUT}`}</Text>
      </Pressable>
      {onSources && (
        <Pressable {...hitProps({ w: 120, h: 44 })} testID="about-sources" onPress={onSources} accessibilityRole="link" accessibilityLabel={LICENCE_WORDS.fromAbout} style={LINK_ROW}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{LICENCE_WORDS.fromAboutLink}</Text>
            <Chevron kind="next" colour={palette.accent} size={16} />
          </View>
        </Pressable>
      )}
      <Pressable {...hitProps({ w: 120, h: 44 })} testID="about-privacy" onPress={() => open(PRIVACY_URL)} accessibilityRole="link"
                 accessibilityLabel={MENU_WORDS.about.privacy} style={LINK_ROW}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{`${MENU_WORDS.about.privacy} ${WORDS.LINK_OUT}`}</Text>
      </Pressable>
      {onReport && (
        <Pressable {...hitProps({ w: 120, h: 44 })} testID="about-report" onPress={onReport} accessibilityRole="link" accessibilityLabel={MENU_WORDS.report.fromAbout} style={LINK_ROW}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{MENU_WORDS.report.fromAbout}</Text>
        </Pressable>
      )}
      <View style={{ gap: SPACE.s2 }}>
        <Text style={{ ...TYPE.section, color: palette.sub }}>{vm.versionsTitle}</Text>
        {vm.versions.map((v) => {
          // (T1434) the app's own row (aboutVM's first) is the way into the Developer card; its value is not selectable then, or a long press would select it
          const way = onDeveloper && v.label === MENU_WORDS.about.app ? onDeveloper : undefined;
          const row = (
            <View style={{ flexDirection: "row", gap: SPACE.s3, paddingVertical: 6, borderTopWidth: 1, borderTopColor: palette.line }}>
              {/* (T1201) 104 wide at the default size; a larger text size widens every row's alike so "Regulations" is never broken in two */}
              <Text style={{ ...TYPE.small, color: palette.sub, width: 104 * scale, flexShrink: 0 }}>{v.label}</Text>
              <View style={{ flex: 1 }}>
                <Text selectable={!way} testID={`about-version-${v.label}`}
                      style={{ ...TYPE.figureMid, color: palette.ink, ...BREAK_ANYWHERE } as never}>{v.value}</Text>
                {/* (T1493 lane M) the data the build came with, when the app now uses another */}
                {v.note ? <Text selectable testID={`about-version-note-${v.label}`} style={{ ...TYPE.small, color: palette.sub }}>{v.note}</Text> : null}
              </View>
            </View>
          );
          return way
            ? <Pressable key={v.label} testID="about-developer-way" onLongPress={way} delayLongPress={600}>{row}</Pressable>
            : <View key={v.label}>{row}</View>;
        })}
      </View>
      {vm.copy && <CopyVersions palette={palette} hint={vm.copy.hint} text={vm.copy.text} />}
      {/* (T234 v1.1) every version's changes, tucked under the versions (never a More row) */}
      {onChangelog && (
        <Pressable {...hitProps({ w: 120, h: 44 })} testID="about-changelog" onPress={onChangelog} accessibilityRole="link"
                   accessibilityLabel={CHANGELOG_WORDS.open} accessibilityHint={CHANGELOG_WORDS.openHint} style={LINK_ROW}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{CHANGELOG_WORDS.open}</Text>
        </Pressable>
      )}
    </>
  );
}

/** (T1493 lane M, PROPOSAL B) under the versions: the hint and Copy (a phone: Share); then "Copied", or that it could not. */
function CopyVersions({ palette, hint, text }: { palette: Palette; hint: string; text: string }) {
  const W = BUILD_INFO_WORDS;
  const share = BUILD_COPY_WAY === "share";
  const [said, setSaid] = useState<"copied" | "failed" | null>(null);
  return (
    <View testID="about-version-copy" style={{ gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{hint}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3 }}>
        <Button palette={palette} kind="small" icon={share ? "share" : undefined} label={share ? W.share : W.copy}
                a11yLabel={share ? W.shareLabel : W.copyLabel} testID="about-version-copy-button"
                onPress={() => { void copyBuild(text).then((ok) => setSaid(ok ? (share ? null : "copied") : "failed")); }} />
        {said && <Text testID="about-version-copied" style={{ ...TYPE.small, color: said === "copied" ? palette.ink : palette.sub }}>
          {said === "copied" ? W.copied : W.copyFailed}</Text>}
      </View>
    </View>
  );
}

/** (T232) The data source's badge, small, at the head of About — a development or staging build only (T476: the rest is the Developer card). */
function EnvBadge({ vm, palette }: { vm: AboutEnvVM; palette: Palette }) {
  return (
    <BadgeRow><Badge palette={palette} label={vm.badge} testID="about-env-badge" a11yLabel={`${vm.label}: ${vm.value}`} /></BadgeRow>
  );
}

/**
 * (T167, T1380, T1100) SOURCES AND CREDITS: references only — ONE list, each publisher with its sources under it (licence,
 * the words it asks for, the exact edition or tile build in use), the fish and icon credits, then the open-source software and
 * fonts. No dates and no freshness: those are the More tab's list, drawn once.
 */
export function SourcesPage({ vm, palette }: { vm: SourcesVM; palette: Palette }) {
  return (
    <>
      <Text style={{ ...TYPE.body, color: palette.sub }}>{vm.intro}</Text>
      {/* (T1380) ONE list: a heading per publisher, its sources under it (the first list and its duplicates are gone) */}
      <LicencesList vm={vm.licences} palette={palette} />
      {/* (T43) every fish picture the app can show, credited once (the regs page's foot lists its own) */}
      <Credits palette={palette} ink={palette.sub} lines={vm.pictures.lines} label={vm.pictures.label} testID="sources-fish-credits" />
      {/* (N1) the icon set's ISC notice: the licence asks every copy to carry it */}
      <Credits palette={palette} ink={palette.sub} lines={vm.icons.lines} label={vm.icons.label} testID="sources-icon-credits" />
      {/* (T1100) every shipped package and font, its licence and our copy of its text */}
      <NoticesList vm={vm.notices} palette={palette} />
      <Pressable {...hitProps({ w: 120, h: 44 })} testID="sources-privacy" onPress={() => open(PRIVACY_URL)} accessibilityRole="link"
                 accessibilityLabel={MENU_WORDS.about.privacy} style={LINK_ROW}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{`${MENU_WORDS.about.privacy} ${WORDS.LINK_OUT}`}</Text>
      </Pressable>
    </>
  );
}

/**
 * (T234 v1.1) WHAT'S NEW — every version, newest first (core `changelogVM` over THE ONE changelog, `@app/core`
 * changelog.ts): a card per version, its date (or "Coming next"), the installed one marked, its bullets; a version with
 * none says so.
 */
export function ChangelogPage({ palette, installed }: { palette: Palette; installed: string | null }) {
  // (T723 G11) each platform reads its own notes (an iPhone is not told about Google Play); `Platform.select` is a one-value choice
  const rows = changelogVM(installed, undefined, Platform.select({ ios: "ios", web: "web", default: "android" }));
  return (
    <View testID="changelog" style={{ gap: SPACE.s3 }}>
      {rows.map((r) => (
        <View key={r.version} testID={`changelog-${r.version}`}
              style={{ gap: SPACE.s1, padding: SPACE.s3, borderWidth: r.installed ? 1.5 : 1,
                       borderColor: r.installed ? palette.ink : palette.line2, backgroundColor: palette.card }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: SPACE.s2, flexWrap: "wrap" }}>
            <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.title}</Text>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{r.when}</Text>
            {r.installed && (
              <Text testID="changelog-installed" style={{ ...TYPE.metaBold, color: palette.accent }}>{CHANGELOG_WORDS.installed}</Text>
            )}
          </View>
          {r.missing
            ? <Text style={{ ...TYPE.small, color: palette.sub }}>{r.missing}</Text>
            : r.notes.map((n, i) => <Text key={i} style={{ ...TYPE.small, color: palette.ink }}>{`• ${n}`}</Text>)}
        </View>
      ))}
    </View>
  );
}
