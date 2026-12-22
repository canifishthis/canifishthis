import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";
import type {
  EntryDetail as EntryDetailT, IdList, Mode, PendingBuild, Progress, QueueOrder, QueueRow, RegionSummary,
  ReviewFilter, EntrySeverity, SeverityFilter, Status, Tier,
} from "./types";
import { ALL_REGIONS, FilterBar } from "./components/FilterBar";
import { QueueList } from "./components/QueueList";
import { applyPv, PV_DEFAULT, PvControls, type PvFilter } from "./components/Preverify";
import { EntryDetail } from "./components/EntryDetail";
import { ProgressBar } from "./components/ProgressBar";
import { isTyping, keepSelected, nextUnsure, paceSamples, recordPace } from "./review";
import { DFO_HASH } from "./components/DfoReview";
import { CheckReview } from "./components/CheckReview";
import { TIDAL_HASH, TidalReview } from "./components/TidalReview";
import { SLOUGH_HASH, SloughReview } from "./components/SloughReview";
import { LockedView, useClosed } from "./components/Locked";
import { CASCADE_HASH, CascadeView } from "./components/CascadeView";
import { INSEASON_HASH, InSeasonReview } from "./components/InSeasonReview";
import { REPORTS_HASH, ReportsView } from "./components/ReportsView";
import { TopNav } from "./components/TopNav";
import { P1_HASH, P1Quick } from "./components/P1Quick";
import { clearIdsParam, idsParam, IdsBar } from "./components/IdsBar";
import { current as writeThrough, subscribe as onWriteThrough, writeEnded } from "./curatedSave";
import { failed } from "./failures";
import { whileSelected } from "./keys";

/** T164: the URL hash opens the DFO review mode (`#dfo/<location_id>`) */
const inDfo = () => decodeURIComponent(window.location.hash.slice(1)).startsWith(DFO_HASH);
/** T212: ... and the Tidal mode (`#tidal/<candidate id>`) */
const inTidal = () => decodeURIComponent(window.location.hash.slice(1)).startsWith(TIDAL_HASH);
/** T55: `#sloughs/<polygon id>` opens the Slough mode (pre-marks to confirm) */
const inSloughs = () => decodeURIComponent(window.location.hash.slice(1)).startsWith(SLOUGH_HASH);
/** T229: `#cascade/<watershed>` opens the DFO Cascade map (which DFO places apply where) */
const inCascade = () => decodeURIComponent(window.location.hash.slice(1)).startsWith(CASCADE_HASH);
/** T230: `#inseason/<row id>` opens the In-season tab (the provincial in-season rows and where each applies) */
const inInseason = () => decodeURIComponent(window.location.hash.slice(1)).startsWith(INSEASON_HASH);
/** T237: `#reports/<id>` opens the Reports tab (problem reports from the app) */
const inReports = () => decodeURIComponent(window.location.hash.slice(1)).startsWith(REPORTS_HASH);
/** owner 2026-10-28: `#p1/` opens the P1 quick-confirm view (Entries sub-tab) */
/** T532: `#checks/<entry#rule | dfo place>` opens the extents checklist (regulations and DFO, by water) */
const CHECKS_HASH = "checks/";
const inChecks = () => decodeURIComponent(window.location.hash.slice(1)).startsWith(CHECKS_HASH);
const inP1 = () => decodeURIComponent(window.location.hash.slice(1)).startsWith(P1_HASH);

/** THE REVIEW TIERS (PLAN §3, `tiers.TIERS`) — entries only: a split point is checked by proxy on
 *  the map of each entry whose rules name it (T184), never as a target of its own. */
const TIERS: Tier[] = ["P1", "Z", "P2", "P3", "P4", "sweep"];
/** the entry severities (`severity.LEVELS`), the review order's first key (owner 2026-10-26) */
const SEVERITIES: EntrySeverity[] = ["high", "medium", "low", "none", "later"];

/* THE REVIEW SCREEN (T134, T184): the one queue on the left, the open entry on the right. It writes
   one thing, a reviewer's mark; there is no other mode (T185 retired the editors). The URL's hash is
   the open entry (`#r5:dean_river@5-9`), so a reload or a shared link resumes there. */
