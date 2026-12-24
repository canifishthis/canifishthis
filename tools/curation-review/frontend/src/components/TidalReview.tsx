import { SynopsisLink, printedPageOf } from "./SynopsisLink";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type EntryRefused } from "../api";
import type {
  CheckAnswer, EntrySplits, Mode, NewSplit, TidalAlternate, TidalCandidate, TidalDetail, TidalProgress, TidalRow,
} from "../types";
import { getReviewer, isTyping, setReviewer } from "../review";
import { answered, enterSaves } from "../keys";
import { MapPanel } from "./MapPanel";
import { TopNav, FoldToggle, useFold } from "./TopNav";
import { applyPv, PV_DEFAULT, PvBadge, PvControls, type PvFilter } from "./Preverify";
import { errorText, failed } from "../failures";
import { latest } from "../latest";

export const TIDAL_HASH = "tidal/";

const CROSSING_WORDS: Record<string, string> = {
  clean: "polygon crosses once", at_mouth: "polygon edge at the mouth", blobs: "polygon crosses in pieces",
  misses: "polygon misses the stream",
};
const SOURCE_WORDS: Record<string, string> = {
  synopsis_box: "synopsis p.21 box", dfo_tidal_area: "DFO tidal-area page", dfo_notice: "DFO salmon notice",
  synopsis_row: "synopsis row", curated_split: "curated split", curated_split_offset: "curated split (offset)",
  tidal_gauge: "tidal gauge",
};
const PROBLEMS = ["split misplaced", "wrong water", "split missing"];
/** the triage classes and what they mean (T212 follow-up, the tidal-triage summary `tidal_triage` writes); "review" = missed + sanity + multi-crossing */
export const TRIAGE_WORDS: Record<string, string> = {
  missed: "missed — words disagree, polygon unedited", sanity: "sanity — edited, but words disagree",
  "multi-crossing": "multi-crossing — the line goes in, out, in again (gaps filled)",
  "owner-edited": "owner-edited (accepted)", "book agrees": "words agree (accepted)",
  "no claim": "no claim (accepted at the polygon)", "owner-decided": "owner-decided (the owner made the call)",
};
/** the queue's default: only what the owner still has to look at */
export const DEFAULT_TRIAGE = "review";

/** ACCEPT A PROPOSAL: the new split it pre-fills (the proposed cut on the stream, named
 *  "<water>: mouth (tidal boundary)", its aliases in the note) — or, when a curated split sits within
 *  25 m on the same line (`proposed.reuse`), that split named (anchor "split") to take the alias. Pure — the owner's "Record mark" is
 *  the only write. */
export function acceptSplit(c: TidalCandidate): NewSplit {
  const words = c.sources.filter((s) => s.kind !== "tidal_gauge").map((s) => s.words);
  const ru = c.proposed.reuse;
  return {
    ref: `tidal-${c.blk}`, anchor: ru ? "split" : "coord", split_id: ru ? ru.split_id : null,
    name: c.proposed.split_name, on_item: c.items[0] ?? null,
    coord: c.proposed.coord, quote: words.join(" | ").slice(0, 2000),
    note: (ru ? `reuses curated split ${ru.split_id} (${ru.distance_m} m from the tidal point), no new cut; ` : "")
      + (c.proposed.aliases.length ? `aliases: ${c.proposed.aliases.join("; ")}` : ""),
  };
}

/** what each switchable point is, in words */
export const ALT_KIND: Record<TidalAlternate["kind"], string> = {
  words: "the words' landmark", polygon: "polygon crossing", mouth: "FWA mouth", dem: "DEM tidal limit",
  proposed: "the proposal",
};

/** SWITCH THE POINT (owner 2026-10-27): the new split one alternate pre-fills — the proposal's own
 *  split (reuse and all) when it is the proposed one, else a cut at that point named for what it is.
 *  Pure — "Record mark" stays the only write. */
export function altSplit(c: TidalCandidate, a: TidalAlternate): NewSplit {
  if (a.proposed) {
    const base = acceptSplit(c);
    return { ...base, note: `chosen point: ${a.kind} (the proposal) — ${a.label} (${Math.round(a.above_mouth_m)} m above the FWA mouth)`
      + (base.note ? `; ${base.note}` : "") };
  }
  const landmark = a.kind === "words" && a.words ? a.words.split(": ").pop()!.slice(0, 60) : null;
  const name = landmark ? `${c.water}: ${landmark} (tidal boundary)`
    : a.kind === "mouth" ? `${c.water}: mouth (tidal boundary)` : `${c.water}: tidal boundary`;
  const base = acceptSplit(c);
  return {
    ...base, anchor: "coord", split_id: null, name, coord: a.coord,
    note: `chosen point: ${a.kind} — ${ALT_KIND[a.kind]}: ${a.label} (${Math.round(a.above_mouth_m)} m above the FWA mouth`
      + `${a.located_by ? `; ${a.located_by}` : ""}) from the proposed ${c.proposed.split_name}`
      + (c.proposed.aliases.length ? `; aliases: ${c.proposed.aliases.join("; ")}` : ""),
  };
}

/** DFO CONFIRMS THE MOUTH (owner 2026-10-28): the new split a bulk accept records — the cut at the FWA mouth
 *  (DFO's default rule), or the proposal's own split when it already sits there or reuses a curated split. */
