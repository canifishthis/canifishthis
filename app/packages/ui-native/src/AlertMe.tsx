/**
 * (T234, T527) "ALERT ME" ON A GAUGE'S CARD, AND THE ALERT EDITOR — stock-style (owner 2026-11-09: "a clean alerting
 * system like you would have for stocks"): gauge → condition → value → done.
 *
 *   AlertMe      the gauge card's control: a tap opens the editor in place on THIS gauge (its quantity on the chart, the
 *                reading now). Saving turns notifications on and, the first time, the phone asks for its permission; a
 *                refusal is said here.
 *   AlertEditor  (T1968: the short form) the gauge, its reading now and today's normal range · Flow | Level tabs (the ones the
 *                gauge has) · "Tell me when the flow goes" Above | Below · one number with − and + (it starts at the reading
 *                now), or by a link one of five levels for the day, Very low to Very high, with today's number (from the
 *                gauge's own record: `useAlertRecord`, the chart's year envelope; a gauge with none says why) · ONE short line
 *                of what will happen (`alertBrief`) · Save. Also step 2 of More → Notifications' "Add an alert".
 * Draws nothing where the app has no notifications (the web, a test). Every word is core's (`NOTIFY_WORDS`); the state
 * and actions are `@app/ui` `useNotifications`.
 */
import { useContext, useEffect, useRef, useState } from "react";
import { TextInput, useWindowDimensions, View } from "react-native";
import { labelled,
  ALERT_DIRECTIONS, alertBrief, alertContextLine, alertStepped, dayLevelName, thresholdAt, CONDITIONS_WORDS, figureIn, NOTIFY_WORDS, now, parseAlertValue, percentileByDay,
  PERCENTILE_PRESETS, reportOnce, type AlertDirection, type AlertQuantity, type AlertReading, type AlertThreshold, type GaugeAlertRule,
} from "@app/core";
import type { NotifyKind, WaterSource } from "@app/data";
import { alertNow, useAlertContext, useAlertRecord, useDraft, useNotifications, type AlertRecord, type NotificationsVM } from "@app/ui";
import { Text } from "./Text";
import { Button } from "./Button";
import { Chip } from "./Chip";
import { hitProps, MIN_HIT } from "./regs/hit";
import { PickCell, TabRow } from "./PickRows";
import { Pressable } from "./Pressable";
import { announce } from "./announce";
import { DoneBar } from "./DoneBar";
import { useBarId } from "./useBarId";
import { bringIntoView, CoachScrollContext, type Measurable } from "./coachScroll";
import { LABEL_PROPS, LABEL_SCALE, labelMinWidth, TYPE, wholeWordScale } from "./type";
import { SPACE, type Palette } from "./theme";
import { radioKeyProps } from "./radioKeys";
import { errorTone } from "@app/core";
import { toneColour } from "./tone";

const W = NOTIFY_WORDS.alertMe;
const E = NOTIFY_WORDS.editor;

export interface AlertTarget {
  station: string;
  stationName: string;
  /** the quantity on the chart: the editor opens on it */
  quantity: AlertQuantity;
  /** every quantity the gauge has (the editor offers these); absent: the one above */
  quantities?: readonly AlertQuantity[];
  /** the reading now, prefilled */
  current: number | null;
  water: { item: string | null; name: string } | null;
}

/** (T674) A block not laid out when first measured after a save is measured once more after this long. */
const SAVED_LOOK_AGAIN_MS = 250;

/** (T1991) What is on the form of an alert not saved yet. */
interface FormKept { quantity: AlertQuantity; direction: AlertDirection; lineKind: AlertThreshold["kind"]; text: string; pct: number; typed: boolean }
/**
 * (T1991, owner's yes 2026-12-25) AN OPEN FORM OUTLIVES ITS CARD. After a night every reading is too old, and the card goes for the
 * second (or, with no signal, the minutes) until the new ones are in; the form went with it and nothing said that no alert was saved.
 * So a form that was not saved or cancelled is kept here, by gauge, and opens again with the card. Only for `FORM_KEPT_MS`: a page
 * left on purpose is not met by an old form the next day.
 */
