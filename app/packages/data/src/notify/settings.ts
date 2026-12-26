/**
 * (T234) THE NOTIFICATION SETTINGS, KEPT ON THE PHONE (one small file of the app's own, never inside a release, never
 * sent anywhere): the global switch, the "new data ready" switch, the reader's gauge alerts, what the background check
 * remembers between runs (each rule's side of its line, the release in use and the last release told), and the last
 * background runs (to measure how late the phone runs them).
 *
 * EVERYTHING OPT-IN: a fresh install has every switch off and no rule. The background check is wanted only while
 * `active` says so.
 *
 * Every change re-reads the file first and writes it whole: the background check (a headless start, or the same runtime
 * with the app in the background) and the settings page write the same file, and neither may undo the other's change.
 * A write that fails throws to whoever asked (the page shows it).
 *
 * (T527) THE FILE IS `v: 3`: one alert model, stock-style (a gauge crossing above / below a value or a percentile for
 * the day, once per crossing). A v1 or v2 file reads into v3 through the one reader (`migrateAlertRule`): above / below a
 * value is kept with its switch and state; a ±% in 24 h alert (v1.1) cannot become a crossing, so it is REFUSED — kept in
 * `refused` with its words, shown on More → Notifications until the reader dismisses it, and reported. Nothing is dropped
 * quietly.
 */
import { migrateAlertRule, newStockAlert, NOTIFY_WORDS, readStockAlert, reportFailure, reportOnce, startState, type AlertReading, type AlertRuleState, type ClosedSpan, type GaugeAlertRule, type RefusedAlert, type StockAlert, type StockingFeed } from "@app/core";

export interface BgRun {
  /** when it started (epoch ms, this device's clock) */
  readonly at: number;
  readonly ms: number;
  /** what it found, in words (`NOTIFY_WORDS.run`) */
  readonly result: string;
}

export interface NotifyState {
  readonly v: 3;
  /** the global switch. (T1761) Off: every other switch is off too (`allOff`), so none says On while nothing can come */
  readonly on: boolean;
  /** tell me when newer regulations data is ready */
  readonly updateReady: boolean;
  /** (v1.1) tell me when a newer app version is out */
  readonly appVersion: boolean;
  readonly rules: readonly GaugeAlertRule[];
  readonly ruleState: Readonly<Record<string, AlertRuleState>>;
  /** (T200) the lakes to tell of when they are stocked; a file from before has none */
  readonly stocking: readonly StockAlert[];
  /** (T527) saved alerts this version could not keep, said on the page until dismissed */
  readonly refused: readonly RefusedAlert[];
  /** the data release in use (the app notes it on every open), null before the first */
  readonly held: string | null;
  /** the newest release already told (once per release) */
  readonly toldRelease: string | null;
  /** (T1694) the release a push found downloading, and when (epoch ms): not told by the checks that cannot see the download
   *  (`DOWNLOAD_QUIET_MS`); absent: none */
  readonly downloading?: { readonly release: string; readonly at: number };
  /** (v1.1) the newest app version already told ("0.6.0+14"), once per version */
  readonly toldAppVersion: string | null;
  /** the last background runs, oldest first */
  readonly runs: readonly BgRun[];
}

export const NOTIFY_DEFAULT: NotifyState = Object.freeze({
  v: 3, on: false, updateReady: false, appVersion: false, rules: [], ruleState: {}, stocking: [], refused: [], held: null,
  toldRelease: null, toldAppVersion: null, runs: [],
});

/** How many background runs the log keeps. */
export const RUNS_KEPT = 20;

/**
 * The settings file as whole text. (T554 item 2) `write` is atomic (a temp file moved over it, store.native.ts);
 * `keepAside` copies a file that cannot be read beside it (`notify.json.corrupt-<ms>`) before anything overwrites it —
 * a store without it refuses to overwrite an unreadable file (the reader's alerts are never lost unkept).
 */
export interface NotifyText { read(): string | null; write(text: string): void; keepAside?(text: string): void }

/** (T554 item 2) What an unreadable file reads as: nothing on, and a note on More → Notifications that says so. */
const UNREADABLE: NotifyState = Object.freeze({
  ...NOTIFY_DEFAULT, refused: [{ line: NOTIFY_WORDS.refused.fileLine, why: NOTIFY_WORDS.refused.file }],
});

/** Is there anything for the background check to do? */
export function notifyActive(s: Pick<NotifyState, "on" | "updateReady" | "appVersion" | "rules" | "stocking">): boolean {
  return s.on && (s.updateReady || s.appVersion || s.rules.some((r) => r.on) || s.stocking.some((a) => a.on));
}

const isRefused = (r: unknown): r is RefusedAlert =>
  !!r && typeof (r as RefusedAlert).line === "string" && typeof (r as RefusedAlert).why === "string";