export function mouthSplit(c: TidalCandidate): NewSplit {
  const base = acceptSplit(c);
  if (c.proposed.reuse || c.proposed.above_mouth_m < 1) {
    return { ...base, note: `DFO confirms the mouth (T212 pass 2, bulk accept)${base.note ? `; ${base.note}` : ""}` };
  }
  return {
    ...base, anchor: "coord", split_id: null, name: `${c.water}: mouth (tidal boundary)`, coord: c.mouth.coord,
    note: `DFO confirms the mouth (T212 pass 2, bulk accept): the cut at the FWA mouth, not the proposal's `
      + `${Math.round(c.proposed.above_mouth_m)} m${c.proposed.aliases.length ? `; aliases: ${c.proposed.aliases.join("; ")}` : ""}`,
  };
}
/** the rows a "DFO confirms mouth" bulk accept takes: upgrade / new, with no mark in force */
export const mouthAcceptable = (rows: TidalRow[]) =>
  rows.filter((r) => (r.dfo_mouth === "upgrade" || r.dfo_mouth === "new") && (r.verify === "unmarked" || r.verify === "stale"));

/** DFO'S DEFAULT (owner 2026-10-28): "Unless otherwise specified, the tidal boundary is a straight line drawn
 *  between the two most seaward points of land … on either side of the mouth" — the definitions page */
export const DFO_DEFAULT_URL = "https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/definitions-eng.html";
/** the new split a "DFO default: mouth" bulk accept records — the cut at the FWA mouth (or the proposal's
 *  own split when it already sits there) */
export function defaultSplit(c: TidalCandidate): NewSplit {
  const base = acceptSplit(c);
  const why = `DFO default (unless otherwise specified): the mouth — ${DFO_DEFAULT_URL} (bulk accept)`;
  if (c.proposed.above_mouth_m < 1) return { ...base, note: `${why}${base.note ? `; ${base.note}` : ""}` };
  return {
    ...base, anchor: "coord", split_id: null, name: `${c.water}: mouth (tidal boundary)`, coord: c.mouth.coord,
    note: `${why}: the cut at the FWA mouth, not the proposal's ${Math.round(c.proposed.above_mouth_m)} m`
      + (c.proposed.aliases.length ? `; aliases: ${c.proposed.aliases.join("; ")}` : ""),
  };
}
/** the rows the "DFO default: mouth" bulk accept takes: default high (never a conflict), never marked
 *  — or un-accepted by the owner */
export const defaultAcceptable = (rows: TidalRow[]) =>
  rows.filter((r) => r.dfo_default === "high" && !(r.boundary_words?.length) && (r.verify === "unmarked" || r.unaccepted));

/** THE TIDAL TAB'S GROUPS (owner 2026-10-28): every candidate in exactly one; "done" = owner-marked, across them */
export const TIDAL_GROUPS: [TidalGroup, string, string][] = [
  ["mouth", "Mouth (DFO default)", "no source names a boundary in words: DFO's default puts it at the mouth"],
  ["words", "Words name the boundary", "the words are located on the line: review the proposed point"],
  ["locate", "Words name it — not located yet", "the words name a boundary that is not placed yet: place it"],
  ["conflict", "Conflict", "words disagree with the mouth, with each other, or with an owner mark"],
  ["done", "Done", "owner-marked"],
  ["followup", "Follow-ups", "marked, but the tidal writer leaves them out of tidal.json — each says why (T359)"],
];
type TidalGroup = "mouth" | "words" | "locate" | "conflict" | "done" | "followup";
const isDone = (r: TidalRow) => r.verify !== "unmarked" && r.verify !== "stale";
/** THE ROWS OF ONE GROUP: "followup" = the marks the tidal writer leaves out (T359, `followup_why`), whatever
 *  their group; "done" = owner-marked; the others = unmarked rows of that group */
export const inGroup = (r: TidalRow, g: TidalGroup) => (g === "followup" ? !!r.followup_why
  : g === "done" ? isDone(r) : !isDone(r) && (r.group ?? "mouth") === g);
/** "THE WHOLE WATER IS TIDAL" (T359): the mark a whole-water answer records — Place y, call whole, no cut */
export const wholeMark = (target: string, note: string, reviewer: string, seconds: number) => ({
  scope: "tidal" as const, target, answers: { P: "y" as CheckAnswer }, problem: null, note, reviewer, seconds,
  call: "whole" as const,
});

interface Props {
  mode: Mode;
}

/* THE TIDAL REVIEW MODE (T212): every proposed tidal boundary — the owner's DFO tidal polygon held
   against the words (synopsis p.21, the DFO tidal pages and salmon notices, curated splits, tidal
   gauges) — listed, on the map with the polygon's edge, and accepted one by one. Accepting
   PRE-FILLS a mark (Place y + the cut as a new split); "Record mark" is the one write (POST
   /api/marks, scope "tidal"). Nothing here writes splits.json (T185). */
