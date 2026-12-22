import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { failedLine, keptReport, leftOut, listNotes, listState, mergeReports, sourceName, SOURCES, syncedLine, type ListState,
  type ListStates } from "../reportSources";
import { isTyping } from "../review";
import type { CrashKind, CrashList, Report, ReportReason, ReportSource } from "../types";
import { MapPanel } from "./MapPanel";
import { TopNav, setBadge } from "./TopNav";
import { errorText, failed } from "../failures";

export const REPORTS_HASH = "reports/";
/** the Crashes sub-tab; a report id is 16 hex digits, so never this word */
const inCrashes = () => decodeURIComponent(window.location.hash.slice(1)) === `${REPORTS_HASH}crashes`;

/* THE REPORTS TAB (T237): problem reports the app sent, pulled by "Sync" through the backend (GET /api/reports) from
   BOTH feeds workers (T558 item 7): production's, the live app, and staging's, test builds. Each is its own group, with
   its own sync time, its own failure and its own "this list is cut" (../reportSources). READ ONLY on the server side: the
   reports and each one's STATUS (new / looking / fixed / won't fix) are kept in this browser (localStorage) — a
   to-do list for the owner, never a mark (AGENTS 66). A report names its water (item id) and, from a part / section
   page, the tapped section's handle: resolved to a piece of this build's map only when the report's tiles are this
   build's vintage. */

export type ReportStatus = "new" | "looking" | "fixed" | "wontfix";
const STATUSES: { k: ReportStatus; t: string; chip: string }[] = [
  { k: "new", t: "new", chip: "chip-tag new" },
  { k: "looking", t: "looking", chip: "chip-tag conf-medium" },
  { k: "fixed", t: "fixed", chip: "chip-tag conf-high" },
  { k: "wontfix", t: "won't fix", chip: "chip-tag" },
];
const REASON: Record<ReportReason, string> = {
  rule: "Wrong rule", place: "Wrong place on the map", missing: "Missing water", name: "Wrong name",
  bug: "App bug", feature: "Feature request", other: "Something else",
};