const forms = new WeakMap<WaterSource, Map<string, { form: FormKept; at: number }>>();
const FORM_KEPT_MS = 10 * 60_000;
const formsOf = (source: WaterSource) => forms.get(source) ?? forms.set(source, new Map()).get(source)!;
function takeForm(source: WaterSource, station: string): FormKept | null {
  const all = formsOf(source), kept = all.get(station);
  all.delete(station);
  return kept && now() - kept.at <= FORM_KEPT_MS ? kept.form : null;
}

/** A new alert from the editor's draft: its id, time and switch. */
export const newAlert = (station: string, d: AlertDraft): GaugeAlertRule =>
  ({ ...d, id: `${station}-${now().toString(36)}`, createdAt: now(), on: true });

export function AlertMe({ palette, target, source }: { palette: Palette; target: AlertTarget; source: WaterSource }) {
  const n = useNotifications();
  const [back] = useState(() => {
    const f = takeForm(source, target.station);
    return f && (target.quantities ?? [target.quantity]).includes(f.quantity) ? f : null;   // not one the gauge does not send any more
  });
  const [open, setOpen] = useState(back !== null);
  const form = useRef<FormKept | null>(back);
  useEffect(() => () => { if (form.current) formsOf(source).set(target.station, { form: form.current, at: now() }); }, [source, target.station]);
  const close = () => { form.current = null; setOpen(false); };
  const [saved, setSaved] = useState(false);
  // (T674) SAVING COLLAPSES THE EDITOR, and with Save low on the screen the page was left showing what is under the card:
  // "Saved. …" and the count sat above the fold. After each save the whole block is brought into its page's view (the
  // Conditions pane's scroll view; a parent with no scrolling page has nothing to move). The block is looked at once
  // it is laid out again; one that cannot be measured is reported, never passed over.
  const page = useContext(CoachScrollContext);
  const block = useRef<Measurable | null>(null);
  const [saves, setSaves] = useState(0);
  useEffect(() => {
    if (!saves || !page) return;
    let gone = false, t: ReturnType<typeof setTimeout> | undefined;
    void bringIntoView(block.current, page).then((first) => {
      if (gone || first !== "unmeasured") return;
      t = setTimeout(() => {
        void bringIntoView(block.current, page).then((again) => {
          if (!gone && again === "unmeasured")
            reportOnce("alert-saved-unmeasured", new Error("alert saved: the confirmation could not be measured, so it was not brought into view"));
        });
      }, SAVED_LOOK_AGAIN_MS);
    });
    return () => { gone = true; if (t) clearTimeout(t); };
  }, [saves, page]);
  if (!n) return null;
  const mine = n.state.rules.filter((r) => r.station === target.station);
  return (
    <View testID="alert-me" ref={block as never} style={{ gap: SPACE.s2 }}>
      {!open && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, flexWrap: "wrap" }}>
          <Button palette={palette} kind="small" icon="bell" label={W.button} a11yLabel={labelled(W.button, target.stationName)}
                  testID="alert-me-open" onPress={() => { setSaved(false); setOpen(true); }} />
          {mine.length > 0 && (
            <Text testID="alert-me-count" style={{ ...TYPE.small, color: palette.sub }}>{W.on(mine.length)}</Text>
          )}
        </View>
      )}
      {open && (
        <AlertEditor palette={palette} source={source} gauge={target} kept={form.current} onForm={(f) => { form.current = f; }}
                     onCancel={close}
                     onSave={async (d, seen) => {
                       form.current = null;     // saved from here on, also while the phone asks for its permission
                       await n.putRule(newAlert(target.station, d), seen);
                       close();
                       setSaved(true);
                       setSaves((k) => k + 1);
                     }} />
      )}
      {saved && <AlertStatus n={n} palette={palette} />}
    </View>
  );
}