function parse(text: string | null): NotifyState {
  if (text === null) return NOTIFY_DEFAULT;        // never written
  let j: (Omit<Partial<NotifyState>, "v" | "rules" | "refused" | "stocking"> & { v?: number; rules?: unknown; refused?: unknown; stocking?: unknown }) | null;
  // (T554 item 2) unreadable — empty (a torn write), not JSON, or no version this app knows: nothing on, SAID on the
  // page and reported; `update` keeps the file aside before it writes over it
  if (!text) { reportOnce("notify-settings-empty", new Error("notify.json is empty")); return UNREADABLE; }
  try { j = JSON.parse(text) as typeof j; } catch (e) { reportOnce("notify-settings", e); return UNREADABLE; }
  if (!j || (j.v !== 1 && j.v !== 2 && j.v !== 3)) {
    reportOnce("notify-settings-version", new Error(`notify.json: unknown version ${String(j?.v)}`));
    return UNREADABLE;
  }
  // every version alike: every alert through the one reader; what it cannot keep is refused, said and reported
  const raw = Array.isArray(j.rules) ? j.rules : [];
  const rules: GaugeAlertRule[] = [];
  const refused: RefusedAlert[] = Array.isArray(j.refused) ? j.refused.filter(isRefused) : [];
  let lost = 0;
  for (const m of raw.map(migrateAlertRule)) {
    if ("rule" in m) rules.push(m.rule);
    else { refused.push(m.refused); lost++; }
  }
  if (lost) reportOnce("notify-rules-refused", new Error(`notify.json v${j.v}: ${lost} alert(s) could not be kept as a crossing alert`));
  const lakes = Array.isArray(j.stocking) ? j.stocking.map(readStockAlert) : [], stocking = lakes.filter((a) => a !== null);
  if (stocking.length < lakes.length) reportOnce("notify-stocking-unread", new Error(`notify.json: ${lakes.length - stocking.length} stocked lake alert(s) unreadable`));
  const states = j.ruleState && typeof j.ruleState === "object" ? j.ruleState : {};
  const s: NotifyState = {
    v: 3,
    on: j.on === true,
    updateReady: j.updateReady === true,
    appVersion: j.appVersion === true,
    rules,
    // only the kept alerts' state; what a state means is unchanged (its side of the line, the reading, when it fired)
    ruleState: Object.fromEntries(Object.entries(states).filter(([id]) => rules.some((r) => r.id === id))),
    stocking,
    refused,
    held: typeof j.held === "string" ? j.held : null,
    toldRelease: typeof j.toldRelease === "string" ? j.toldRelease : null,
    ...(typeof j.downloading?.release === "string" && typeof j.downloading.at === "number"
      ? { downloading: { release: j.downloading.release, at: j.downloading.at } } : {}),
    toldAppVersion: typeof j.toldAppVersion === "string" ? j.toldAppVersion : null,
    runs: Array.isArray(j.runs) ? j.runs.filter((r) => r && typeof r.at === "number").slice(-RUNS_KEPT) : [],
  };
  return s.on ? s : allOff(s);                     // (T1761) a file from before held switches that were on while nothing could come
}

export interface NotifySettings {
  /** the state as the file holds it now */
  read(): NotifyState;
  /** read, change, write whole; throws when the write fails. Listeners are told. */
  update(fn: (s: NotifyState) => NotifyState): NotifyState;
  subscribe(on: () => void): () => void;
}

export function createNotifySettings(store: NotifyText): NotifySettings {
  const listeners = new Set<() => void>();
  let last: NotifyState = NOTIFY_DEFAULT;
  return {
    // (T1694) a file that could not be read this time is not "no alerts": reported, and what it last held stands. Only
    // `update` writes, and it reads the file itself, so a failed read throws there and nothing is written over
    read: () => {
      let text: string | null;
      try { text = store.read(); } catch (e) { reportFailure(e); return last; }
      return (last = parse(text));
    },
    update(fn) {
      const text = store.read();
      const cur = parse(text);
      const next = fn(cur);
      if (next === cur) return cur;
      // (T554 item 2) an unreadable file is kept aside before it is written over (empty: nothing to keep)
      if (cur === UNREADABLE && text) {
        if (!store.keepAside) throw new Error("notify.json could not be read and this store cannot keep it aside; not overwritten");
        store.keepAside(text);
      }
      store.write(JSON.stringify(next));
      last = next;
      for (const l of [...listeners]) l();
      return next;
    },
    subscribe(on) { listeners.add(on); return () => { listeners.delete(on); }; },
  };
}

// ── the changes the page and the app make ───────────────────────────────────────────────────────────────────────────

/** An alert starting again: its side read on the next check, when it last fired kept. */
const restarted = (s: AlertRuleState | undefined): AlertRuleState => (s?.firedAt ? { past: null, firedAt: s.firedAt } : { past: null });

/** Every notification off, and every switch with it; the alerts stay in the list. */
const allOff = (s: NotifyState): NotifyState => ({
  ...s, on: false, updateReady: false, appVersion: false, rules: s.rules.map((r) => (r.on ? { ...r, on: false } : r)),
  stocking: s.stocking.map((a) => (a.on ? { ...a, on: false } : a)) });

