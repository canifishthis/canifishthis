/**
 * Report a problem: what the user wrote plus the diagnostics they can SEE and switch off, composed for the platform's
 * share sheet or an email — nothing is ever sent without the user pressing send, and nothing in the background.
 *
 * (T237) And SENT: the same report as JSON (`reportPayload`) POSTed to the report endpoint (the feeds worker's
 * `POST /report`), queued on the device when offline. The payload holds what the reader wrote, the reason, an optional
 * email, and exactly the diagnostics rows they left on — never a field they switched off. (T352, owner 2026-11-03) EVERY
 * field that is sent is a line of the row it goes with, listed before Send: the tapped section handle ("Where you were"),
 * the data environment ("App version"), the map's layer, forecast offset, zoom and centre ("Map view") and the random
 * install id ("Install id", the same one a crash report carries).
 */
import type { Horizon } from "../conditions";
import type { HeaderVM, RegsTarget, Tab } from "../regs/model";
import { MENU_WORDS } from "./words";

/** Where the reader was when they asked to report (the Shell's route, the regs page's own words). Every field optional. */
export interface ReportWhere {
  /** the screen: a browse tab ("map", "search", …) or a water's view ("water · regs") */
  screen?: string | null;
  /** the water's durable id */
  water?: string | null;
  /** the water's name as the page wrote it */
  place?: string | null;
  /** the tapped section (only meaningful with the data release beside it) */
  section?: number | null;
  /** the part's index in its water (the route's), and its label as the page wrote it ("Mouth → Source") */
  part?: number | null;
  partLabel?: string | null;
  /** (T1926) a stream with no name: the link to the place on it, as the page's own address has it. Sent as the part's label (a key the endpoint
   *  takes already); a named water has none, its id says which it is */
  link?: string | null;
  /** (T1926) the line tapped on a stream with no name: tells one unfinished report from the next on this device, never listed or sent */
  tapped?: number | null;
  /** the day the page answers for, as the page wrote it */
  day?: string | null;
  /** the Regulations tab the report was asked from */
  tab?: string | null;
  /** (T237) the map's regulations colouring: standard / salmon / run timing (`RegsLayer`) */
  mode?: string | null;
  /** (T569) from a water's Conditions: the gauge charted (its station id), the quantity and span picked, the gauge feed's version */
  station?: string | null;
  quantity?: string | null;
  span?: string | null;
  feed?: string | null;
  /** (T901) the report opens with this text already in "What happened" (Join the test, where no contact address is set) */
  ask?: string | null;
}

/** (T352) The map as the reader had it when they asked to report: its layer, forecast offset, zoom and centre. */
export interface ReportMap {
  /** what the map was colouring and on which ground, as the Shell names it ("regulations · satellite") */
  layer?: string | null;
  /** the Conditions forecast offset: 0 (now), a day ahead, or "change" */
  horizon?: Horizon | null;
  zoom?: number | null;
  /** the map's centre (where the map was looking, not where the reader was) */
  lat?: number | null;
  lon?: number | null;
}

export interface Diagnostics {
  appBuild: string | null;
  /** (T237) the data environment this run reads (local / staging / production; T232) — sent with "App version" */
  env?: string | null;
  platform: string | null;
  release: string | null;
  tiles: string | null;
  where: ReportWhere;
  /** (T352) the map's layer, forecast offset, zoom and centre */
  map?: ReportMap | null;
  /** (T352) the random install id made once on this device (`@app/ui` `installId`) — the crash reports' too */
  install?: string | null;
  /** the recent error log, oldest first */
  errors: readonly string[];
}

export type DiagKey = "app" | "platform" | "release" | "tiles" | "where" | "map" | "install" | "errors";
export const DIAG_KEYS: readonly DiagKey[] = ["app", "platform", "release", "tiles", "where", "map", "install", "errors"];

export interface DiagnosticRowVM { readonly k: DiagKey; readonly label: string; readonly lines: readonly string[] }

const DIAG_LABEL: Record<DiagKey, string> = MENU_WORDS.report.diag;

/**
 * Where a report asked from the Regulations page was asked from: the page's own words (the water's name, the day as the
 * header writes it, the tab's label when one is named) and its target — prefilled into the report's "Where you were",
 * which the reader still sees and can switch off. `tab` null names the whole page: the page-foot link (T41 Q3) is only
 * reached below Licence, so "the tab in view" there would always say Licence — a wrong fact, so it names none.
 */