export function TidalReview({ mode }: Props) {
  const [allRows, setRows] = useState<TidalRow[]>([]);
  const [pvf, setPvf] = useState<PvFilter>(PV_DEFAULT);
  const [group, setGroup] = useState<TidalGroup>("words");
  const [q, setQ] = useState("");
  const rows = useMemo(() => applyPv(allRows.filter((r) => inGroup(r, group)
    && (!q.trim() || r.water.toLowerCase().includes(q.trim().toLowerCase()))), pvf), [allRows, pvf, group, q]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const queueSeq = useRef(0);
  const [progress, setProgress] = useState<TidalProgress | null>(null);
  const fold = useFold("tidal");
  const [selected, setSelected] = useState<string | null>(() => {
    const h = decodeURIComponent(window.location.hash.slice(1));
    return h.startsWith(TIDAL_HASH) ? h.slice(TIDAL_HASH.length) || null : null;
  });
  const [detail, setDetail] = useState<TidalDetail | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRows = useCallback(() => {
    const seq = ++queueSeq.current;      // only the latest request lands (a slow earlier one must not overwrite it)
    api.tidalQueue({})
      .then((got) => { if (seq === queueSeq.current) setRows(got); }).catch((e) => setError(String(e)));
    api.tidalProgress().then(setProgress).catch(failed("the tidal progress"));
  }, []);

  // ACCEPT ALL "DFO DEFAULT: MOUTH" (owner 2026-10-28): EVERY candidate nothing specifies — the whole queue,
  // whatever the filters — one owner mark each at the FWA mouth; conflicts and marked rows skipped
  async function acceptDefaults() {
    const who = getReviewer().trim();
    if (!who) { setError("Type your name in a candidate's review box first: every mark names its reviewer."); return; }
    let take: TidalRow[];
    try { take = defaultAcceptable(await api.tidalQueue({})); } catch (e) { setError(String(e)); return; }
    if (!take.length) { setNotice("nothing to accept: every DFO-default row is marked or a conflict"); return; }
    if (!window.confirm(`Accept all ${take.length} "DFO default: mouth" candidate(s): the tidal cut at the FWA mouth?`
      + `\n\nNo source specifies their boundary, so DFO's default applies ("unless otherwise specified … the mouth").`
      + `\nOne mark each (P y), by ${who}. Conflicts and already-marked rows are skipped; a mark can be changed later.`)) return;
    setBulkBusy(true);
    let ok = 0;
    const bad: string[] = [];
    for (const r of take) {
      try {
        const d = await api.tidalCandidate(r.id);
        await api.postMark({ scope: "tidal", target: r.id, answers: { P: "y" }, problem: null,
          note: `DFO default (unless otherwise specified): the mouth — ${r.dfo_default_why ?? ""} — bulk accept`, reviewer: who, seconds: 0,
          new_splits: [defaultSplit(d.candidate)] });
        ok += 1;
        if (ok % 50 === 0) { setNotice(`saving… ${ok}/${take.length}`); api.tidalProgress().then(setProgress).catch(failed("the tidal progress")); }
      } catch (e) {
        bad.push(`${r.water}: ${String(e)}`);
      }
    }
    setBulkBusy(false);
    setNotice(`saved ✓ ${ok} DFO-default mark(s)${bad.length ? ` · ${bad.length} NOT saved` : ""}`);
    if (bad.length) setError(bad.join(" · "));
    loadRows();
  }

  useEffect(() => { loadRows(); }, [loadRows]);

  const open = useCallback((id: string) => {
    setSelected(id);
    window.history.replaceState(null, "", `#${TIDAL_HASH}${encodeURIComponent(id)}`);
  }, []);
  useEffect(() => {
    if (!selected) { setDetail(null); return; }
    setDetail(null);
    let live = true;                        // an answer that comes after the reviewer moved on is dropped
    api.tidalCandidate(selected).then((d) => { if (live) setDetail(d); }).catch((e) => setError(String(e)));
    return () => { live = false; };
  }, [selected]);

  const idx = rows.findIndex((r) => r.id === selected);
  const next = idx >= 0 && idx < rows.length - 1 ? rows[idx + 1].id : !selected && rows.length ? rows[0].id : null;
  const prev = idx > 0 ? rows[idx - 1].id : null;
  const nav = useRef({ next, prev });
  nav.current = { next, prev };
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (isTyping(ev.target) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "j" && nav.current.next) { open(nav.current.next); ev.preventDefault(); }
      else if (ev.key === "k" && nav.current.prev) { open(nav.current.prev); ev.preventDefault(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => {
    if (!selected) return;
    document.querySelector(`[data-tidal="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected, rows]);

    const pct = progress && progress.total ? (100 * progress.done) / progress.total : 0;
  return (
    <div className="app dfo-mode tidal-mode" data-testid="tidal-mode">
      <div className="filterbar-wrap">
        <TopNav active="tidal" right={<>
          <span className="progress dfo-progress" data-testid="tidal-progress">
            {progress ? <><strong>{progress.done}/{progress.total}</strong> marked</> : "…"}
          </span>
          <FoldToggle fold={fold} set={(q ? 1 : 0) + (pvf.pv || pvf.first ? 1 : 0)} />
        </>} />
        <div className="filterbar" data-testid="tidal-groups" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {TIDAL_GROUPS.map(([k, w, why]) => {
            const g = k === "followup" ? undefined : k === "done" ? progress?.groups?.done : progress?.groups?.[k];
            const n = k === "followup" ? (progress?.followups ?? allRows.filter((r) => r.followup_why).length)
              : k === "done" ? (g?.marked ?? 0) : (g ? g.total - g.marked : 0);
            return (
              <button key={k} className={`btn small${group === k ? " primary" : ""}`} title={why} data-testid={`tidal-group-${k}`}
                onClick={() => setGroup(k)} style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                {w} <strong>{n}</strong>
                {g && <span className="progress slim" title={`${g.marked} of ${g.total} marked`}>
                  <span className="bar"><i style={{ width: `${g.total ? (100 * g.marked) / g.total : 0}%` }} /></span></span>}
              </button>);
          })}
          {group === "mouth" && (
            <button className="btn small primary" disabled={bulkBusy || !progress?.groups?.default_acceptable} data-testid="tidal-default-accept"
              onClick={() => void acceptDefaults()}>{bulkBusy ? "saving…" : `Accept all ${progress?.groups?.default_acceptable ?? 0} at the mouth (DFO default)`}</button>
          )}
        </div>
        {fold.open && (
          <div className="filterbar filterbar-more" data-testid="filters-more">
            <PvControls value={pvf} onChange={setPvf} rows={allRows} />
            <input className="dfo-search" placeholder="stream…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="search tidal" />
          </div>
        )}
        <div className="filterbar-line"><div style={{ width: `${pct}%`, height: "100%", background: "var(--accent)" }} /></div>
      </div>
      {notice && <div className="notice" data-testid="tidal-notice" style={{ margin: 8 }}>{notice}{" "}
        <button className="btn" style={{ padding: "2px 8px" }} onClick={() => setNotice("")}>dismiss</button></div>}
      {progress?.followups_error && <div className="errors" style={{ margin: 8 }} data-testid="tidal-followups-error">{progress.followups_error}</div>}
      {error && <div className="errors" style={{ margin: 8 }}>{error}{" "}
        <button className="btn" style={{ padding: "2px 8px" }} onClick={() => setError("")}>dismiss</button></div>}
      <div className="main">
        <div className="queue" data-testid="tidal-queue">
          <div className="queue-group">{rows.length} in {TIDAL_GROUPS.find(([k]) => k === group)?.[1]} — read only; accepting records a mark</div>
          {rows.map((r) => (
            <div key={r.id} data-tidal={r.id} className={`queue-row${r.id === selected ? " selected" : ""}`}
              onClick={() => open(r.id)}>
              <div className="name">
                {r.water}
                <span className={`badge suggest-${r.confidence}`}>{r.confidence}</span>
                {r.verify !== "unmarked" && <span className={`badge verify-${r.verify}`}>{r.verify === "verified" ? "accepted" : r.verify}</span>}
              </div>
              <div className="meta">
                <span>{r.zones.slice(0, 2).join(", ") || `blk ${r.blk}`}</span>
                <span>{r.enters === "ocean" ? "sea" : "tidal water"}</span>
                <span>{r.above_mouth_m > 75 ? `${Math.round(r.above_mouth_m)} m above mouth` : "at the mouth"}</span>
                {r.group === "conflict" && <span className="chip-tag new" title={(r.words_conflict ?? []).join(" | ")}>conflict</span>}
                {r.group === "words" && r.words_confidence && <span className="chip-tag suggested">{r.words_confidence}</span>}
                {r.verify === "unmarked" && <PvBadge pv={r.pv} />}
              </div>
              {group === "followup" && <>
                <div className="meta dfo-text" data-testid="tidal-followup-why"><span className="chip-tag new">why</span> {r.followup_why}</div>
                <div className="meta dfo-text dim" data-testid="tidal-followup-note">
                  last mark: {r.mark_verdict ?? "—"} {r.mark_date ?? ""}{r.mark_note ? <> — <q>{r.mark_note}</q></> : " (no note)"}</div>
              </>}
              {group !== "followup" && <div className="meta dfo-text">{r.group === "conflict" ? (r.words_conflict ?? [])[0]
                : r.group === "mouth" ? "no source names a boundary in words" : (r.boundary_words ?? [])[0] ?? ""}</div>}
            </div>
          ))}
        </div>
        {detail ? (
          <TidalCandidateView key={detail.row.id} detail={detail} mode={mode}
            nav={{ pos: idx + 1, total: rows.length, onNext: next ? () => open(next) : undefined,
                   onPrev: prev ? () => open(prev) : undefined }}
            onMarked={(said) => {
              setNotice(said);
              loadRows();
              if (next) open(next);
              else api.tidalCandidate(detail.row.id)
                .then((d) => setDetail((cur) => (cur?.row.id === d.row.id ? d : cur)))   // still the one shown
                .catch(failed("the tidal candidate"));
            }} />
        ) : (
          <div className="detail"><div className="empty-state">{selected ? "loading…" : "Select a proposed tidal boundary from the queue."}</div></div>
        )}
      </div>
    </div>
  );
}

function TidalCandidateView({ detail, mode, nav, onMarked }: {
  detail: TidalDetail; mode: Mode;
  nav: { pos: number; total: number; onNext?: () => void; onPrev?: () => void };
  onMarked: (said: string) => void;
}) {
  const c = detail.candidate;
  const was = detail.mark;
  const [answer, setAnswerP] = useState<CheckAnswer | null>(null);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [reviewer, setName] = useState(getReviewer);
  const [split, setSplit] = useState<NewSplit | null>(null);
  // T359: "the whole water is tidal" — Place y with no cut (the writer makes a `whole` row)
  const [whole, setWhole] = useState(false);
  const [accepted, setAccepted] = useState("");
  const [picking, setPicking] = useState(false);
  const alts = useMemo(() => detail.alternates ?? [], [detail.alternates]);
  // the point the owner switched to (an alternate's id, or "custom"); null until he picks one —
  // the map opens on the proposal's point meanwhile
  const [chosen, setChosen] = useState<string | null>(null);
  // the snapped custom point's distance above the mouth (for the "Recording:" line)
  const [customAbove, setCustomAbove] = useState<number | null>(null);
  const focus = chosen ?? alts.find((a) => a.proposed)?.id ?? null;
  const [edge, setEdge] = useState<GeoJSON.FeatureCollection | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const since = useRef(Date.now());

  useEffect(() => {
    let live = true;
    api.tidalEdge(c.id).then((g) => live && setEdge(g as unknown as GeoJSON.FeatureCollection)).catch(failed("the tidal edge"));
    return () => { live = false; };
  }, [c.id]);

  // T1719: a clicked point still being placed is dropped when he chooses something else meanwhile
  const [places] = useState(latest);
  const [placing, setPlacing] = useState(false);     // and a mark is not recorded without it
  useEffect(() => () => places.drop(), [places]);
  const dropPlace = () => { places.drop(); setPlacing(false); };
  function accept() {
    dropPlace();
    const pa = alts.find((a) => a.proposed);
    if (pa) { choose(pa); return; }
    setWhole(false);
    setSplit(acceptSplit(c));
    setAnswerP("y");
    setAccepted("proposal pre-filled: Place y with the cut as a new split — check it, then Record mark (nothing is saved yet)");
  }
  /** SWITCH TO ONE ALTERNATE (owner 2026-10-28): picking a point = "THIS is the tidal boundary" —
   *  the mark's cut becomes it (its source in the note); the owner then answers y and Records. "n"
   *  stays for rejecting the candidate outright. Nothing is saved until Record mark. */
  function choose(a: TidalAlternate) {
    dropPlace();
    setWhole(false);
    setChosen(a.id);
    setPicking(false);
    setSplit(altSplit(c, a));
    setProblem("");
    setAccepted(`the cut is ${ALT_KIND[a.kind]} (${Math.round(a.above_mouth_m)} m above the mouth)`
      + `${a.proposed ? " — the proposal" : ""}: press y, then Record mark (nothing is saved yet)`);
  }
  /** THE WHOLE WATER IS TIDAL (T359): no cut — Place y, call whole; nothing is saved until Record mark */
  function chooseWhole() {
    dropPlace();
    setWhole(true);
    setSplit(null);
    setChosen(null);
    setPicking(false);
    setProblem("");
    setAnswerP("y");
    setAccepted(`the whole of ${c.water} is tidal — no cut: Record mark (nothing is saved yet)`);
  }
  function pickPoint() {
    setPicking(true);
  }
  const onPick = picking ? (ll: [number, number]) => {
    setPicking(false);
    const still = places.ask();
    setPlacing(true);
    api.tidalSnap(c.id, ll).then((sn) => {
      if (!still()) return;
      setPlacing(false);
      setWhole(false);
      setChosen("custom");
      setCustomAbove(sn.above_mouth_m);
      setSplit({ ...acceptSplit(c), anchor: "coord", split_id: null, coord: sn.coord, name: `${c.water}: tidal boundary`,
                 note: `chosen point: custom — placed by the reviewer (snapped ${Math.round(sn.distance_m)} m to the stream`
                   + `${sn.above_mouth_m != null ? `, ${Math.round(sn.above_mouth_m)} m above the FWA mouth` : ""}) from the proposed ${c.proposed.split_name}` });
      setProblem("");
      setAccepted(`your point is the cut (snapped ${Math.round(sn.distance_m)} m to the stream`
        + `${sn.above_mouth_m != null ? `, ${Math.round(sn.above_mouth_m)} m above the mouth` : ""}): press y, then Record mark (nothing is saved yet)`);
    }).catch((e) => {
      if (!still()) return;
      setPlacing(false);
      setErrors([`that point was not placed on ${c.water}: ${errorText(e)} (a point more than 500 m from the stream is refused: click on it)`]);
    });
  } : null;

  // the map's points: the candidate's (proposed / polygon / mouth / located words), the pending cut, the mark in force's
  const named: EntrySplits = useMemo(() => ({
    ...detail.points,
    features: [
      // the chosen point is drawn amber (the proposal's colour) so the map matches "Recording:"
      ...detail.points.features.map((f) => (chosen && chosen !== "custom"
        ? { ...f, properties: { ...f.properties, to_verify: f.properties.split_id === `alt:${chosen}` } } : f)),
      ...(split?.coord && chosen === "custom" ? [{
        type: "Feature" as const, geometry: { type: "Point" as const, coordinates: split.coord },
        properties: { split_id: "tidal:new", label: `YOUR POINT ${split.name ?? "tidal boundary"}`, water: "",
                      name: `NEW ${split.name ?? ""}`, rules: ["extent"], parts: [], to_verify: true, grade: null,
                      item_id: split.on_item ?? null },
      }] : []),
    ],
  }), [detail.points, split, chosen]);
  const savedFc: GeoJSON.FeatureCollection | null = useMemo(() => {
    const pts = (was?.new_splits ?? []).filter((n) => n.coord);
    return pts.length ? { type: "FeatureCollection", features: pts.map((n) => ({
      type: "Feature", properties: { label: `your mark: ${n.name ?? n.ref}` },
      geometry: { type: "Point", coordinates: n.coord as [number, number] } })) } : null;
  }, [was]);

  async function submit(defer = false) {
    setErrors([]);
    if (placing) { setErrors(["Not saved: your point is still being placed. Wait until it shows, then save again."]); return; }
    if (!reviewer.trim()) { setErrors(["Type your name first: every mark names its reviewer."]); return; }
    setReviewer(reviewer.trim());
    setBusy(true);
    try {
      const secs = Math.round((Date.now() - since.current) / 100) / 10;
      if (whole && !defer) {
        if (answer !== "y") { setErrors(["The whole water is tidal is a Place y answer: press y, or pick a point instead."]); return; }
        await api.postMark(wholeMark(c.id, note, reviewer.trim(), secs));
        onMarked(`saved ✓ ${c.water} — the whole water is tidal (the tidal writer makes it a whole row)`);
        return;
      }
      await api.postMark({
        scope: "tidal", target: c.id, answers: answer ? { P: answer } : {}, problem: problem || null, note,
        reviewer: reviewer.trim(), seconds: secs,
        ...(split ? { new_splits: [split] } : {}),
        ...(defer ? { verdict: "deferred" as const } : {}),
      });
      onMarked(`saved ✓ ${c.water}` + (split && answer === "y" ? " — accepted: the tidal cut is proposed in the mark (T185 builds it)" : ""));
    } catch (e) {
      const fe = (e as EntryRefused).fieldErrors;
      setErrors([`NOT SAVED — ${fe ? "refused by the server" : "the save failed"}:`,
        ...(fe ? fe.map((x) => (x.path ? `${x.path}: ` : "") + x.msg) : [String(e)])]);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (isTyping(ev.target) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "Enter") { if (enterSaves(ev)) { void submit(); ev.preventDefault(); } return; }
      if (ev.key === "a") { accept(); ev.preventDefault(); return; }
      const a = ev.key === "y" ? "y" : ev.key === "n" ? "n" : ev.key === "?" ? "?" : null;
      if (a) { setAnswerP(a as CheckAnswer); ev.preventDefault(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });  // eslint-disable-line react-hooks/exhaustive-deps

  const problems = [...new Set([...PROBLEMS, ...(mode.problems.P ?? [])])];
  return (
    <div className="detail review-mode" data-testid="tidal-detail">
      <div className="detail-cols">
        <div className="detail-content">
          <div className="verify-bar">
            <div className="verify-row">
              <strong>{c.water}</strong>
              <span className="dim">blk {c.blk} · wsc {c.wsc}{c.zones.length ? ` · MU ${c.zones.slice(0, 3).join(", ")}` : ""}</span>
              <span className={`badge suggest-${c.confidence}`} data-testid="tidal-confidence">{c.confidence}</span>
              {was && <span className={`badge verify-${was.status}`} title={was.reasons.join(", ")}>
                {was.status === "verified" ? "accepted" : was.status}{was.reasons.length ? ` (${was.reasons.join(", ")})` : ""} · {was.reviewer} {was.date}</span>}
              <span className="spacer" style={{ flex: 1 }} />
              <span className="verify-nav">
                <button className="btn small" disabled={!nav.onPrev} onClick={nav.onPrev}>‹ k</button>
                <span className="dim">{nav.pos || "–"}/{nav.total}</span>
                <button className="btn small" disabled={!nav.onNext} onClick={nav.onNext}>j ›</button>
              </span>
            </div>
          </div>
          {errors.length > 0 && (
            <div className="errors" role="alert" data-testid="tidal-errors" style={{ position: "static", margin: "6px 0" }}>
              {errors.map((e, i) => <div key={i}>{e}</div>)}
            </div>
          )}

          {detail.row.followup_why && (
            <div className="section" data-testid="tidal-followup">
              <div className="ext-row"><span className="k">follow-up</span><span className="warn-text">{detail.row.followup_why}</span></div>
              <div className="ext-row dim" style={{ fontSize: 12 }}>last mark: {detail.row.mark_verdict ?? "—"} {detail.row.mark_date ?? ""}
                {detail.row.mark_note ? <> — <q>{detail.row.mark_note}</q></> : " (no note)"}</div>
            </div>
          )}

          <div className="section dfo-suggestion" data-testid="tidal-proposal">
            <div className="ext-row">
              <span className="k" style={{ color: "#d97706" }}>proposed</span>
              <span data-testid="tidal-proposal-words"><strong>{c.proposed.split_name}</strong>
                {" "}— {c.words_point || c.proposed.above_mouth_m > 75 ? `${Math.round(c.proposed.above_mouth_m)} m above the FWA mouth` : "at the FWA mouth"}
                {" "}(measure {c.proposed.measure.toFixed(0)} m; {c.proposed.coord[1].toFixed(5)}, {c.proposed.coord[0].toFixed(5)})</span>
              <button type="button" className="btn small primary" data-testid="tidal-accept" onClick={accept}
                title="pre-fills the mark below (a) — nothing is saved until you press Record mark">accept proposal</button>
            </div>
            <div className="ext-row dim" style={{ fontSize: 12 }}>from {c.proposed.basis} · {c.why}</div>
            {c.proposed.aliases.length > 0 && <div className="ext-row dim" style={{ fontSize: 12 }}>aliases: {c.proposed.aliases.join(" · ")}</div>}
            {c.proposed_before_words && Math.abs(c.proposed_before_words.measure - c.proposed.measure) >= 1 && (
              <div className="ext-row dim" style={{ fontSize: 12 }} data-testid="tidal-moved">moved by the words from
                {" "}{Math.round(c.proposed_before_words.above_mouth_m)} m ({c.proposed_before_words.basis}) — owner 2026-10-27: the words win</div>)}
            {accepted && <div className="ext-row notice" role="status" data-testid="tidal-accepted">{accepted}</div>}
          </div>

          {alts.length > 0 && (
            <div className="section" data-testid="tidal-alternates">
              <div className="scope-head"><h3>Switch the point</h3>
                <span className="dim">click one (here or on the map) to pre-fill the mark with it · or place your own</span></div>
              {alts.map((a) => (
                <label key={a.id} className={`ext-row alt-row${chosen === a.id ? " on" : ""}`} data-testid={`tidal-alt-${a.id}`}
                  style={{ cursor: a.coord ? "pointer" : "default", alignItems: "baseline" }}>
                  <input type="radio" name={`alt-${c.id}`} checked={chosen === a.id} disabled={!a.coord}
                    onChange={() => choose(a)} />
                  <span className="k" style={{ minWidth: 120 }}>{ALT_KIND[a.kind]}{a.uppermost ? " ↑" : ""}</span>
                  <span style={{ flex: 1 }}>
                    <strong>{Math.round(a.above_mouth_m)} m</strong> above the mouth
                    {a.proposed && <span className="chip-tag suggested" style={{ marginLeft: 6 }}>proposed</span>}
                    {a.supported && <span className="chip-tag new" style={{ marginLeft: 6 }} data-testid="tidal-supported">the words say so</span>}
                    {a.kind === "dem" && a.status && <span className="chip-tag" style={{ marginLeft: 6 }}>{a.status}</span>}
                    <span className="dim" style={{ fontSize: 12 }}> · {a.label}{a.located_by ? ` · ${a.located_by}` : ""}</span>
                  </span>
                </label>
              ))}
              <div className="ext-row">
                <label className="ext-row" style={{ gap: 6 }}>
                  <input type="radio" name={`alt-${c.id}`} checked={chosen === "custom"} disabled={!c.items.length}
                    onChange={() => pickPoint()} data-testid="tidal-alt-custom" />
                  <span className="k" style={{ minWidth: 120 }}>your point</span>
                  <span className="dim">{picking ? "click the stream on the map… (snapped to it)" : chosen === "custom" && split?.coord
                    ? `${split.coord[1].toFixed(5)}, ${split.coord[0].toFixed(5)} (snapped to the stream)` : "click to place a point on the stream"}</span>
                </label>
              </div>
            </div>
          )}

          <div className="section entry-scope" data-testid="tidal-polygon">
            <div className="scope-head"><h3>The polygon</h3>
              <span className="dim">{CROSSING_WORDS[c.polygon.crossing] ?? c.polygon.crossing}</span></div>
            <div className="ext-row">
              {c.polygon.measure != null
                ? <span>leaves the stream at measure {c.polygon.measure.toFixed(0)} m · {c.polygon.n_cuts} crossing{c.polygon.n_cuts === 1 ? "" : "s"}
                    {c.polygon.inside_pieces > 1 ? ` · ${c.polygon.inside_pieces} inside pieces, ${c.polygon.outside_below_m.toFixed(0)} m outside below the top` : ""}</span>
                : <span className="warn-text">does not reach this stream (its mouth is {c.polygon.mouth_gap_m.toFixed(0)} m away)</span>}
            </div>
            {c.polygon.multi_crossing && (
              <div className="ext-row" data-testid="tidal-multi">
                <span className="k">multi-crossing</span>
                <span style={{ fontSize: 12 }}>crossings at {(c.polygon.cuts ?? []).map((m) => m.toFixed(0)).join(", ")}{c.polygon.n_cuts > (c.polygon.cuts ?? []).length ? " …" : ""} m
                  {" "}· boundary = the top of the run joined to the mouth ({c.polygon.measure?.toFixed(0)} m)
                  {(c.polygon.gaps_filled ?? []).length ? ` · gaps filled ${(c.polygon.gaps_filled ?? []).map(([a, b]) => `${a.toFixed(0)}–${b.toFixed(0)}`).join(", ")} m` : ""}
                  {(c.polygon.ignored_pieces ?? []).length ? ` · separate patch ignored ${(c.polygon.ignored_pieces ?? []).map(([a, b]) => `${a.toFixed(0)}–${b.toFixed(0)}`).join(", ")} m` : ""}</span>
              </div>
            )}
            {c.joins_big_river_tidal_reach_at_m != null && (
              <div className="ext-row dim" style={{ fontSize: 12 }}>joins its big river's tidal reach {(c.joins_big_river_tidal_reach_at_m / 1000).toFixed(1)} km above that river's mouth</div>
            )}
            <div className="ext-row dim" style={{ fontSize: 12 }}>enters {c.enters === "ocean" ? "the sea" : "tidal water (a tidal river or estuary)"} · agreement: {c.agreement}{c.words_disagree ? " · the words disagree with each other" : ""}</div>
          </div>

          {c.triage && (
            <div className="section" data-testid="tidal-triage">
              <div className="ext-row">
                <span className="k">triage</span>
                <strong>{TRIAGE_WORDS[c.triage.class] ?? c.triage.class}</strong>
                <span className="dim" style={{ fontSize: 12 }}>{c.triage.why}
                  {c.triage.edit_sites.length ? ` · edit sites ${c.triage.edit_sites.join(", ")}` : ""}</span>
              </div>
            </div>
          )}

          <div className="source-pin" data-testid="tidal-sources">
            <div className="evidence-head"><h3 style={{ margin: 0 }}>What the words say</h3></div>
            {c.sources.length === 0 && <div className="dim">No text names this stream's tidal boundary — the polygon alone (unnamed-stream default: the mouth).</div>}
            {c.sources.map((s, i) => {
              const pp = s.kind === "synopsis_row" || s.kind === "synopsis_box" ? printedPageOf(s.source) : null;
              return (
                <div key={i} className="ev-row" data-testid={`tidal-source-${i}`}>
                  <span className="k">{SOURCE_WORDS[s.kind] ?? s.kind}</span>
                  <div className="verbatim">{s.words}</div>
                  <div className="ev-meta dim">
                    {s.measure != null ? `at ${s.measure.toFixed(0)} m${s.located_by ? ` (${s.located_by})` : ""}` : "not located"}
                    {s.agrees === true ? " · agrees" : s.agrees === false ? ` · DISAGREES (${s.polygon_minus_source_m?.toFixed(0)} m)` : ""}
                    {" · "}{s.source}
                    {pp != null && <>{" · "}<SynopsisLink printed={pp} water={s.kind === "synopsis_row" ? c.water : undefined}
                      testid={`tidal-source-${i}-pdf`} /></>}
                  </div>
                </div>
              );
            })}
            {(c.triage?.web ?? []).map((w, i) => (
              <div key={`web${i}`} className="ev-row" data-testid={`tidal-web-${i}`}>
                <span className="k">web · {w.confidence}</span>
                <div className="verbatim">{w.marker}{w.quote ? <> — <q>{w.quote}</q></> : null}
                  {w.line && <span className="dim"> (line {w.endpoints?.join(" – ") ?? ""}: {w.line.map(([x, y]) => `${y.toFixed(5)}, ${x.toFixed(5)}`).join(" → ")})</span>}</div>
                <div className="ev-meta dim">
                  {w.located ? `at ${w.located.measure.toFixed(0)} m (${w.located.located_by})` : "not located"}
                  {w.agrees === true ? " · agrees" : w.agrees === false ? " · DISAGREES" : ""}
                  {" · "}<a href={w.url} target="_blank" rel="noreferrer">{w.site}</a></div>
              </div>
            ))}
          </div>

          <div className="checklist" data-testid="tidal-checklist">
            <div className="checklist-head"><strong>Review</strong> <span className="dim">a accept · y n ? answer · Enter records · j k move</span></div>
            <div className="check-row">
              <strong>P</strong>
              <span className="check-q">The tidal boundary is here — the cut goes at the proposed (or your) point?</span>
              <span className="check-a">
                {(["y", "n", "?"] as CheckAnswer[]).map((a) => (
                  <button key={a} type="button" className={`ans ans-${a === "?" ? "q" : a}${answer === a ? " on" : ""}`}
                    aria-pressed={answer === a} data-testid={`tidal-P-${a}`} onClick={(ev) => answered(ev, () => setAnswerP(a))}>{a}</button>
                ))}
              </span>
            </div>
            <div className="fix-row">
              {whole ? <>
                <span className="chip-tag new">whole</span>
                <span>the whole of {c.water} is tidal — no cut</span>
                <button type="button" className="btn small" onClick={() => setWhole(false)}>remove</button>
              </> : split ? <>
                <span className="chip-tag new">{split.ref}</span>
                <span>{split.name} at {split.coord?.[1].toFixed(5)}, {split.coord?.[0].toFixed(5)}</span>
                <button type="button" className="btn small" onClick={() => { dropPlace(); setSplit(null); setChosen(null); }}>remove</button>
              </> : <span className="dim">no cut in the mark yet — accept the proposal, or click your own point</span>}
              <button type="button" className={`btn small${picking ? " primary" : ""}`} data-testid="tidal-pick"
                disabled={!c.items.length} onClick={() => (picking ? setPicking(false) : pickPoint())}>
                {picking ? "click the stream on the map… (cancel)" : "the boundary is elsewhere: click it"}</button>
              <button type="button" className={`btn small${whole ? " primary" : ""}`} data-testid="tidal-whole"
                disabled={c.items.length !== 1} title={c.items.length !== 1 ? "a whole-water answer needs the candidate's one registry item" : "no cut: the whole water is tidal (a delta channel)"}
                onClick={chooseWhole}>the whole water is tidal</button>
            </div>
            {answer === "n" && (
              <div className="check-wrong">
                <select aria-label="problem" value={problem} onChange={(e) => setProblem(e.target.value)}>
                  <option value="">— the problem —</option>
                  {problems.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            )}
            <textarea className="check-note" placeholder="note (where the boundary is, what says so)" value={note}
              onChange={(e) => setNote(e.target.value)} />
            <div className="ext-row" data-testid="tidal-recording" style={{ fontSize: 13 }}>
              <span className="k">recording</span>
              <span>{(() => {
                if (whole) return <><strong>the whole of {c.water} is tidal</strong> — no cut{" · "}
                  <span className={answer === "y" ? "" : "warn-text"}>Place {answer ?? "—"}</span></>;
                if (!split?.coord) return <span className="dim">no point yet — pick one above (or accept the proposal), then y</span>;
                const a = chosen && chosen !== "custom" ? alts.find((x) => x.id === chosen) : undefined;
                const above = a ? a.above_mouth_m : chosen === "custom" ? customAbove : c.proposed.above_mouth_m;
                const what = chosen === "custom" ? "your point" : a ? ALT_KIND[a.kind] : "the proposal";
                return <>
                  <strong>{split.name}</strong> — {what}{a?.supported ? " (the words say so)" : ""}
                  {" · "}{split.coord[1].toFixed(5)}, {split.coord[0].toFixed(5)}
                  {above != null ? ` · ${Math.round(above)} m above the mouth` : ""}
                  {" · "}<span className={answer === "y" ? "" : "warn-text"}>Place {answer ?? "—"}</span>
                </>;
              })()}</span>
            </div>
            <div className="verdict-bar" style={{ position: "static", margin: 0 }}>
              <input placeholder="your name" value={reviewer} onChange={(e) => setName(e.target.value)} aria-label="reviewer" />
              <button className="btn primary" disabled={busy} data-testid="tidal-record" onClick={() => void submit()}>
                {busy ? "recording…" : "Record mark"}</button>
              <button className="btn small" disabled={busy} onClick={() => void submit(true)}>defer</button>
              <span className="dim">a proposal only — never written to splits.json (T185)</span>
            </div>
          </div>
        </div>
        <div className="detail-map">
          <div className="dim" style={{ fontSize: 12, marginBottom: 4 }}>
            amber: the PROPOSED cut · ringed: the point you switched to (click any point to switch) ·{" "}
            <span style={{ color: "#7c3aed" }}>violet dashed: the tidal polygon's edge</span> ·{" "}
            <span style={{ color: "#0d9488" }}>teal: your mark's cut</span> · labels: polygon edge, FWA mouth, located words
          </div>
          <MapPanel itemId={c.items[0] ?? null} alsoItemIds={c.items.slice(1)} namedSplits={named}
            suggested={edge} saved={savedFc} onPick={onPick}
            selectedSplitId={focus === "custom" ? "tidal:new" : focus ? `alt:${focus}` : null}
            onSelectSplit={(sid) => {
              const a = sid?.startsWith("alt:") ? alts.find((x) => `alt:${x.id}` === sid) : undefined;
              if (a && a.coord) choose(a);
            }}
            selectZoom={15} fitNamed={alts.length === 0} />
        </div>
      </div>
    </div>
  );
}
