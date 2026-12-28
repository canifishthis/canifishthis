/**
 * (T238, owner 2026-10-29) MORE → OFFLINE MAPS: storage used; the fixed first row "Regulations: all of B.C." (always
 * available offline — no action, ever); the map (one province-wide file today) and the regions listed as parts of it
 * until the map is split by region (T85/T202); on a phone the release download (progress, Resume now: asked first) and the Wi-Fi-only
 * setting; (T1154, T1411) the satellite kept by area (a phone's saved corridors), each with its bar while it downloads and
 * its one action (Stop, Remove). Draws `offlineVM` (core offline.ts) through `useOfflineMaps` (@app/ui); decides nothing.
 * Every press is named and reaches 44 × 44.
 */
import { useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import type { OfflineControls } from "@app/ui";
import type { ChartRowVM, OfflineRowVM, OfflineVM } from "@app/core";
import { Icon } from "../icons";
import { Button } from "../Button";
import { CorridorRoomLine } from "../corridors/CorridorRoomLine";
import { hitProps } from "../regs/hit";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";

function Bar({ value, palette }: { value: number; palette: Palette }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <View accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          style={{ height: 4, backgroundColor: palette.line, marginTop: SPACE.s1 }}>
      <View style={{ width: `${pct}%`, height: 4, backgroundColor: palette.accent }} />
    </View>
  );
}

/** (T1582) the row's share of the phone's whole figure: a muted bar, never accent (accent is for what you can tap) */
function ShareBar({ share, palette }: { share: number; palette: Palette }) {
  const pct = Math.max(1, Math.round(Math.max(0, Math.min(1, share)) * 100));
  return (
    <View testID="offline-share" style={{ height: 4, backgroundColor: palette.line, marginTop: SPACE.s1 }}>
      <View style={{ width: `${pct}%`, height: 4, backgroundColor: palette.sub }} />
    </View>
  );
}

function Row({ r, palette, first, strong, calm, onAct, onAlso }: {
  r: OfflineRowVM | ChartRowVM; palette: Palette; first: boolean; strong?: boolean;
  /** (T1411) the row's one action pressed (a row with `act`) */
  onAct?: () => void;
  /** (T1911) a list of like rows: every button one width, and Remove as quiet as the rest (what it deletes can be had again) */
  calm?: boolean;
  /** (T1911) its second action pressed (`also`) */
  onAlso?: () => void;
}) {
  const words = (
    <View testID={`offline-row-${r.k}`} accessible accessibilityLabel={r.aloud} style={{ flex: 1, gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: SPACE.s3 }}>
        <Text style={{ ...TYPE.bodyStrong, fontSize: strong ? 15.5 : 14.5, color: palette.ink, flex: 1 }}>{r.name}</Text>
        {r.size && <Text style={{ ...TYPE.metaBold, color: palette.ink }}>{r.size}</Text>}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1, flexWrap: "wrap" }}>
        {r.kept && <Icon name="check" colour={palette.open} size={16} />}
        <Text testID={`offline-state-${r.k}`} style={{ ...TYPE.small, color: r.kept ? palette.ink : palette.sub }}>{r.state}</Text>
      </View>
      {r.progress !== undefined && <Bar value={r.progress} palette={palette} />}
      {r.share !== undefined && <ShareBar share={r.share} palette={palette} />}
    </View>
  );
  return (
    <View style={{ paddingVertical: SPACE.s2, borderTopWidth: first ? 0 : 1, borderTopColor: palette.line, minHeight: strong ? 52 : 44,
                   flexDirection: "row", alignItems: "center", gap: SPACE.s3 }}>
      {words}
      {/* (T1411) Remove is the danger kind (it deletes what is kept); Stop the way out of a download */}
      {r.act && onAct && (
        <View style={{ alignItems: "center", gap: SPACE.s1 }}>
        <Button palette={palette} label={r.act.label} a11yLabel={r.act.aloud} onPress={onAct} grow={false}
                kind={r.act.action === "remove" && !calm ? "danger" : "ghost"} {...(calm ? { style: { minWidth: 104 } } : {})} testID={`offline-act-${r.k}`} />
        {"also" in r && r.also && onAlso && (
          <Button palette={palette} kind="link" size="meta" label={r.also.label} a11yLabel={r.also.aloud} onPress={onAlso} testID={`offline-also-${r.k}`} />
        )}
        </View>
      )}
    </View>
  );
}

function Kicker({ palette, children }: { palette: Palette; children: string }) {
  return <Text accessibilityRole="header" style={{ ...TYPE.section, color: palette.sub }}>{children}</Text>;
}

/** (T1696) "Resume now": the bell's question about mobile data first (its words), then the download. */
function ResumeUpdate({ r, onResume, palette }: {
  r: NonNullable<NonNullable<OfflineVM["update"]>["resume"]>; onResume: () => void; palette: Palette;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) return (
    <Pressable testID="offline-update-resume" onPress={() => setAsking(true)} accessibilityRole="button"
               accessibilityLabel={r.label} {...hitProps({ w: 120, h: 32 })}
               style={{ alignSelf: "flex-start", minHeight: 32, justifyContent: "center" }}>
      <Text style={{ ...TYPE.metaBold, color: palette.accent }}>{r.label}</Text>
    </Pressable>
  );
  return (
    <View testID="offline-update-ask" style={{ gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.body, color: palette.ink }}>{r.confirm.text}</Text>
      <Button palette={palette} label={r.confirm.yes} testID="offline-update-yes" onPress={() => { setAsking(false); onResume(); }} />
      <Button palette={palette} label={r.confirm.no} testID="offline-update-no" kind="ghost" onPress={() => setAsking(false)} />
    </View>
  );
}