export function regsReportWhere(page: { readonly target: RegsTarget;
                                         readonly header: Pick<HeaderVM, "name" | "dayWord" | "date" | "tabs" | "place"> },
                                tab: Tab | null): ReportWhere {
  const t = page.target;
  return {
    screen: MENU_WORDS.report.where.regs,
    tab: tab === null ? null : page.header.tabs.find((x) => x.tab === tab)?.label ?? tab,
    place: page.header.name,
    water: t.kind === "part" ? t.item : null,
    part: t.kind === "part" ? t.partIx : null,
    partLabel: page.header.place?.full ?? null,
    section: t.kind === "section" ? t.handle : null,
    day: `${page.header.dayWord}, ${page.header.date}`,
  };
}

/**
 * (T569, T1364) Where a report asked from a water's Conditions, Map or Info view was asked from: the water by its durable item id
 * (never a section or dense id, AGENTS 5 — so `section` is cleared, the route's tap handle with it), the part as the page
 * names it, the tab, the day, and from Conditions the gauge charted, the quantity and span picked and the gauge feed's
 * version. Still listed in "Where you were", which the reader can switch off.
 */
export function waterReportWhere(a: {
  view: "conditions" | "map" | "info"; water?: string | null; place?: string | null; part?: number | null; partLabel?: string | null;
  day?: string | null; station?: string | null; quantity?: string | null; span?: string | null; feed?: string | null;
}): ReportWhere {
  const say = MENU_WORDS.report.where;
  // only what is known is set: a null here would blank the route's own fact (its day) in the menu's merge
  const known = Object.entries({ place: a.place, water: a.water, part: a.part, partLabel: a.partLabel, day: a.day,
                                 station: a.station, quantity: a.quantity, span: a.span, feed: a.feed })
    .filter(([, v]) => v !== null && v !== undefined);
  return { screen: say[a.view], tab: say.tabs[a.view], section: null, ...Object.fromEntries(known) };
}

/** "Screen: water · regs" / "Water: Vedder River (item 356…)" / … — one line per thing the reader was looking at. */
export function whereLines(w: ReportWhere): string[] {
  const say = MENU_WORDS.report.where;
  const out: string[] = [];
  if (w.screen) out.push(say.screen(w.screen));
  if (w.tab) out.push(say.tab(w.tab));
  if (w.place || w.water) out.push(say.water([w.place, w.water ? `(${w.water})` : null].filter(Boolean).join(" ")));
  const part = [w.part ?? null, w.partLabel ? `(${w.partLabel})` : null].filter((x) => x !== null).join(" ");
  if (part) out.push(say.part(part));
  if (w.link) out.push(say.link(w.link));
  // (T352) the section handle is sent with this row, so it is listed (meaningful only beside its data release)
  if (w.section !== null && w.section !== undefined) out.push(say.section(w.section));
  if (w.mode) out.push(say.mode(MENU_WORDS.report.modes[w.mode as keyof typeof MENU_WORDS.report.modes] ?? w.mode));
  if (w.day) out.push(say.day(w.day));
  if (w.station) out.push(say.station(w.station));
  if (w.quantity) out.push(say.quantity(w.quantity));
  if (w.span) out.push(say.span(w.span));
  if (w.feed) out.push(say.feed(w.feed));
  return out;
}

/** (T352) the map's zoom and centre as they are sent: zoom to 0.1, the centre to 3 decimals (about 100 m) */
const round = (v: number, places: number) => Math.round(v * 10 ** places) / 10 ** places;
const mapSent = (m: ReportMap) => ({
  zoom: typeof m.zoom === "number" && Number.isFinite(m.zoom) ? round(m.zoom, 1) : null,
  lat: typeof m.lat === "number" && Number.isFinite(m.lat) ? round(m.lat, 3) : null,
  lon: typeof m.lon === "number" && Number.isFinite(m.lon) ? round(m.lon, 3) : null,
});

/** (T352) "Layer: …" / "Forecast: …" / "Zoom 9.4 at 49.123, -121.95" — exactly the map facts a report sends. */
export function mapLines(m: ReportMap | null | undefined): string[] {
  if (!m) return [];
  const say = MENU_WORDS.report.map;
  const out: string[] = [];
  if (m.layer) out.push(say.layer(m.layer));
  if (m.horizon !== null && m.horizon !== undefined) out.push(say.horizon(m.horizon));
  const s = mapSent(m);
  if (s.zoom !== null) out.push(say.zoom(s.zoom));
  if (s.lat !== null && s.lon !== null) out.push(say.centre(s.lat, s.lon));
  return out;
}

/** The diagnostics as the reader sees them before sending: one row per switch, its exact lines beneath. Empty rows go. */
/**
 * (T1197) A REPORT ASKED FROM A SPOT'S PAGE carries the spot's id and never its place: the "Map view" row says where the map
 * LOOKED, and a map opened on a spot looks at it, so that row is never part of such a report (what the reader sees listed, and
 * what is sent, agree). `spotReportWhere` is the one place that names the screen.
 */