/** The global switch. (T1761, owner 2026-12-22: "it will switch them all off") Off turns every alert and notice off; on brings
 *  none back, each is turned on by itself and starts again then (`setRuleOn`). */
export const setNotifyOn = (on: boolean) => (s: NotifyState): NotifyState => (on ? { ...s, on } : allOff(s));
export const setUpdateReady = (on: boolean) => (s: NotifyState): NotifyState => ({ ...s, updateReady: on });
export const setAppVersionNotice = (on: boolean) => (s: NotifyState): NotifyState => ({ ...s, appVersion: on });

/** Add an alert; adding one turns notifications on — that is what the reader asked. (T1694) `reading`: the one the editor
 *  showed, which sets its side (`startState`); none, or too old: its side is read on the next check. */
export const putRule = (r: GaugeAlertRule, reading: AlertReading | null = null) => (s0: NotifyState): NotifyState => {
  const s = setNotifyOn(true)(s0);
  const { [r.id]: _old, ...ruleState } = s.ruleState;
  const start = startState(r, reading, r.createdAt);
  return { ...s, rules: [...s.rules.filter((x) => x.id !== r.id), r], ruleState: start ? { ...ruleState, [r.id]: start } : ruleState };
};

/** One alert's own switch; on again, it starts again (its side read on the next check, when it last fired kept). */
export const setRuleOn = (id: string, on: boolean) => (s: NotifyState): NotifyState => {
  const r = s.rules.find((x) => x.id === id);
  if (!r || r.on === on) return s;
  // the master switch is the reader's own: this never moves it. (T1761) The page asks to turn it on first (`useNotifications`)
  return { ...s, rules: s.rules.map((x) => (x.id === id ? { ...x, on } : x)),
           ruleState: { ...s.ruleState, [id]: restarted(s.ruleState[id]) } };
};

export const removeRule = (id: string) => (s: NotifyState): NotifyState => {
  const { [id]: _gone, ...ruleState } = s.ruleState;
  return { ...s, rules: s.rules.filter((r) => r.id !== id), ruleState };
};

/** (T200) Tell me when this lake is stocked; turning one on turns notifications on, as a gauge alert does. What `feed` (the one the
 *  page shows) already has is not told. */
export const putStockAlert = (lake: { readonly item: string; readonly name: string; readonly closed?: readonly ClosedSpan[] | null }, feed: StockingFeed | null, now: number) => (s0: NotifyState): NotifyState => {
  const s = setNotifyOn(true)(s0), before = s.stocking.find((a) => a.item === lake.item), next = newStockAlert(lake, feed, now, before);
  return { ...s, stocking: before ? s.stocking.map((a) => (a === before ? next : a)) : [...s.stocking, next] };
};
/** One lake's own switch, as `setRuleOn`; on again, only what comes from then on is told. */
export const setStockAlertOn = (item: string, on: boolean, now: number) => (s: NotifyState): NotifyState =>
  (s.stocking.some((a) => a.item === item && a.on !== on)
    ? { ...s, stocking: s.stocking.map((a) => (a.item !== item ? a : on ? newStockAlert(a, null, now, a) : { ...a, on })) } : s);
/** The days each lake is closed, as the release in hand says (one write, only when one changed). A lake it cannot say it of is null. */
export const setStockClosed = (by: ReadonlyMap<string, readonly ClosedSpan[] | null>) => (s: NotifyState): NotifyState => {
  const next = s.stocking.map((a) => {
    const c = by.get(a.item);
    return c === undefined || JSON.stringify(c) === JSON.stringify(a.closed) ? a : { ...a, closed: c };
  });
  return next.some((a, i) => a !== s.stocking[i]) ? { ...s, stocking: next } : s;
};
export const removeStockAlert = (item: string) => (s: NotifyState): NotifyState => ({ ...s, stocking: s.stocking.filter((a) => a.item !== item) });

/** (T527) The reader has read the note on the alerts that were not kept. */
export const dismissRefused = (s: NotifyState): NotifyState => (s.refused.length ? { ...s, refused: [] } : s);

/** The app opened on this data release: the release in use. */
export const noteHeld = (release: string) => (s: NotifyState): NotifyState =>
  (s.held === release ? s : { ...s, held: release });

export const noteRun = (r: BgRun) => (s: NotifyState): NotifyState => ({ ...s, runs: [...s.runs, r].slice(-RUNS_KEPT) });

/** (T563) The percentile alerts' lines worked out again from the record the phone holds now (one write, only when one moved). */
export const setRuleLines = (rules: readonly GaugeAlertRule[]) => (s: NotifyState): NotifyState => {
  const by = new Map(rules.map((r) => [r.id, r] as const));
  let changed = false;
  const next = s.rules.map((r) => {
    const n = by.get(r.id);
    if (!n || n.threshold === r.threshold || r.threshold.kind !== "percentile") return r;
    changed = true;
    return { ...r, threshold: n.threshold };
  });
  return changed ? { ...s, rules: next } : s;
};
