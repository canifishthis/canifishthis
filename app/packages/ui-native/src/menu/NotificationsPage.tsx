/**
 * (T234, owner 2026-11-05: "a section in More where we configure the notifications"; T527, owner 2026-11-09: "a clean
 * alerting system like you would have for stocks") MORE → NOTIFICATIONS, top to bottom, in cards:
 *
 *   the switch       every notification on or off, and what the phone allows (refused: the way to its settings)
 *   gauge alerts     A PLAIN LIST, one line per alert ("Vedder Crossing · Flow crosses above 50 m³/s · last fired …"),
 *                    each with its own On/Off and Delete (first, (T2041) that the phone's settings turn this kind off); then "Add an alert": 1. pick a gauge (by name or number), 2–3.
 *                    the editor (condition, value or percentile), Save — the same editor as a gauge card's "Alert me"
 *   stocked lakes    (T200) the lakes turned on in a lake's Stocked fish, each with its On/Off and Delete; none: no section
 *   not kept         (T527) saved alerts this version could not keep, said with their words until dismissed
 *   other            "New regulations data" and "New app version" (v1.1; only where the build can learn of one)
 *   the log          the last background checks, in a fold closed by default (how late the phone ran them)
 *
 * Draws `useNotifications` (@app/ui) in core's words; decides nothing. Every control a 44 px target with its label.
 */