export const spotAsked = (d: Pick<Diagnostics, "where">): boolean => d.where.screen === MENU_WORDS.report.where.spot;

/** Where a report asked from a saved spot's page was asked from: the screen and the spot's id (a durable random id, no coordinates). */
export function spotReportWhere(spotId: string): ReportWhere {
  return { screen: MENU_WORDS.report.where.spot, place: MENU_WORDS.report.where.spotId(spotId) };
}

export function diagnosticRows(d: Diagnostics): DiagnosticRowVM[] {
  const lines: Record<DiagKey, string[]> = {
    app: [d.appBuild, d.env ? MENU_WORDS.report.envLine(d.env) : null].filter((x): x is string => !!x),
    platform: d.platform ? [d.platform] : [],
    release: d.release ? [d.release] : [],
    tiles: d.tiles ? [d.tiles] : [],
    where: whereLines(d.where),
    map: spotAsked(d) ? [] : mapLines(d.map),
    install: d.install ? [MENU_WORDS.report.installLine(d.install)] : [],
    errors: [...d.errors],
  };
  return DIAG_KEYS.filter((k) => lines[k].length).map((k) => ({ k, label: DIAG_LABEL[k], lines: lines[k] }));
}

/** The report as it will be sent: the kind of problem (when the form asks it), what the reader wrote, then exactly the rows they left on. */
export function reportMessage(what: string, d: Diagnostics, on: Partial<Record<DiagKey, boolean>>, reason: ReportReason | null = null):
  { subject: string; body: string } {
  const w = MENU_WORDS.report;
  const where = d.where.place && on.where !== false ? [d.where.place, d.where.tab].filter(Boolean).join(" · ") : "";
  const parts = [...(reason ? [`${w.reason} ${w.reasons[reason]}`] : []), what.trim()];
  const kept = diagnosticRows(d).filter((r) => on[r.k] !== false);
  if (kept.length) parts.push(["--", ...kept.flatMap((r) => (r.lines.length === 1 ? [`${r.label}: ${r.lines[0]}`]
                                                                    : [`${r.label}:`, ...r.lines.map((l) => `  ${l}`)]))].join("\n"));
  return { subject: where ? w.subjectAt(where) : w.subject, body: parts.join("\n\n") };
}

/**
 * (T1707) What the preview shows, under "This is what will be sent": the same message, with the kind of problem and the email the form
 * sends beside it. `asked` absent: this build has no report address, its form asks neither, and the text goes as it is.
 */
export function reportPreview(m: { subject: string; body: string }, asked?: { email: string; contact: boolean } | null): string {
  const w = MENU_WORDS.report;
  const email = asked?.email.trim() ?? "";
  const you = email ? [`${w.email}: ${email}`, ...(asked!.contact ? [w.contact] : [])].join("\n") : null;
  return [m.subject, m.body, you].filter((x) => x !== null).join("\n\n");
}

/** mailto: with the subject and body encoded (RFC 6068: spaces as %20, line breaks as %0D%0A). */
export function mailtoUrl(to: string, m: { subject: string; body: string }): string {
  const enc = (s: string) => encodeURIComponent(s).replace(/%0A/g, "%0D%0A");
  return `mailto:${to}?subject=${enc(m.subject)}&body=${enc(m.body.replace(/\r\n/g, "\n"))}`;
}

// ── (T237) the report, sent ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * Why the reader is reporting: the form's first choice. (T407, owner 2026-11-05) "bug" (the app misbehaves) and "feature"
 * (a request) sit beside the data reasons, so testing finds land apart from wrong data.
 */
export type ReportReason = "rule" | "place" | "missing" | "name" | "bug" | "feature" | "other";
export const REPORT_REASONS: readonly ReportReason[] = ["rule", "place", "missing", "name", "bug", "feature", "other"];

/** The payload's format tag. (T352) report/2 adds the map facts and the install id; the endpoint takes report/1 too. */
export const REPORT_FORMAT = "report/2";
/** Limits the form and the endpoint share (the endpoint enforces them again). */
export const REPORT_LIMITS = { text: 4000, email: 254, errors: 20, line: 300, field: 200 } as const;
/** A pragmatic email shape (the v1 worker's): something@something.tld, no spaces. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** null when the optional email is fine (empty or well formed), else the reason it is refused. */
export function emailProblem(email: string): string | null {
  const e = email.trim();
  if (!e) return null;
  if (e.length > REPORT_LIMITS.email || !EMAIL_RE.test(e)) return MENU_WORDS.report.emailBad;
  return null;
}