/** (T2041, owner's yes 2026-12-26) This kind is turned off in the phone's settings: the line, and the way there. Nothing while it is on. */
export function KindOff({ n, palette, kind }: { n: NotificationsVM; palette: Palette; kind: NotifyKind }) {
  if (!n.kindsOff.includes(kind)) return null;
  return (
    <View testID={`notify-kind-off-${kind}`} style={{ gap: SPACE.s1 }}>
      <Text accessibilityLiveRegion="polite" style={{ ...TYPE.small, color: palette.closed }}>{NOTIFY_WORDS.kindOff[kind]}</Text>
      <Button palette={palette} kind="link" size="meta" label={NOTIFY_WORDS.permission.open} onPress={n.openSettings} />
    </View>
  );
}

/**
 * After a save: where to manage it, or why nothing can be shown (the phone refused, a write failed). (T1995, r84-said-2) The phone says the
 * line aloud too, once for each save, or a blind angler hears only that the alert is on. `aloud` false: nothing was saved (yet).
 */
export function AlertStatus({ n, palette, aloud = true, kind = "gauges" }: {
  n: NotificationsVM; palette: Palette; aloud?: boolean; /** (T2041) what was saved, as the phone's settings list it */ kind?: NotifyKind;
}) {
  const line = n.error ?? (n.permission === "denied" ? NOTIFY_WORDS.permission.denied : n.kindsOff.includes(kind) ? NOTIFY_WORDS.kindOff[kind] : W.saved);
  useEffect(() => { if (aloud) announce(line); }, [aloud]);   // eslint-disable-line react-hooks/exhaustive-deps -- a line that changes later is no save
  if (n.error) return <Text testID="alert-me-error" style={{ ...TYPE.small, color: palette.closed }}>{n.error}</Text>;
  if (n.permission === "denied")
    return (
      <View style={{ gap: SPACE.s1 }}>
        <Text testID="alert-me-denied" style={{ ...TYPE.small, color: palette.closed }}>{NOTIFY_WORDS.permission.denied}</Text>
        <Button palette={palette} kind="link" size="meta" label={NOTIFY_WORDS.permission.open} onPress={n.openSettings} />
      </View>
    );
  if (n.kindsOff.includes(kind)) return <KindOff n={n} palette={palette} kind={kind} />;
  return <Text testID="alert-me-saved" style={{ ...TYPE.small, color: palette.sub }}>{W.saved}</Text>;
}

/** What the editor saves (the caller adds the id, the time and the switch). */
export type AlertDraft = Omit<GaugeAlertRule, "id" | "createdAt" | "on">;

/** the number's box and the two buttons beside it */
const STEP = 48;
/** (T1998) a digit's width in the box, a share of its size, and its unit's ("m" is the widest): a little more than measured */
const FIGURE_EM = 0.58, UNIT_EM = 0.9;

/** the five levels' ids, written out: the test bed looks for them (`tools/testbed-static.test.ts`) */
const LEVEL_ID: Readonly<Record<number, string>> =
  { 10: "alert-form-p10", 25: "alert-form-p25", 50: "alert-form-p50", 75: "alert-form-p75", 90: "alert-form-p90" };

/** One step down or up from the number (`alertStepped`); off while the box holds no number. */
function StepButton({ palette, way, off, onPress }: { palette: Palette; way: 1 | -1; off: boolean; onPress: () => void }) {
  return (
    <Pressable testID={way > 0 ? "alert-form-more" : "alert-form-less"} onPress={onPress} disabled={off} accessibilityRole="button"
               accessibilityLabel={way > 0 ? E.more : E.less} aria-disabled={off} {...hitProps({ w: STEP, h: STEP })}
               style={{ width: STEP, minHeight: STEP, alignItems: "center", justifyContent: "center", borderWidth: 1.5,
                        borderColor: palette.accent, borderRadius: palette.r.box, opacity: off ? 0.45 : 1 }}>
      <Text style={{ ...TYPE.screen, color: palette.accent }}>{way > 0 ? "+" : "−"}</Text>
    </Pressable>
  );
}