import { useState } from "react";
import { Platform, TextInput, View } from "react-native";
import { named, NET_WORDS, alertListLine, alertRowLines, localStamp, NOTIFY_WORDS, runLine, STOCK_ALERT_WORDS, stockAlertLine, type AlertReading, type GaugeAlertRule } from "@app/core";
import type { WaterSource } from "@app/data";
import { useAlertGauges, useAlertQuantities, useClosedGauge, type AlertGauge, type NotificationsVM } from "@app/ui";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { Sheet } from "../Sheet";
import { SwitchRow } from "../SwitchRow";
import { AlertEditor, AlertStatus, KindOff, newAlert } from "../AlertMe";
import { Fold } from "../regs/sheet/Fold";
import { hitProps } from "../regs/hit";
import { CAPPED_SCALE, TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { errorTone } from "@app/core";
import { toneColour } from "../tone";

const W = NOTIFY_WORDS;

function Card({ palette, children, testID }: { palette: Palette; children: React.ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={{ gap: SPACE.s2, padding: SPACE.s3, borderWidth: 1, borderColor: palette.line2,
                                   borderRadius: palette.r.box, backgroundColor: palette.card }}>
      {children}
    </View>
  );
}

function Kicker({ palette, children }: { palette: Palette; children: string }) {
  return <Text accessibilityRole="header" style={{ ...TYPE.section, color: palette.sub }}>{children}</Text>;
}

/** Step 2–3 for a picked gauge: its quantities (those it sends now), then the editor; a gauge with none says so. */
function PickedGauge({ palette, source, gauge, onSave, onCancel }: {
  palette: Palette; source: WaterSource; gauge: AlertGauge;
  onSave: (r: GaugeAlertRule, seen: AlertReading | null) => Promise<void>; onCancel: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const params = useAlertQuantities(source, gauge.station, attempt);
  // (T1698) while it loads and when it fails there is a way out, and a failure is said in plain words (`useAsync` reports it)
  if (params.state !== "ready")
    return (
      <View style={{ gap: SPACE.s2 }}>
        {params.state === "loading"
          ? <Text style={{ ...TYPE.small, color: palette.sub }}>{W.editor.loading}</Text>
          : <ErrorState palette={palette} testID="notify-add-failed" message={W.add.failedGauge} retryLabel={NET_WORDS.part.retry}
                        retryTestID="notify-add-retry" onRetry={() => setAttempt((n) => n + 1)} />}
        <Button palette={palette} kind="ghost" label={W.add.cancel} testID="notify-add-cancel" onPress={onCancel} />
      </View>
    );
  const qs = params.value;
  if (!qs.length)
    return (
      <View style={{ gap: SPACE.s2 }}>
        <Text testID="notify-add-no-quantity" style={{ ...TYPE.small, color: palette.sub }}>{W.add.noQuantity}</Text>
        <Button palette={palette} kind="ghost" label={W.add.cancel} onPress={onCancel} />
      </View>
    );
  return (
    <AlertEditor palette={palette} source={source}
                 gauge={{ station: gauge.station, stationName: gauge.name, quantity: qs[0]!, quantities: qs, current: null,
                          water: null }}
                 onCancel={onCancel} onSave={(d, seen) => onSave(newAlert(gauge.station, d), seen)} />
  );
}

/** "Add an alert": 1. a gauge by name or number; then the editor on it. */
function AddAlert({ palette, source, n, onDone, onCancel }: { palette: Palette; source: WaterSource; n: NotificationsVM;
                                                             onDone: () => void; onCancel: () => void }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<AlertGauge | null>(null);
  const [attempt, setAttempt] = useState(0);
  const hits = useAlertGauges(source, q, attempt);
  const A = W.add;
  // (T1968) the editor is a card of its own: no box in a box
  if (picked)
    return <PickedGauge palette={palette} source={source} gauge={picked} onCancel={onCancel}
                        onSave={async (r, seen) => { await n.putRule(r, seen); onDone(); }} />;
  return (
    <Card palette={palette} testID="notify-add">
      <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{A.title}</Text>
      <Text style={{ ...TYPE.metaBold, color: palette.sub }}>{A.step}</Text>
      <TextInput maxFontSizeMultiplier={CAPPED_SCALE} testID="notify-add-search" value={q} onChangeText={setQ} accessibilityLabel={A.searchAloud}
                 placeholder={A.search} placeholderTextColor={palette.faint} autoFocus
                 style={{ ...TYPE.body, color: palette.ink, borderWidth: 1.5, borderColor: palette.ink, minHeight: 44,
                          borderRadius: palette.r.box, padding: SPACE.s2, backgroundColor: palette.card }} />
      {hits.state === "loading" && <Text style={{ ...TYPE.small, color: palette.sub }}>{A.loading}</Text>}
      {hits.state === "failed" && (
        <ErrorState palette={palette} testID="notify-add-failed" message={A.failedList} retryLabel={NET_WORDS.part.retry}
                    retryTestID="notify-add-retry" onRetry={() => setAttempt((k) => k + 1)} />
      )}
      {hits.state === "ready" && q.trim().length >= 2 && hits.value.length === 0 && (
        <Text testID="notify-add-none" style={{ ...TYPE.small, color: palette.sub }}>{A.none}</Text>
      )}
      {hits.state === "ready" && hits.value.map((h) => (
        <Pressable key={h.station} testID={`notify-add-hit-${h.station}`} onPress={() => setPicked(h)}
                   accessibilityRole="button" accessibilityLabel={named(h.name, h.station)} {...hitProps({ w: 300, h: 44 })}
                   style={{ minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderTopColor: palette.line }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{h.name}</Text>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{h.station}</Text>
        </Pressable>
      ))}
      <Button palette={palette} kind="ghost" label={A.cancel} testID="notify-add-cancel" onPress={onCancel} />
    </Card>
  );
}

/** One alert (T1968): what was asked for, its gauge, when it last fired; its own On/Off and Delete. */
function AlertRow({ n, r, palette, first, closed }: { n: NotificationsVM; r: GaugeAlertRule; palette: Palette; first: boolean; closed: boolean }) {
  const line = alertListLine(r, n.state.ruleState[r.id], closed);
  const l = alertRowLines(r, n.state.ruleState[r.id], closed);
  return (
    <View testID={`notify-alert-${r.id}`} style={{ paddingTop: first ? 0 : SPACE.s3, borderTopWidth: first ? 0 : 1, borderTopColor: palette.line }}>
      <SwitchRow palette={palette} testID={`notify-alert-on-${r.id}`} first label={l.when} hint={l.gauge} aloud={W.alerts.switchAloud(line)}
                 on={r.on} onPress={() => { void n.setRuleOn(r.id, !r.on); }} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: SPACE.s2 }}>
        <Text testID={`notify-alert-status-${r.id}`} style={{ ...TYPE.small, color: palette.sub, flex: 1 }}>
          {l.status}</Text>
        <Button palette={palette} kind="link" size="meta" label={W.alerts.remove} testID={`notify-remove-${r.id}`}
                a11yLabel={W.alerts.removeAloud(line)} onPress={() => n.removeRule(r.id)} />
      </View>
    </View>
  );
}

/** (T200) The stocked lake alerts, as the gauge alerts' own rows; with none there is no section (they are turned on at a lake). */
function StockAlerts({ n, palette }: { n: NotificationsVM; palette: Palette }) {
  const S = STOCK_ALERT_WORDS;
  if (!n.state.stocking.length) return null;
  return (
    <View style={{ gap: SPACE.s2 }}>
      <Kicker palette={palette}>{S.section}</Kicker>
      <Card palette={palette} testID="notify-stocking">
        <KindOff n={n} palette={palette} kind="stocking" />
        {n.state.stocking.map((a, i) => (
          <View key={a.item} testID={`notify-stocking-${a.item}`}
                style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingTop: i ? SPACE.s2 : 0,
                         borderTopWidth: i ? 1 : 0, borderTopColor: palette.line }}>
            <View style={{ flex: 1 }}>
              <SwitchRow palette={palette} testID={`notify-stocking-on-${a.item}`} first label={a.name} hint={stockAlertLine(a)}
                         aloud={S.switchAloud(a.name)} on={a.on} onPress={() => { void n.setStockAlertOn(a.item, !a.on); }} />
            </View>
            <Button palette={palette} kind="link" size="meta" label={W.alerts.remove} testID={`notify-stocking-remove-${a.item}`}
                    a11yLabel={S.removeAloud(a.name)} onPress={() => n.removeStockAlert(a.item)} />
          </View>
        ))}
        <Text style={{ ...TYPE.small, color: palette.sub }}>{S.how}</Text>
      </Card>
    </View>
  );
}