/** What the report says about where the reader was and what they run — only what the reader left switched on. */
export interface ReportContext {
  screen?: string; tab?: string; place?: string;
  /** the water's durable item id */
  water?: string;
  part?: number; partLabel?: string;
  /** the tapped section's handle: internal, only meaningful beside `release` and `tiles` */
  section?: number;
  day?: string; mode?: string;
  /** (T569) with "Where you were", from a water's Conditions: the gauge charted, the quantity and span, the feed's version */
  station?: string; quantity?: string; span?: string; feed?: string;
  /** (T352) with "Map view": the layer, the forecast offset ("0", a day, "change"), zoom (0.1) and centre (3 decimals) */
  layer?: string; horizon?: string; zoom?: number; lat?: number; lon?: number;
  /** (T352) with "Install id": the random id made once on this device */
  install?: string;
  app?: string; env?: string;
  platform?: string; release?: string; tiles?: string;
  errors?: string[];
}

export interface ReportPayload {
  format: typeof REPORT_FORMAT;
  /** (T291) set only by a tool's build (`EXPO_PUBLIC_TEST_REPORTS=1`): the staging worker stores it apart and ignores it */
  test?: true;
  /** made on the device, so a queued report re-sent after a lost answer is stored once */
  id: string;
  /** when the reader pressed Send (ISO) */
  created: string;
  reason: ReportReason;
  text: string;
  email: string | null;
  /** (owner 2026-10-29) the reporter ticked "You may contact me about this report" — only ever with an email */
  contact: boolean;
  context: ReportContext;
}

const cut = (s: string, n: number = REPORT_LIMITS.field) => s.slice(0, n);

/**
 * The report as it is SENT: what the reader wrote, the reason, the optional email, and the context — every field from
 * a row the reader left on, nothing from a row they switched off (the section handle goes with "Where you were", the
 * environment with "App version").
 */
export function reportPayload(i: { id: string; created: string; reason: ReportReason; what: string; email: string;
                                   contact?: boolean;
                                   diagnostics: Diagnostics; on: Partial<Record<DiagKey, boolean>> }): ReportPayload {
  const d = i.diagnostics, on = (k: DiagKey) => i.on[k] !== false;
  const c: ReportContext = {};
  const w = d.where;
  if (on("where")) {
    if (w.screen) c.screen = cut(w.screen);
    if (w.tab) c.tab = cut(w.tab);
    if (w.place) c.place = cut(w.place);
    if (w.water) c.water = cut(w.water);
    if (w.part !== null && w.part !== undefined) c.part = w.part;
    const label = w.partLabel ?? w.link;
    if (label) c.partLabel = cut(label);
    if (w.section !== null && w.section !== undefined) c.section = w.section;
    if (w.day) c.day = cut(w.day);
    if (w.mode) c.mode = cut(w.mode);
    if (w.station) c.station = cut(w.station);
    if (w.quantity) c.quantity = cut(w.quantity);
    if (w.span) c.span = cut(w.span);
    if (w.feed) c.feed = cut(w.feed);
  }
  if (on("app")) {
    if (d.appBuild) c.app = cut(d.appBuild);
    if (d.env) c.env = cut(d.env);
  }
  if (on("map") && d.map && !spotAsked(d)) {
    const m = d.map, s = mapSent(m);
    if (m.layer) c.layer = cut(m.layer);
    if (m.horizon !== null && m.horizon !== undefined) c.horizon = String(m.horizon);
    if (s.zoom !== null) c.zoom = s.zoom;
    if (s.lat !== null && s.lon !== null) { c.lat = s.lat; c.lon = s.lon; }
  }
  if (on("install") && d.install) c.install = cut(d.install);
  if (on("platform") && d.platform) c.platform = cut(d.platform);
  if (on("release") && d.release) c.release = cut(d.release);
  if (on("tiles") && d.tiles) c.tiles = cut(d.tiles);
  if (on("errors") && d.errors.length) c.errors = d.errors.slice(-REPORT_LIMITS.errors).map((l) => cut(l, REPORT_LIMITS.line));
  const e = i.email.trim();
  const email = e && !emailProblem(e) ? e : null;
  return { format: REPORT_FORMAT, id: i.id, created: i.created, reason: i.reason,
           text: cut(i.what.trim(), REPORT_LIMITS.text), email, contact: !!email && !!i.contact, context: c };
}

/** The report's map layer line: "conditions flow · satellite", "runs · satellite", or "<water colouring> · <ground>". */
export const reportLayerLine = (mapTab: string, flowParam: string, water: string, basemap: string): string =>
  `${mapTab === "conditions" ? `conditions ${flowParam}` : mapTab === "runs" ? "runs" : water} · ${basemap}`;