const KEY_REPORTS = "curation-review.reports.v1";
const KEY_STATUS = "curation-review.reports.status.v1";
/** what each worker's last good answer said about itself; before T558 item 7 only staging's time was kept */
const KEY_LISTS = "curation-review.reports.lists.v1";
const KEY_SYNCED = "curation-review.reports.synced.v1";
function readLS<T>(k: string, d: T): T {
  try { const v = window.localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
}
function writeLS(k: string, v: unknown) {
  try { window.localStorage.setItem(k, JSON.stringify(v)); } catch { /* per viewer only */ }
}

function readLists(): ListStates {
  const at = readLS<string | null>(KEY_SYNCED, null);
  return readLS<ListStates>(KEY_LISTS, at ? { staging: { at, truncated: null, skipped: null } } : {});
}

type Filter = "open" | ReportStatus | "all";
type Errors = Partial<Record<ReportSource, string>>;

/** The kept reports and their Sync. Held by the tab, not by the list, so a Sync goes on while Crashes is open; and saved
 *  outside the state updaters (React drops those of a view that is gone), so leaving the tab loses no answer either. */
function useReports() {
  const [reports, setReports] = useState<Report[]>(() => readLS<Report[]>(KEY_REPORTS, []).map(keptReport));
  const [lists, setLists] = useState<ListStates>(readLists);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const now = useRef({ reports, lists });
  const sync = useCallback(() => {
    setBusy(true);
    setErrors({});
    // each worker on its own: one that fails says so in its group, and the other's reports still arrive
    void Promise.all(SOURCES.map(({ id }) => api.reports(id)
      .then((got) => {
        now.current = { reports: mergeReports(now.current.reports, got),
                        lists: { ...now.current.lists, [id]: listState(got, new Date().toISOString()) } };
        writeLS(KEY_REPORTS, now.current.reports);
        writeLS(KEY_LISTS, now.current.lists);
        setReports(now.current.reports);
        setLists(now.current.lists);
      })
      .catch((e) => setErrors((old) => ({ ...old, [id]: errorText(e) })))))
      .finally(() => setBusy(false));
  }, []);
  return { reports, lists, errors, busy, sync };
}

/** the Reports tab: the reports, or its Crashes sub-tab */
export function ReportsView() {
  // App keeps this view mounted while the hash moves inside `reports/`, so the sub-tab is read here
  const [crashes, setCrashes] = useState(inCrashes);
  useEffect(() => {
    const onHash = () => setCrashes(inCrashes());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const kept = useReports();
  return crashes ? <CrashesView /> : <ReportList {...kept} />;
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** one worker's part of the list: its name, how many (nothing for a list never read), when it was read, and what is wrong with it, then its rows */
function SourceGroup({ id, count, state, error, what, children }: {
  id: ReportSource; count: string; state: ListState | undefined; error: string | undefined;
  what: "reports" | "crash kinds"; children: React.ReactNode;
}) {
  const s = SOURCES.find((x) => x.id === id)!;
  return (
    <section data-testid={`source-${id}`} aria-label={s.name}>
      <div className="source-head" title={s.title}>
        <strong>{s.name}</strong><span>{count}</span><span className="dim">{syncedLine(state)}</span>
      </div>
      {error && <div className="source-note failed" role="alert" data-testid={`source-error-${id}`}>{failedLine(error, state, what)}</div>}
      {listNotes(state, what).map((n) => <div key={n} className="source-note" data-testid={`source-note-${id}`}>{n}</div>)}
      {children}
    </section>
  );
}

function ReportList({ reports, lists, errors, busy, sync }: ReturnType<typeof useReports>) {
  const [status, setStatusMap] = useState<Record<string, ReportStatus>>(() => readLS(KEY_STATUS, {}));
  const [filter, setFilter] = useState<Filter>("open");
  const [showTest, setShowTest] = useState(false);
  const [selected, setSelected] = useState<string | null>(() => {
    const h = decodeURIComponent(window.location.hash.slice(1));
    return h.startsWith(REPORTS_HASH) ? h.slice(REPORTS_HASH.length) || null : null;
  });
  const st = (id: string): ReportStatus => status[id] ?? "new";

  const setStatus = useCallback((id: string, s: ReportStatus) => {
    setStatusMap((m) => { const next = { ...m, [id]: s }; writeLS(KEY_STATUS, next); return next; });
  }, []);

  // (T291) test reports are hidden unless asked for, and never counted
  const shown = useMemo(() => (showTest ? reports : reports.filter((r) => !r.test)), [reports, showTest]);
  const hiddenTests = reports.length - reports.filter((r) => !r.test).length;
  const counts = useMemo(() => {
    const c: Record<ReportStatus, number> = { new: 0, looking: 0, fixed: 0, wontfix: 0 };
    for (const r of reports) if (!r.test) c[st(r.id)]++;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reports, status]);
  useEffect(() => { setBadge("reports", String(counts.new + counts.looking)); }, [counts]);

  // in the order drawn (group by group), so j / k walk the screen
  const rows = useMemo(() => SOURCES.flatMap(({ id }) => shown.filter((r) => {
    const s = st(r.id);
    return r.source === id && (filter === "all" || (filter === "open" ? s === "new" || s === "looking" : s === filter));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [shown, status, filter]);
  const chosen = shown.find((r) => r.id === selected) ?? null;

  const open = useCallback((id: string) => {
    setSelected(id);
    window.history.replaceState(null, "", `#${REPORTS_HASH}${encodeURIComponent(id)}`);
  }, []);
  const idx = rows.findIndex((r) => r.id === selected);
  const nav = useRef({ next: null as string | null, prev: null as string | null });
  nav.current = { next: idx >= 0 && idx < rows.length - 1 ? rows[idx + 1].id : !selected && rows.length ? rows[0].id : null,
                  prev: idx > 0 ? rows[idx - 1].id : null };
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (isTyping(ev.target) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "j" && nav.current.next) { open(nav.current.next); ev.preventDefault(); }
      else if (ev.key === "k" && nav.current.prev) { open(nav.current.prev); ev.preventDefault(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const row = (r: Report) => {
    const s = STATUSES.find((x) => x.k === st(r.id))!;
    return (
      <div key={`${r.source}:${r.id}`} data-report={r.id} className={`queue-row${r.id === selected ? " selected" : ""}`}
        onClick={() => open(r.id)}>
        <div className="name">
          {r.item?.name ?? r.context.place ?? "(no water)"}
          <span className={s.chip}>{s.t}</span>
        </div>
        <div className="meta">
          <span>{REASON[r.reason] ?? r.reason}</span>
          <span>{r.received.slice(0, 16).replace("T", " ")}</span>
          {r.reply && <span className="chip-tag conf-high" title="the reporter allowed contact">reply ok</span>}
        </div>
        <div className="meta">{r.text.length > 140 ? `${r.text.slice(0, 140)}…` : r.text}</div>
      </div>
    );
  };

  return (
    <div className="app reports-mode" data-testid="reports-mode">
      <div className="filterbar-wrap">
        <TopNav active="reports" sub="reports" right={<>
          <span className="progress" data-testid="reports-progress">
            <strong>{counts.new}</strong> new · {counts.looking} looking · {counts.fixed} fixed · {counts.wontfix} won't fix
          </span>
          <select aria-label="reports filter" data-testid="reports-filter" value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}>
            <option value="open">open (new + looking)</option>
            {STATUSES.map((s) => <option key={s.k} value={s.k}>{s.t}</option>)}
            <option value="all">all</option>
          </select>
          <label className="dim" style={{ fontSize: 12, display: "inline-flex", gap: 4, alignItems: "center" }}
            title="reports sent by our own tools (test bed, smoke runs); the staging worker deletes them after 7 days">
            <input type="checkbox" data-testid="reports-show-test" checked={showTest} onChange={(e) => setShowTest(e.target.checked)} />
            show test reports{hiddenTests ? ` (${hiddenTests})` : ""}</label>
          <button className="btn small primary" data-testid="reports-sync" disabled={busy} onClick={sync}
            title="read the reports from the live app and from staging, each through its own feeds worker">
            {busy ? "Syncing…" : "Sync"}</button>
        </>} />
      </div>
      <div className="main">
        <div className="queue" data-testid="reports-queue">
          {SOURCES.map(({ id }) => {
            const mine = rows.filter((r) => r.source === id);
            return (
              <SourceGroup key={id} id={id} what="reports" state={lists[id]} error={errors[id]}
                count={lists[id] || mine.length ? plural(mine.length, "report") : ""}>
                {mine.map(row)}
              </SourceGroup>
            );
          })}
        </div>
        {chosen ? (
          <ReportDetail key={chosen.id} r={chosen} status={st(chosen.id)} onStatus={(s) => setStatus(chosen.id, s)}
            nav={{ pos: idx + 1, total: rows.length,
                   onNext: nav.current.next ? () => open(nav.current.next!) : undefined,
                   onPrev: nav.current.prev ? () => open(nav.current.prev!) : undefined }} />
        ) : (
          <div className="detail"><div className="empty-state">{reports.length ? "Select a report." : "No reports yet — press Sync."}</div></div>
        )}
      </div>
    </div>
  );
}

interface Nav { pos: number; total: number; onNext?: () => void; onPrev?: () => void }

function ReportDetail({ r, status, onStatus, nav }: { r: Report; status: ReportStatus; onStatus: (s: ReportStatus) => void; nav: Nav }) {
  const c = r.context;
  const itemId = r.item?.id ?? r.section?.items[0] ?? null;
  const [section, setSection] = useState<GeoJSON.FeatureCollection | null>(null);
  useEffect(() => {
    setSection(null);
    if (!r.section || r.section.vintage !== "same" || !c.tiles) return;
    let live = true;
    fetch(`/api/reports/section?sid=${r.section.sid}&tiles=${encodeURIComponent(c.tiles)}`)
      .then((x) => (x.ok ? x.json() : Promise.reject(new Error(`${x.status} /api/reports/section`)))).then((g) => live && g && setSection(g))
      .catch(failed("the reported section"));
    return () => { live = false; };
  }, [r.section, c.tiles]);
  const facts: [string, string | undefined][] = [
    ["Sent from", sourceName(r.source)],
    ["Where", [c.place, c.partLabel ? `· ${c.partLabel}` : null, c.part !== undefined ? `(part ${c.part})` : null].filter(Boolean).join(" ") || undefined],
    ["Screen", [c.screen, c.tab].filter(Boolean).join(" · ") || undefined],
    ["Day", c.day], ["Map colours", c.mode],
    ["App", [c.app, c.env ? `(${c.env})` : null].filter(Boolean).join(" ") || undefined], ["Platform", c.platform],
    ["Gauge station", c.station], ["Quantity", c.quantity], ["Span", c.span], ["Feed", c.feed],
    ["Release", c.release], ["Tiles", c.tiles],
    ["Sent", `${r.created} · received ${r.received}`],
    ["Email", r.email ? `${r.email}${r.contact ? " · may be contacted" : " · contact NOT allowed"}` : undefined],
  ];
  return (
    <div className="detail review-mode" data-testid="reports-detail">
      <div className="detail-cols">
        <div className="detail-content">
          <div className="verify-bar">
            <div className="verify-row">
              <strong>{REASON[r.reason] ?? r.reason}</strong>
              <span className="dim">{r.item?.name ?? c.place ?? "no water named"}</span>
              <span className="spacer" style={{ flex: 1 }} />
              <span className="verify-nav">
                <button className="btn small" disabled={!nav.onPrev} onClick={nav.onPrev}>‹ k</button>
                <span className="dim">{nav.pos || "–"}/{nav.total}</span>
                <button className="btn small" disabled={!nav.onNext} onClick={nav.onNext}>j ›</button>
              </span>
            </div>
            <div className="verify-row" role="radiogroup" aria-label="status" style={{ gap: 6 }}>
              <span className="dim">status</span>
              {STATUSES.map((s) => (
                <button key={s.k} role="radio" aria-checked={status === s.k} data-testid={`report-status-${s.k}`}
                  className={`btn small${status === s.k ? " primary" : ""}`} onClick={() => onStatus(s.k)}>{s.t}</button>
              ))}
              <span className="dim" style={{ fontSize: 11 }}>kept in this browser</span>
              <span className="spacer" style={{ flex: 1 }} />
              {r.reply && (
                <a className="btn small primary" data-testid="report-reply" href={r.reply}
                  title="opens a draft in your own mail client — nothing is sent from here">Reply by email</a>
              )}
            </div>
          </div>
          <div className="section">
            <div className="verbatim" data-testid="report-text" style={{ whiteSpace: "pre-wrap" }}>{r.text}</div>
          </div>
          <div className="section">
            <h3>Context</h3>
            <table className="kv" style={{ fontSize: 12 }}><tbody>
              {facts.filter(([, v]) => v).map(([k, v]) => <tr key={k}><td className="dim" style={{ paddingRight: 10 }}>{k}</td><td>{v}</td></tr>)}
            </tbody></table>
            <div className="dim" style={{ fontSize: 12, marginTop: 6 }} data-testid="report-water">
              {itemId ? <>Water <code>{itemId}</code>{r.item && !r.item.known ? " — not in this build's registry" : ""}</> : "No water named."}
              {r.section && (r.section.vintage === "same"
                ? <> · tapped section <code>{r.section.node ?? r.section.sid}</code> (magenta)</>
                : <> · tapped section from {r.section.vintage === "other" ? "another map vintage" : "an unknown vintage"}: not shown</>)}
            </div>
            {c.errors?.length ? (
              <details style={{ marginTop: 6 }}><summary className="dim">recent errors ({c.errors.length})</summary>
                <pre style={{ fontSize: 11, whiteSpace: "pre-wrap" }}>{c.errors.join("\n")}</pre></details>
            ) : null}
            <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>id {r.id}</div>
          </div>
        </div>
        <div className="detail-map" data-testid="reports-map">
          {itemId ? <MapPanel itemId={itemId} preview={section} /> : <div className="empty-state">No water to show.</div>}
        </div>
      </div>
    </div>
  );
}

/* ---- the Crashes sub-tab (T558 item 7): the crash kinds each worker holds (GET /crashes), read only and never kept
   here: it asks when it opens, and again on Sync ---- */

function CrashesView() {
  const [lists, setLists] = useState<Partial<Record<ReportSource, CrashList & { state: ListState }>>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<{ source: ReportSource; hash: string } | null>(null);
  const load = useCallback(() => {
    setBusy(true);
    setErrors({});
    void Promise.all(SOURCES.map(({ id }) => api.crashes(id)
      .then((got) => setLists((old) => ({ ...old, [id]: { ...got, state: listState(got, new Date().toISOString()) } })))
      .catch((e) => setErrors((old) => ({ ...old, [id]: errorText(e) })))))
      .finally(() => setBusy(false));
  }, []);
  useEffect(load, [load]);
  const chosen = selected && lists[selected.source]?.crashes.find((c) => c.hash === selected.hash);
  return (
    <div className="app reports-mode" data-testid="crashes-mode">
      <div className="filterbar-wrap">
        <TopNav active="reports" sub="crashes" right={
          <button className="btn small primary" data-testid="crashes-sync" disabled={busy} onClick={load}
            title="read the crash kinds from the live app and from staging again">{busy ? "Syncing…" : "Sync"}</button>} />
      </div>
      <div className="main">
        <div className="queue" data-testid="crashes-queue">
          {SOURCES.map(({ id }) => {
            const l = lists[id];
            return (
              <SourceGroup key={id} id={id} what="crash kinds" state={l?.state} error={errors[id]}
                count={l ? plural(l.crashes.length, "crash kind") : ""}>
                {l?.crashes.map((c) => (
                  <div key={c.hash} data-crash={c.hash} onClick={() => setSelected({ source: id, hash: c.hash })}
                    className={`queue-row${selected?.source === id && selected.hash === c.hash ? " selected" : ""}`}>
                    <div className="name">{c.sample.name || "(no name)"}</div>
                    <div className="meta"><span>{plural(c.count, "time")}</span><span>last {c.last.slice(0, 16).replace("T", " ")}</span></div>
                    <div className="meta">{(c.sample.message ?? "").slice(0, 140)}</div>
                  </div>
                ))}
                {l && <div className="source-rest dim">{leftOut(l.counts)}</div>}
              </SourceGroup>
            );
          })}
        </div>
        {chosen && selected ? <CrashDetail c={chosen} source={selected.source} />
          : <div className="detail"><div className="empty-state">Select a crash.</div></div>}
      </div>
    </div>
  );
}

function CrashDetail({ c, source }: { c: CrashKind; source: ReportSource }) {
  const facts: [string, string | null | undefined][] = [
    ["Sent from", sourceName(source)], ["Seen", plural(c.count, "time")],
    ["First", c.first], ["Last", c.last],
    ["App versions", Object.entries(c.versions ?? {}).map(([v, n]) => `${v}: ${n}`).join(" · ") || null],
    ["Screen", c.sample.route], ["Platform", c.sample.platform], ["Release", c.sample.release], ["Water", c.sample.water],
  ];
  return (
    <div className="detail" data-testid="crash-detail"><div className="detail-content">
      <div className="section">
        <strong>{c.sample.name || "(no name)"}</strong>
        <div className="verbatim" style={{ whiteSpace: "pre-wrap" }}>{c.sample.message}</div>
      </div>
      <div className="section">
        <table className="kv" style={{ fontSize: 12 }}><tbody>
          {facts.filter(([, v]) => v).map(([k, v]) => <tr key={k}><td className="dim" style={{ paddingRight: 10 }}>{k}</td><td>{v}</td></tr>)}
        </tbody></table>
        <pre style={{ fontSize: 12, whiteSpace: "pre-wrap" }}>{c.sample.stack}</pre>
        <div className="dim" style={{ fontSize: 12 }}>id {c.hash}</div>
      </div>
    </div></div>
  );
}