export function OfflinePage({ c, palette }: { c: OfflineControls; palette: Palette }) {
  const v = c.vm;
  return (
    <View testID="offline-page" style={{ gap: SPACE.s4 }}>
      <Text style={{ ...TYPE.body, color: palette.ink }}>{v.intro}</Text>
      {v.total && (
        <View testID="offline-total" accessible accessibilityLabel={v.total.aloud}
              style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingVertical: SPACE.s2,
                       borderTopWidth: 1.5, borderBottomWidth: 1, borderTopColor: palette.ink, borderBottomColor: palette.line }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{v.total.label}</Text>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{v.total.value}</Text>
        </View>
      )}
      {v.unread && <Text testID="offline-unread" style={{ ...TYPE.small, color: palette.ink }}>{v.unread}</Text>}
      {/* (T1582, owner 2026-12-14 "D: every part named") a phone that has read its folders: one list that names every part of the
          total, largest first, each with its share; it takes the place of the three rows below */}
      {v.breakdown ? (
        <View testID="offline-breakdown" style={{ gap: SPACE.s1 }}>
          <Kicker palette={palette}>{v.breakdown.head}</Kicker>
          <View>{v.breakdown.rows.map((r, i) => <Row key={r.k} r={r} palette={palette} first={i === 0} />)}</View>
        </View>
      ) : (
        /* the fixed first row: the regulations for all of B.C. — always kept, never a choice */
        <View style={{ paddingHorizontal: SPACE.s3, borderLeftWidth: 3, borderLeftColor: palette.open, backgroundColor: palette.tint }}>
          <Row r={v.regs} palette={palette} first strong />
        </View>
      )}
      {v.update && (
        <View testID="offline-update" style={{ gap: SPACE.s1, paddingVertical: SPACE.s2, paddingHorizontal: SPACE.s3,
                                               borderLeftWidth: 3, borderLeftColor: palette.accent, backgroundColor: palette.tint }}>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{v.update.line}</Text>
          {v.update.progress !== null && <Bar value={v.update.progress} palette={palette} />}
          {v.update.resume && <ResumeUpdate r={v.update.resume} onResume={c.resume} palette={palette} />}
        </View>
      )}
      {!v.breakdown && v.book && <Row r={v.book} palette={palette} first />}
      {!v.breakdown && <Row r={v.map} palette={palette} first />}
      {/* (T1911) the depth charts a reader may save, region by region */}
      {v.charts && (
        <View testID="offline-charts" style={{ gap: SPACE.s1 }}>
          <Kicker palette={palette}>{v.charts.head}</Kicker>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{v.charts.intro}</Text>
          <View>
            {v.charts.rows.map((r, i) => <Row key={r.k} r={r} palette={palette} first={i === 0} calm
                                                    onAct={() => c.charts(r.act.id, r.act.action)} onAlso={r.also && (() => c.charts(r.also!.id, r.also!.action))} />)}
          </View>
        </View>
      )}
      {/* (T1911) the same regions again would say only that the one map is on this phone: left out where the charts' rows are */}
      {!v.charts && <View style={{ gap: SPACE.s1 }}>
        <Kicker palette={palette}>{v.regionsHead}</Kicker>
        <View>
          {v.regions.map((r, i) => <Row key={r.k} r={r} palette={palette} first={i === 0} />)}
        </View>
      </View>}
      {/* (T1154, T1411) the satellite kept by area: a phone's saved corridors, only when one is held */}
      {v.imagery && (
        <View testID="offline-imagery" style={{ gap: SPACE.s1 }}>
          <Kicker palette={palette}>{v.imagery.head}</Kicker>
          {/* (T1503) the device's satellite space: used, and the river left to save */}
          <CorridorRoomLine palette={palette} />
          <View>
            {v.imagery.rows.map((r, i) => (
              <Row key={r.k} r={r} palette={palette} first={i === 0}
                   onAct={r.act ? () => c.imagery(r.act!.id, r.act!.action) : undefined} />
            ))}
          </View>
        </View>
      )}
      {v.wifi && (
        <Pressable testID="offline-wifi" onPress={() => c.setWifiOnly(!v.wifi!.on)} accessibilityRole="switch"
                   aria-checked={v.wifi.on} accessibilityLabel={v.wifi.label} accessibilityHint={v.wifi.hint}
                   {...hitProps({ w: 300, h: 44 })}
                   style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 44,
                            borderTopWidth: 1, borderTopColor: palette.line, paddingTop: SPACE.s2 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ ...TYPE.bodyStrong, fontSize: 14.5, color: palette.ink }}>{v.wifi.label}</Text>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{v.wifi.hint}</Text>
          </View>
          <Text style={{ ...TYPE.metaBold, color: v.wifi.on ? palette.accent : palette.sub }}>{v.wifi.value}</Text>
        </Pressable>
      )}
      <Text style={{ ...TYPE.small, color: palette.sub }}>{v.note}</Text>
    </View>
  );
}