const row = { flexDirection: "row", gap: SPACE.s2, flexWrap: "wrap" } as const;

/** Why the percentile line cannot be picked now, or null when it can. */
function recordWhy(rec: AlertRecord, q: AlertQuantity): string | null {
  switch (rec.state) {
    case "ready": return null;
    case "loading": return E.recordLoading;
    case "none": return E.noRecord(q);
    case "failed": return E.recordFailed(rec.error.message);
  }
}

export function AlertEditor({ palette, source, gauge, onSave, onCancel, kept = null, onForm }: {
  palette: Palette; source: WaterSource;
  gauge: Pick<AlertTarget, "station" | "stationName" | "quantity" | "quantities" | "current" | "water">;
  /** `seen`: the reading the editor showed, with its own time (null: none): the side of the line the alert starts on */
  onSave: (r: AlertDraft, seen: AlertReading | null) => void | Promise<void>; onCancel: () => void;
  /** (T1991) the form to start from, and each change of it */
  kept?: FormKept | null; onForm?: (f: FormKept) => void;
}) {
  useDraft(true);                              // (T1698) no restart onto an update while the form is open
  const quantities = gauge.quantities?.length ? gauge.quantities : [gauge.quantity];
  const [quantity, setQuantity] = useState<AlertQuantity>(kept?.quantity ?? gauge.quantity);
  const [direction, setDirection] = useState<AlertDirection>(kept?.direction ?? "above");
  const [lineKind, setLineKind] = useState<AlertThreshold["kind"]>(kept?.lineKind ?? "value");
  const doneBar = useBarId("alert-form-value-bar", lineKind);
  const [text, setText] = useState(kept ? kept.text : gauge.current !== null ? figureIn(gauge.current, gauge.quantity) : "");
  const [pct, setPct] = useState<number>(kept?.pct ?? 75);
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const ctx = useAlertContext(source, gauge.station, quantity);
  const rec = useAlertRecord(source, gauge.station, quantity);
  // (T620 G11) ONE "now" for the context line, the summary and the value box, whichever way the editor was opened
  const nowIs = alertNow(quantity, gauge, ctx);
  const typedByReader = useRef(kept ? kept.typed : gauge.current !== null);   // a card's figure is already in the box
  const fill = nowIs ?? ctx.last;   // (T1963) an old reading still fills the box; the line under it says how old
  useEffect(() => {
    if (!typedByReader.current && fill !== null) { typedByReader.current = true; setText(figureIn(fill.value, quantity)); }
  }, [fill]);
  useEffect(() => { onForm?.({ quantity, direction, lineKind, text, pct, typed: typedByReader.current }); }, [quantity, direction, lineKind, text, pct]);
  const why = recordWhy(rec, quantity);
  // percentile picked but this quantity has no record (another quantity picked): nothing to save, the reason said
  const percentile = lineKind === "percentile" && why === null;

  const iced = percentile && ctx.ice;          // (T1999) an alert on the angler's own number goes on in ice

  const v = parseAlertValue(text);
  const ok = percentile || (lineKind === "value" && v !== null);
  const threshold: AlertThreshold | null = !ok ? null
    : percentile && rec.state === "ready" ? { kind: "percentile", pct, byDay: percentileByDay(rec.yearBand, pct) }
    : { kind: "value", value: v! };
  const draft: AlertDraft | null = threshold
    ? { station: gauge.station, stationName: gauge.stationName, quantity, direction, threshold, water: gauge.water } : null;

  const save = async () => {
    if (!draft) { setBad(true); return; }
    setBusy(true);
    // (T1694) only a reading whose time is known: `alertNow` says the clock's when the series is not in
    try { await onSave(draft, nowIs && ctx.current ? { ...nowIs, ...(iced ? { unsure: "rank" as const } : {}) } : null); } finally { setBusy(false); }
  };
  const typed = percentile || text.trim() !== "";
  const message = lineKind === "percentile" && why !== null ? why
    : (bad || (!ok && typed)) ? E.bad
    : draft ? alertBrief(draft, nowIs, ctx.tidal !== null || iced) : E.value(quantity);
  const pickQuantity = (q: AlertQuantity) => {
    // the number typed was in the other quantity's units: start again from this one's reading
    if (q !== quantity) {
      const card = q === gauge.quantity && gauge.current !== null;
      setText(card ? figureIn(gauge.current!, q) : "");
      typedByReader.current = card;   // another quantity: its own reading fills the box once the series is in
    }
    setQuantity(q); setBad(false);
  };
  const type = (t: string) => { typedByReader.current = true; setText(t); setBad(false); };
  const step = (way: 1 | -1) => {
    if (v === null) return;
    const next = figureIn(alertStepped(v, quantity, way), quantity);
    type(next);
    announce(`${next} ${unit}`);   // (T1998) no screen reader says a box that changes from outside
  };
  // (T1998) the number and its unit share the box in halves, so they stand in its middle; a number wider than its half takes what it needs,
  // and one that no room is left for grows less with the phone's text size: never a cut digit
  const { fontScale } = useWindowDimensions();
  const [room, setRoom] = useState(0);
  const unit = CONDITIONS_WORDS.unit[quantity];
  const cap = wholeWordScale(text, TYPE.name.fontSize, room - labelMinWidth(unit, TYPE.bodyStrong, LABEL_SCALE, 2 * SPACE.s1, UNIT_EM), FIGURE_EM);
  const wide = labelMinWidth(text, { fontSize: TYPE.name.fontSize }, Math.min(Math.max(fontScale || 1, 1), cap), SPACE.s1, FIGURE_EM);
  /** the line of a level for the day, on the day of the reading (today without one) */
  const lineOn = (byDay: readonly (number | null)[], x: number) =>
    thresholdAt({ kind: "percentile", pct: x, byDay: [...byDay] }, nowIs?.at ?? new Date(now()).toISOString());
  const swapTo = (k: AlertThreshold["kind"]) => { setLineKind(k); setBad(false); };
  return (
    <View testID="alert-form" style={{ borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box, backgroundColor: palette.card }}>
      <View style={{ padding: SPACE.s3, gap: SPACE.s1 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.sectionHead, color: palette.ink }}>{E.title(gauge.stationName)}</Text>
        <Text testID="alert-form-context" accessibilityLiveRegion="polite" style={{ ...TYPE.small, color: palette.sub }}>
          {ctx.loading ? E.loading : alertContextLine(quantity, nowIs?.value ?? null, ctx.normal, ctx.last, now())}
        </Text>
      </View>
      {quantities.length > 1 && (
        <TabRow palette={palette} testID="alert-form-q" label={E.quantity}
                options={quantities.map((q) => ({ key: q, chip: CONDITIONS_WORDS.quantity[q], label: CONDITIONS_WORDS.quantity[q],
                                                  on: q === quantity, onPress: () => pickQuantity(q) }))} />
      )}
      <View style={{ gap: SPACE.s3, padding: SPACE.s3 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{E.tell(quantity)}</Text>
        <View accessibilityRole="radiogroup" aria-label={E.tell(quantity)} {...radioKeyProps()}
              style={{ flexDirection: "row", borderWidth: 1, borderColor: palette.line2 }}>
          {ALERT_DIRECTIONS.map((d) => (
            <Pressable key={d} testID={`alert-form-${d}`} onPress={() => setDirection(d)} accessibilityRole="radio"
                       accessibilityLabel={E.ways[d]} aria-checked={direction === d} {...hitProps({ w: 100, h: MIN_HIT })}
                       style={{ flex: 1, height: MIN_HIT, flexDirection: "row" }}>
              <PickCell palette={palette} lines={[E.ways[d]]} on={direction === d} />
            </Pressable>
          ))}
        </View>
        {lineKind === "value" && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
            <StepButton palette={palette} way={-1} off={v === null} onPress={() => step(-1)} />
            <View onLayout={(e) => setRoom(e.nativeEvent.layout.width - 3)}
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: STEP, borderWidth: 1.5,
                           borderColor: toneColour(palette, errorTone(bad, "ink")), borderRadius: palette.r.box }}>
              <TextInput maxFontSizeMultiplier={cap} testID="alert-form-value" value={text} onChangeText={type}
                         accessibilityLabel={E.value(quantity)} keyboardType="decimal-pad" inputMode="decimal"
                         inputAccessoryViewID={doneBar}
                         style={{ ...TYPE.name, color: palette.ink, flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: wide, minHeight: MIN_HIT, padding: 0, paddingRight: SPACE.s1, textAlign: "right" }} />
              <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.sub, flex: 1, paddingLeft: SPACE.s1 }}>{unit}</Text>
            </View>
            <StepButton palette={palette} way={1} off={v === null} onPress={() => step(1)} />
          </View>
        )}
        {percentile && rec.state === "ready" && (
          <View accessibilityRole="radiogroup" aria-label={E.toDays} {...radioKeyProps()} style={row}>
            {PERCENTILE_PRESETS.map((x) => {
              const l = lineOn(percentileByDay(rec.yearBand, x), x);
              return (
                <Chip key={x} palette={palette} look="choice" grow on={pct === x} testID={LEVEL_ID[x]}
                      label={l === null ? dayLevelName(x) : `${dayLevelName(x)} · ${figureIn(l, quantity)}`}
                      a11yLabel={l === null ? dayLevelName(x) : `${dayLevelName(x)}, ${figureIn(l, quantity)} ${CONDITIONS_WORDS.unit[quantity]}`}
                      onPress={() => { setPct(x); setBad(false); }} />
              );
            })}
          </View>
        )}
        {lineKind === "percentile" && (
          <Button palette={palette} kind="link" size="meta" testID="alert-form-line-value" label={E.toValue} onPress={() => swapTo("value")} />
        )}
        {lineKind === "value" && (why === null
          ? <Button palette={palette} kind="link" size="meta" testID="alert-form-line-percentile" label={E.toDays} onPress={() => swapTo("percentile")} />
          : <Text testID="alert-form-no-percentile" style={{ ...TYPE.small, color: palette.sub }}>{why}</Text>)}
        {ctx.tidal && <Text testID="alert-form-tidal" style={{ ...TYPE.small, color: palette.sub }}>{ctx.tidal}</Text>}
        <Text testID="alert-form-line" accessibilityLiveRegion="polite"
              style={{ ...TYPE.small, color: toneColour(palette, errorTone(bad, "ink")) }}>
          {message}
        </Text>
        {iced && <Text testID="alert-form-ice" accessibilityLiveRegion="polite" style={{ ...TYPE.small, color: palette.ink }}>{NOTIFY_WORDS.alerts.ice}</Text>}
        {/* (T723 G10) iOS's decimal pad has no return key: a Done bar rides on it (iOS only) */}
        <DoneBar key={doneBar} id={doneBar} palette={palette} />
        <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
          <Button palette={palette} label={E.save} testID="alert-form-save" busy={busy} onPress={() => { void save(); }} />
          <Button palette={palette} kind="ghost" label={E.cancel} testID="alert-form-cancel" onPress={onCancel} />
        </View>
      </View>
    </View>
  );
}