/** (T822) whether our server can wake this phone, and why not: a failed registration is said here, never silent */
function PushLine({ n, palette }: { n: NotificationsVM; palette: Palette }) {
  const st = n.pushStatus;
  if (!st) return null;
  const words = st.state === "registered" ? W.push.registered(localStamp(st.at))
    : st.state === "failed" ? W.push.failed(st.why, st.environment)
    : st.state === "pending" ? (st.what === "unregister" ? W.push.pendingOff : W.push.pending)
    : st.state === "sending" ? W.push.sending : st.state === "withdrawn" ? W.push.withdrawn : W.push.idle;
  return (
    <>
      <Text testID="notify-push-status" accessibilityLiveRegion="polite"
            style={{ ...TYPE.small, color: toneColour(palette, errorTone(st.state === "failed", "sub")) }}>{words}</Text>
      {(st.state === "failed" || st.state === "pending") && (
        <Button palette={palette} kind="link" size="meta" label={W.push.retry} testID="notify-push-retry" onPress={n.retryPush} />
      )}
    </>
  );
}

/** (T1761) the question before everything is turned off, or before one thing turns notifications on again; closing it is Cancel.
 *  As `water/LeaveSheet`, the app's other question */
function AskSheet({ n, palette }: { n: NotificationsVM; palette: Palette }) {
  const q = n.ask && W.ask[n.ask];
  const no = () => { void n.answer(false); };
  return (
    <Sheet open={q !== null} onClose={no} title={q?.title ?? ""} palette={palette} dialog>
      {q && (
        <View testID={`notify-ask-${n.ask}`} style={{ paddingHorizontal: SPACE.s4, paddingTop: 12, paddingBottom: SPACE.s3, gap: SPACE.s3 }}>
          <Text style={{ ...TYPE.body, color: palette.sub }}>{q.text}</Text>
          <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
            <Button palette={palette} kind="ghost" label={q.no} testID="notify-ask-no" onPress={no} />
            <Button palette={palette} label={q.yes} testID="notify-ask-yes" onPress={() => { void n.answer(true); }} />
          </View>
        </View>
      )}
    </Sheet>
  );
}