export default function App() {
  // the checks, the problem categories and the commands the server reviews with
  const [mode, setMode] = useState<Mode | null>(null);
  const closed = useClosed();          // T325: the closed (locked) review domains
  // T164: the DFO salmon extents review — the same app, the same one write (a mark)
  const [dfo, setDfo] = useState(inDfo);
  // T212: the proposed tidal boundaries — read only; accepting one records a mark
  const [tidal, setTidal] = useState(inTidal);
  const [sloughs, setSloughs] = useState(inSloughs);
  const [cascade, setCascade] = useState(inCascade);
  const [inseason, setInseason] = useState(inInseason);
  const [reportsTab, setReportsTab] = useState(inReports);
  const [p1, setP1] = useState(inP1);
  const [checks, setChecks] = useState(inChecks);
  const [regions, setRegions] = useState<RegionSummary[]>([]);
  // THE ONE QUEUE (T135, PLAN §3): every region, in the review order, by default
  const [region, setRegion] = useState(ALL_REGIONS);
  const [status, setStatus] = useState<Status | "">("");
  const [tier, setTier] = useState<Tier | "">("");
  // owner 2026-10-26: is there a real issue — a level, or "issues" (high + medium)
  const [severity, setSeverity] = useState<SeverityFilter>("");
  // the reviewer's pass: which marks to list, and in what order — the review order by default
  // (tier, then the most urgent risk factor; T135), or the book's (region, page)
  const [verify, setVerify] = useState<ReviewFilter>("");
  const [order, setOrder] = useState<QueueOrder>("risk");
  const [allRows, setRows] = useState<QueueRow[]>([]);
  // owner 2026-10-27: the second method's verdict on each entry's split proposals — filter / order
  const [pvf, setPvf] = useState<PvFilter>(PV_DEFAULT);
  // T89: only the entries whose rules bind no water (owner Q45), listed with their leads
  const [t89Only, setT89Only] = useState(false);
  // T414: `/?ids=<file>` — only the entries that file lists (the yearly diff's review list). A list
  // that cannot be read shows nothing (and says why), never the whole queue.
  const [idsPath, setIdsPath] = useState<string | null>(idsParam);
  const [idList, setIdList] = useState<IdList | null>(null);
  const [idsError, setIdsError] = useState("");
  const loadIds = useCallback(() => {
    if (!idsPath) { setIdList(null); setIdsError(""); return; }
    api.idList(idsPath).then((l) => { setIdList(l); setIdsError(""); })
      .catch((e) => { setIdList(null); setIdsError(e instanceof Error ? e.message : String(e)); });
  }, [idsPath]);
  useEffect(() => { loadIds(); }, [loadIds]);
  const idSet = useMemo(() => (idList ? new Set(idList.ids) : null), [idList]);
  const rows = useMemo(() => applyPv(allRows.filter((r) => (!t89Only || r.t89)
    && (!idsPath || (idSet !== null && idSet.has(r.entry_id)))), pvf),
    [allRows, pvf, t89Only, idsPath, idSet]);
  const idsHidden = idList ? idList.found - rows.length : 0;
  const [loadingRows, setLoadingRows] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<EntryDetailT | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [samples, setSamples] = useState<number[]>(paceSamples);
  const [error, setError] = useState<string>("");
  // bumped by refresh so the map (and anything keyed on it) refetches even for the same item — after
  // an atlas rebuild run from a terminal the backend drops its caches and the geometry is new
  const [reloadKey, setReloadKey] = useState(0);
  // when the open entry was opened — its time to the last mark is the reviewer's pace
  const openedAt = useRef<number>(Date.now());

  useEffect(() => {
    api.mode().then(setMode).catch((e) => setError(`mode: ${e}`));
    api.regions().then(setRegions).catch((e) => setError(String(e)));
  }, []);

  const loadProgress = useCallback(() => {
    api.progress().then(setProgress).catch(failed("the review progress"));
  }, []);
  useEffect(() => { loadProgress(); }, [loadProgress]);

  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  // T742 E5 (perf): the entries list (811 KB, 16 s cold) is read only while the entries screen is the one shown — the
  // DFO, checklist and other tabs never show it
  const entriesShown = !(dfo || tidal || sloughs || cascade || inseason || reportsTab || p1 || checks);
  const loadRows = useCallback(() => {
    if (!region || !entriesShown) return;
    setLoadingRows(true);
    api
      .entries(region === ALL_REGIONS ? undefined : region, status, "", verify, order, tier, severity)
      // THE OPEN ENTRY STAYS IN THE LIST after it is marked (a "to do" filter drops it otherwise)
      .then((fresh) => setRows((old) => keepSelected(fresh, old, selectedRef.current)))
      .catch((e) => setError(String(e)))
      .finally(() => setLoadingRows(false));
  }, [region, status, verify, order, tier, severity, entriesShown]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  /** read an entry, and show it only while it is still the one selected */
  const readEntry = useCallback((entryId: string, and?: (d: EntryDetailT) => void) =>
    api.entry(entryId).then(whileSelected(selectedRef, entryId, (d) => { and?.(d); setDetail(d); })), []);

  const outcomes = useRef(writeThrough().outcomes);
  useEffect(() => onWriteThrough((s) => {
    const before = outcomes.current, id = selectedRef.current;
    outcomes.current = s.outcomes;
    if (id && writeEnded(before, s.outcomes, id)) readEntry(id).catch(failed("the entry"));
  }), [readEntry]);

  const loadDetail = useCallback((entryId: string) => {
    setSelected(entryId);
    selectedRef.current = entryId;
    openedAt.current = Date.now();
    // the open entry is in the URL, so a reload or a shared link lands on it (resume in place)
    if (decodeURIComponent(window.location.hash.slice(1)) !== entryId)
      window.history.replaceState(null, "", `#${encodeURIComponent(entryId)}`);
    readEntry(entryId).catch((e) => setError(String(e)));
  }, [readEntry]);

  // Open what the URL names (#r5:dean_river@5-9), in its own region — on load, and whenever the
  // hash changes (a pasted link, the browser's back button). A reload resumes there.
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const only = (m: "sloughs" | "cascade" | "dfo" | "tidal" | "inseason" | "reports" | "p1" | "checks" | "") => {
        setChecks(m === "checks");
        setReportsTab(m === "reports");
        setP1(m === "p1");
        setSloughs(m === "sloughs"); setCascade(m === "cascade");
        setDfo(m === "dfo"); setTidal(m === "tidal"); setInseason(m === "inseason");
      };
      if (id.startsWith(SLOUGH_HASH)) { only("sloughs"); return; }
      if (id.startsWith(INSEASON_HASH)) { only("inseason"); return; }
      if (id.startsWith(REPORTS_HASH)) { only("reports"); return; }
      if (id.startsWith(P1_HASH)) { only("p1"); return; }
      if (id.startsWith(CHECKS_HASH)) { only("checks"); return; }
      if (id.startsWith(CASCADE_HASH)) { only("cascade"); return; }
      if (id.startsWith(DFO_HASH)) { only("dfo"); return; }
      if (id.startsWith(TIDAL_HASH)) { only("tidal"); return; }
      only("");
      if (!id) return;
      setSelected(id);
      selectedRef.current = id;
      openedAt.current = Date.now();
      // the entry's own region, unless the one queue (every region) is showing
      readEntry(id, (d) => setRegion((r) => (r === ALL_REGIONS ? r : d.region)))
        .catch((e) => setError(String(e)));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [readEntry]);

  // Where the open entry sits in the list, and its neighbours — so a reviewer can walk the
  // whole queue in order without going back to the list.
  const list = rows.map((r) => ({ id: r.entry_id, verify: r.verify }));
  const idx = list.findIndex((r) => r.id === selected);
  const nav = {
    pos: idx + 1,
    total: list.length,
    onPrev: idx > 0 ? () => loadDetail(list[idx - 1].id) : undefined,
    onNext: idx >= 0 && idx < list.length - 1 ? () => loadDetail(list[idx + 1].id)
      : idx < 0 && list.length ? () => loadDetail(list[0].id) : undefined,
  };
  const navRef = useRef({ nav, list, idx });
  navRef.current = { nav, list, idx };

  // j / k: next / previous; u: the next entry marked unsure (PLAN §4 keys)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (isTyping(ev.target) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const N = navRef.current;
      if (ev.key === "j" && N.nav.onNext) { N.nav.onNext(); ev.preventDefault(); }
      else if (ev.key === "k" && N.nav.onPrev) { N.nav.onPrev(); ev.preventDefault(); }
      else if (ev.key === "u") {
        const i = nextUnsure(N.list, N.idx < 0 ? -1 : N.idx);
        if (i >= 0) { loadDetail(N.list[i].id); ev.preventDefault(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loadDetail]);

  // THE PENDING BUILD (T133, PLAN §5): the entries and splits changed since the last build, and the
  // command the owner runs. While anything waits it is re-read once a minute — the server re-reads
  // the reach run / bundle / release by their digests, so when the owner's rebuild lands the list
  // empties and the open entry clears "awaiting build" with no restart.
  const [pending, setPending] = useState<PendingBuild | null>(null);
  const loadPending = useCallback(() => {
    api.pendingBuild().then(setPending).catch(failed("the pending build"));
  }, []);
  useEffect(() => { loadPending(); }, [loadPending]);
  const waiting = (pending?.entries.length ?? 0) + (pending?.splits.length ?? 0);
  useEffect(() => {
    if (!waiting) return;
    const t = window.setInterval(() => {
      api.pendingBuild().then((p) => {
        setPending(p);
        if (p.entries.length + p.splits.length < waiting) {
          loadRows();
          loadProgress();
          if (selected) readEntry(selected).catch(failed("the entry"));
        }
      }).catch(failed("the pending build"));
    }, 60_000);
    return () => window.clearInterval(t);
  }, [waiting, loadRows, loadProgress, readEntry, selected]);

  // A mark was recorded. When the entry is done: its time is the reviewer's pace, and the next one
  // opens (j). The marked row stays listed (`keepSelected`).
  const onMarked = useCallback((final: boolean) => {
    if (final) setSamples(recordPace((Date.now() - openedAt.current) / 1000));
    loadRows();
    loadProgress();
    loadIds();
    api.regions().then(setRegions).catch(failed("the regions"));
    if (!selected) return;
    if (final && navRef.current.nav.onNext) navRef.current.nav.onNext();
    else readEntry(selected).catch(failed("the entry"));
  }, [loadRows, loadProgress, loadIds, readEntry, selected]);

  if (cascade) {
    return <CascadeView />;
  }
  // T325: a closed (locked) review domain shows its notice in place of the queue
  if (tidal && closed.tidal) return <LockedView domain="tidal" entry={closed.tidal} active="tidal" />;
  if (dfo && closed.dfo) return <LockedView domain="dfo" entry={closed.dfo} active="dfo" sub="extents" />;
  if (sloughs) {
    return <SloughReview />;
  }
  if (inseason) {
    return <InSeasonReview />;
  }
  if (reportsTab) {
    return <ReportsView />;
  }
  if (checks) {
    return mode ? <CheckReview key="checks" mode={mode} source="all" />
      : <div className="app"><TopNav active="entries" sub="checks" /><div className="empty-state">loading…</div></div>;
  }
  if (p1) {
    return mode ? <P1Quick mode={mode} /> : <div className="app"><TopNav active="entries" sub="p1" /><div className="empty-state">loading…</div></div>;
  }
  // owner 2026-10-28: the tab's own shell and "loading…" while /api/mode is in flight — not the entries screen
  if ((tidal || dfo) && !mode) {
    return (
      <div className="app">
        <TopNav active={dfo ? "dfo" : "tidal"} sub={dfo ? "extents" : undefined} />
        <div className="main"><div className="detail"><div className="empty-state">loading…</div></div></div>
      </div>
    );
  }
  if (tidal && mode) {
    return <TidalReview mode={mode} />;
  }
  if (dfo && mode) {
    return <CheckReview key="dfo" mode={mode} source="dfo" />;
  }

  return (
    <div className="app">
      <FilterBar
        regions={regions}
        region={region}
        status={status}
        onRegion={(r) => {
          setRegion(r);
          setSelected(null);
          setDetail(null);
        }}
        onStatus={setStatus}
        verify={verify}
        onVerify={setVerify}
        order={order}
        onOrder={setOrder}
        onRefresh={() => {
          loadRows();
          loadProgress();
          loadIds();
          api.regions().then(setRegions).catch(failed("the regions"));
          if (selected) readEntry(selected).catch(failed("the entry"));
          loadPending();
          setReloadKey((k) => k + 1);
        }}
        moreSet={(tier ? 1 : 0) + (severity ? 1 : 0) + (pvf.pv || pvf.first ? 1 : 0) + (t89Only ? 1 : 0)}
        more={
          <>
            <div>
              <label>severity</label>
              <select value={severity} aria-label="severity" data-testid="severity-filter"
                onChange={(e) => setSeverity(e.target.value as SeverityFilter)}>
                <option value="">all (lake split later hidden)</option>
                <option value="all">all + lake split later</option>
                <option value="issues">high + medium (real issues)</option>
                {SEVERITIES.map((s) => <option key={s} value={s}>{s === "later" ? "lake split later" : s}</option>)}
              </select>
            </div>
            <div>
              <label>tier</label>
              <select value={tier} aria-label="tier" onChange={(e) => setTier(e.target.value as Tier | "")}>
                <option value="">all</option>
                {TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <label className="check" title="T89: entries whose rules bind no water — leave unbound and listed (owner Q45)">
              <input type="checkbox" data-testid="t89-filter" checked={t89Only}
                onChange={(e) => setT89Only(e.target.checked)} />
              {" "}awaiting water ({allRows.filter((r) => r.t89).length})
            </label>
            <PvControls value={pvf} onChange={setPvf} rows={allRows} dupes={false} />
            <ProgressBar progress={progress} samples={samples} commands={mode?.commands} />
          </>
        }
      />
      {idsPath && (
        <IdsBar path={idsPath} list={idList} error={idsError} hidden={idsHidden}
          onClear={() => { clearIdsParam(); setIdsPath(null); }} />
      )}
      {pending && waiting > 0 && (
        <div className="pending-build" data-testid="pending-build" style={{ margin: 8 }}>
          <strong>Awaiting build:</strong>{" "}
          {pending.entries.length} entr{pending.entries.length === 1 ? "y" : "ies"}
          {pending.splits.length > 0 && `, ${pending.splits.length} split${pending.splits.length === 1 ? "" : "s"}`}
          {" "}— only T and R can be marked on them until it runs. Run, in order:{" "}
          {pending.commands.map((c) => <code key={c} className="cmd">{c}</code>)}
          {pending.splits_checked === "ids" && (
            <span className="dim"> (the served atlas predates its split record: a MOVED split is not seen until the next atlas build)</span>
          )}
          <details className="pending-list" data-testid="pending-list">
            <summary>what is waiting</summary>
            <ul>
              {pending.splits.map((s) => (
                <li key={`s:${s.split_id}`}>split <code>{s.split_id}</code> — {s.reasons.join(", ")}</li>
              ))}
              {pending.entries.slice(0, 200).map((e) => (
                <li key={e.entry_id}>
                  <a href={`#${encodeURIComponent(e.entry_id)}`}>{e.name}</a> <span className="dim">r{e.region}</span> — {e.reasons.join(", ")}
                  {e.splits.length > 0 && <span className="dim"> ({e.splits.join(", ")})</span>}
                </li>
              ))}
              {pending.entries.length > 200 && <li className="dim">… {pending.entries.length - 200} more</li>}
            </ul>
          </details>
        </div>
      )}
      {error && (
        <div className="errors" style={{ margin: 8 }}>
          {error}{" "}
          <button className="btn" style={{ padding: "2px 8px" }} onClick={() => setError("")}>
            dismiss
          </button>
        </div>
      )}
      <div className="main">
        <QueueList
          rows={rows}
          selected={selected}
          loading={loadingRows}
          onSelect={loadDetail}
          facts={progress?.facts}
        />
        {detail && mode ? (
          <EntryDetail
            key={detail.entry.entry_id}
            detail={detail}
            onNavigate={loadDetail}
            reloadKey={reloadKey}
            nav={nav}
            mode={mode}
            onMarked={onMarked}
          />
        ) : (
          <div className="detail">
            <div className="empty-state">Select an entry from the queue.</div>
          </div>
        )}
      </div>
    </div>
  );
}