export function NotificationsPage({ n, palette, source = null }: {
  n: NotificationsVM; palette: Palette;
  /** the gauges: "Add an alert" and its editor; null: adding is not offered here */
  source?: WaterSource | null;
}) {
  const s = n.state;
  const p = n.permission;
  const [adding, setAdding] = useState(false);
  const closed = useClosedGauge(source, s.rules.length > 0);
  const [saved, setSaved] = useState(false);
  return (
    <View testID="notifications-page" style={{ gap: SPACE.s4 }}>
      <AskSheet n={n} palette={palette} />
      <Card palette={palette}>
        <SwitchRow palette={palette} testID="notify-master" first label={W.master.label} hint={W.master.hint} on={s.on}
                   onPress={() => { void n.setOn(!s.on); }} />
        <Text testID="notify-permission" accessibilityLiveRegion="polite"
              style={{ ...TYPE.small, color: toneColour(palette, errorTone(p === "denied" && s.on, "sub")) }}>
          {n.asking ? W.permission.asking : p ? W.permission[p] : ""}
        </Text>
        {p === "denied" && (
          <Button palette={palette} kind="link" size="meta" label={W.permission.open} testID="notify-open-settings"
                  onPress={n.openSettings} />
        )}
        {n.error && <ErrorState palette={palette} message={n.error} testID="notify-error" />}
        {n.pushStatus && <PushLine n={n} palette={palette} />}
      </Card>

      <View style={{ gap: SPACE.s2 }}>
        <Kicker palette={palette}>{W.sections.alerts}</Kicker>
        <Card palette={palette} testID="notify-alerts">
          <KindOff n={n} palette={palette} kind="gauges" />
          {s.rules.length === 0
            ? <Text testID="notify-no-alerts" style={{ ...TYPE.small, color: palette.sub }}>{W.alerts.none}</Text>
            : s.rules.map((r, i) => <AlertRow key={r.id} n={n} r={r} palette={palette} first={i === 0} closed={closed(r.station)} />)}
          {s.rules.length > 0 && <Text style={{ ...TYPE.small, color: palette.sub }}>{W.alerts.how}</Text>}
        </Card>
        {s.refused.length > 0 && (
          <Card palette={palette} testID="notify-refused">
            <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{W.refused.title}</Text>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{W.refused.note}</Text>
            {s.refused.map((r, i) => (
              <Text key={i} testID="notify-refused-item" style={{ ...TYPE.small, color: palette.ink }}>{W.refused.item(r)}</Text>
            ))}
            <Button palette={palette} kind="link" size="meta" label={W.refused.ok} testID="notify-refused-ok"
                    onPress={n.dismissRefused} />
          </Card>
        )}
        {source && (adding
          ? <AddAlert palette={palette} source={source} n={n} onDone={() => { setAdding(false); setSaved(true); }}
                      onCancel={() => setAdding(false)} />
          : (
            <View style={{ flexDirection: "row" }}>
              <Button palette={palette} kind="small" icon="bell" label={W.alerts.add} a11yLabel={W.alerts.add}
                      testID="notify-add-open" onPress={() => { setSaved(false); setAdding(true); }} />
            </View>
          ))}
        {saved && !adding && <AlertStatus n={n} palette={palette} />}
      </View>

      <StockAlerts n={n} palette={palette} />

      <View style={{ gap: SPACE.s2 }}>
        <Kicker palette={palette}>{W.sections.other}</Kicker>
        <Card palette={palette}>
          <SwitchRow palette={palette} testID="notify-update-ready" first label={W.updateReady.label} hint={W.updateReady.hint}
                     on={s.updateReady} onPress={() => { void n.setUpdateReady(!s.updateReady); }} />
          {s.updateReady && <KindOff n={n} palette={palette} kind="updates" />}
          {n.canAppVersion && (
            <SwitchRow palette={palette} testID="notify-app-version" label={W.appVersion.label} hint={W.appVersion.hint}
                       on={s.appVersion} onPress={() => { void n.setAppVersion(!s.appVersion); }} />
          )}
          {n.canAppVersion && s.appVersion && <KindOff n={n} palette={palette} kind="app" />}
        </Card>
      </View>

      <Card palette={palette} testID="notify-runs">
        {/* (T722 F3) a word per platform (AGENTS 34a: Platform.select): iOS promises no interval, the OS decides;
            (T739) a build whose checks are also woken by push (iPhone only, owner 2026-11-16) says what the server
            is sent and keeps */}
        <Text testID="notify-intro" style={{ ...TYPE.small, color: palette.sub }}>
          {n.push ? W.introPushIos
                  : Platform.select({ ios: W.introIos, default: W.intro })}</Text>
        <Fold summary={W.runs.title} palette={palette} testID="notify-runs-fold">
          <View style={{ gap: SPACE.s1 }}>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{W.runs.note}</Text>
            {s.runs.length === 0
              ? <Text testID="notify-no-runs" style={{ ...TYPE.small, color: palette.sub }}>{W.runs.none}</Text>
              : [...s.runs].reverse().map((r) => (
                <Text key={r.at} testID="notify-run" style={{ ...TYPE.small, color: palette.ink }}>{runLine(r)}</Text>
              ))}
          </View>
        </Fold>
      </Card>
    </View>
  );
}
