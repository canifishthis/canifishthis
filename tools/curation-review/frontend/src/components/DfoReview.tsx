import { CloseX } from "./NoticeStack";
import { DfoPlaces } from "./DfoPlaces";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, type EntryRefused } from "../api";
import type {
  AnchorCheck, AnchorKind, CheckAnswer, DfoDetail, DfoExtent, DfoHunt, DfoPiece, DfoSuggestion, EntrySplits,
  ExtentFix, ExtentPreview, Mode, NamedRef, NewSplit, ProposedSplit, SplitAnchors, SplitConfidence, SplitPick,
  SplitPreview, Tributary,
} from "../types";
import { getReviewer, isTyping, setReviewer } from "../review";
import { answered, enterSaves } from "../keys";
import { MapPanel, type EditPoint } from "./MapPanel";
import { ExtentFixEditor, loadOps } from "./ExtentFixEditor";
import { effectHead, extentParts, fixParts, partsText, piecesParts, type Part } from "../extentWords";
import { errorText, failed } from "../failures";
import { landChanges, latest } from "../latest";
import { current as writeThrough, keyOf as wtKey, subscribe as onWriteThrough } from "../curatedSave";
import {
  CONFIRMED_AS_IS, addPiece, betweenCuts, cannotEditOf, dropPiece, effectOf, heldBy, incompletePieces, inlineAction, markBody, newCutsOf, offerProposal, oneProposal, previewOf,
  proposesCuts, useExistingCut, saveWords, statusLine, withPiece, type DfoCall, type DfoEffect, earlierDiff, sameTribCall, tribWords, tribWarnings,
  sideStreamsWhy,
} from "../dfoExtent";
import { CannotEditNote } from "./CannotEditNote";

/** two clicks this close (m) are one cut — the server folds them the same way (`marks.SAME_CUT_M`) */
const SAME_CUT_M = 10;
const groundM = (a: [number, number], b: [number, number]) =>
  Math.hypot((a[0] - b[0]) * 111320 * Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180), (a[1] - b[1]) * 111320);
/** the proposal that is the same cut as this resolved anchor, if any (same blk within 10 m, or the
 *  same point within 10 m) */
function sameCut(list: ProposedSplit[], got: AnchorCheck): ProposedSplit | undefined {
  return list.find((p) =>
    (p.blk && got.blk && p.blk === got.blk && p.measure != null && got.measure != null
      && Math.abs(p.measure - got.measure) <= SAME_CUT_M)
    || (p.coord && got.coord && groundM(p.coord, got.coord) <= SAME_CUT_M));
}
/** a proposal carried into this mark as a `NewSplit` — EVERY field it has (T355: a hand-picked list
 *  dropped an area_boundary's area and the save was refused, Little Qualicum) */
const asNewSplit = (p: ProposedSplit, quote: string): NewSplit => {
  const { id, marks: _marks, n_marks: _n, ...rest } = p;
  return { ...rest, ref: id, quote: p.quote || quote };
};
/** owner 2026-10-27: a new split's confidence when none is set — a point placed by hand on the map
 *  is medium, a registry anchor (a tributary's mouth, a lake's edge) high (`marks.default_confidence`) */
export const defaultConfidence = (a: AnchorKind): SplitConfidence =>
  (["bridge", "dam", "sign", "coord"] as AnchorKind[]).includes(a) ? "medium" : "high";
const CONFIDENCES: SplitConfidence[] = ["high", "medium", "low"];
function ConfChip({ c }: { c: SplitConfidence }) {
  return <span className={`chip-tag conf-${c}`} title="how sure the proposer is of where this cut stands"
    data-testid="split-confidence">{c} confidence</span>;
}

/** ACCEPT A SUGGESTION: the extent-fix editor's value it pre-fills, and the NEW splits its points
 *  name (renamed off any ref already taken in this mark or by a proposal on the river). Pure: it
 *  writes nothing — the owner's "Save extent" records the mark, the only write. A point naming a
 *  split another mark proposed stays as it is (the save carries that proposal in). */
export function suggestionFix(s: DfoSuggestion | null | undefined, taken: string[] = []):
    { fix: ExtentFix; fixes: ExtentFix[]; newSplits: NewSplit[] } | null {
  const sg = s?.suggestion;
  if (!sg) return null;
  const used = new Set(taken);
  const rename: Record<string, string> = {};
  const newSplits = (sg.new_splits ?? []).map((n) => {
    let ref = n.ref, k = 1;
    while (used.has(ref)) { k += 1; ref = `${n.ref}-${k}`; }
    used.add(ref);
    rename[n.ref] = ref;
    return { ...n, ref };
  });
  // T524: a proposal of SEVERAL PIECES (`pieces`, the place's union) pre-fills one editor per piece
  const asFix = (x: DfoPiece): ExtentFix => ({
    scope: "entry", op: x.op,
    points: x.points.map((p) => (p.kind === "new" && p.split_id && rename[p.split_id]
      ? { ...p, split_id: rename[p.split_id] } : { ...p })),
    items: [...x.items], tributaries: x.tributaries ?? null,
    ...(x.area ? { area: x.area } : {}),
    // (owner 2026-11-15) the place's one tributary call rides every piece
    ...(sg.tributaries_only != null ? { tributaries_only: sg.tributaries_only } : {}),
    ...(sg.tributary_excludes != null ? { tributary_excludes: [...sg.tributary_excludes] } : {}),
  });
  const fixes = (sg.pieces?.length ? sg.pieces : [sg]).map(asFix);
  return { fix: fixes[0], fixes, newSplits };
}

/** THE SPLIT HUNT's evidence for a suggestion (owner 2026-10-27): every hand-researched cut with
 *  its confidence, what it is, where (lat/lon, the snap to the FWA line), the sources and how the
 *  notice was read. Display only — "accept suggestion" carries each cut (its note holds this
 *  evidence) into the editor; the owner's Save extent is the write. */
function HuntProposals({ hunt }: { hunt: DfoHunt }) {
  const link = (u: string) => /^https?:\/\//.test(u)
    ? <a key={u} href={u} target="_blank" rel="noreferrer">{u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a>
    : <code key={u}>{u}</code>;
  return (
    <div className="ext-row" data-testid="dfo-hunt" style={{ display: "block", fontSize: 12 }}>
      <div><span className="k" style={{ color: "#7c3aed" }}>split hunt</span> {hunt.notes}</div>
      {(hunt.proposals ?? []).map((p) => (
        <div key={p.ref} data-testid="dfo-hunt-proposal" style={{ margin: "4px 0 4px 10px" }}>
          <span className={`badge suggest-${p.confidence}`}>{p.confidence}</span>{" "}
          <b>{p.name}</b> <span className="dim">({p.anchor}{p.offset_m ? `, ${p.offset_m > 0 ? "+" : ""}${p.offset_m} m` : ""})</span>
          {" — "}{p.description}
          <div className="dim">
            {p.lat.toFixed(5)}, {p.lon.toFixed(5)}
            {p.snap_m != null ? ` · ${Math.round(p.snap_m)} m to the FWA line` : " · not snapped"}
            {p.warning && <span style={{ color: "#b45309" }}> · {p.warning}</span>}
          </div>
          {p.sources.length > 0 && (
            <div>sources: {p.sources.map((u, i) => <span key={u}>{i ? " · " : ""}{link(u)}</span>)}</div>
          )}
          {p.notes && <div className="dim">notes: {p.notes}</div>}
        </div>
      ))}
      {(hunt.sources ?? []).length > 0 && (
        <div className="dim">notice: {(hunt.sources ?? []).map((u) => link(u))}</div>
      )}
    </div>
  );
}

/** COVERAGE (owner 2026-10-27): why this location had no extent, and the other wordings of the same
 *  place on this water — a cluster member inherits a curated member's extent or adopts the best. */
function SuggestionCoverage({ sugg }: { sugg: DfoSuggestion }) {
  const c = sugg.cluster;
  if (!sugg.why && !c) return null;
  const others = c ? c.members.filter((m) => m !== sugg.location_id) : [];
  return (
    <div className="ext-row dim" data-testid="dfo-coverage" style={{ display: "block", fontSize: 12 }}>
      {sugg.why && <div><span className="k">unplaced because</span> {sugg.why.replace(/_/g, " ")}</div>}
      {c && (
        <div data-testid="dfo-cluster">
          <span className="k">rewordings</span> {c.role}{c.role === "inherits" ? " the curated extent of" : ""}{" "}
          {others.map((m, i) => (
            <span key={m}>{i ? " · " : ""}<a href={`#${DFO_HASH}${encodeURIComponent(m)}`}>{m.split(":").slice(2).join(":")}</a>
              {c.placed.includes(m) ? " (placed)" : ""}{m === c.canonical ? " (canonical)" : ""}</span>
          ))}
        </div>
      )}
      {sugg.before?.suggestion?.words && <div>matcher's own reading: {sugg.before.suggestion.words} ({sugg.before.confidence})</div>}
    </div>
  );
}

/** T524: EVERY PIECE of the saved extent — a place may be several pieces on different waters (the Chilliwack below
 *  the Slesse line + the Sumas below Barrow Town Pump Station); it binds their union. One piece is the old mark. */
export function savedFixesOf(mark: DfoDetail["mark"] | null | undefined): ExtentFix[] {
  const fixes = mark?.extent_fix ?? [];
  const own = fixes.filter((f) => f.scope === "entry");
  return own.length ? own : fixes.slice(0, 1);
}
/** words with each cut by its label; a cut with no label is an ERROR on screen (red), never a bare id */
function Words({ parts, testid }: { parts: Part[]; testid?: string }) {
  return <span data-testid={testid}>{parts.map((p, i) => (typeof p === "string" ? <span key={i}>{p}</span>
    : <span key={i} className="field-error" data-testid="dfo-cut-unlabelled">cut {p.cut} has no label</span>))}</span>;
}
const QUESTIONS: Record<"T" | "R", string> = {
  T: "DFO's words are this place",
  R: "The rows are its rules",
};

export const DFO_HASH = "dfo/";

/* T532: the DFO tab is the checklist (`CheckReview`); this file keeps the T525 place screen (`DfoLocation`), opened
   from the checklist's "Something's wrong → change the extent", and its editors. */

let nextRef = 1;
const newRef = (taken: string[]) => {
  let r = `n${nextRef++}`;
  while (taken.includes(r)) r = `n${nextRef++}`;
  return r;
};

/** the owner's four calls (T525), in the order they are offered */
const CALLS: { v: DfoCall; words: string; hint: string }[] = [
  { v: "keep", words: "✓ Right, keep it", hint: "the extent is correct" },
  { v: "change", words: "✎ Change it", hint: "starts from the extent now" },
  { v: "unsure", words: "? Not sure", hint: "keeps it, flags the place" },
  { v: "wrong", words: "✗ Wrong, fix later", hint: "keeps it, flags the place" },
];

/* ONE PLACE, ONE FLOW (T525, owner 2026-11-09: "the info is really hard to follow and extents already defined get lost
   when confirming vs redo"): what DFO says → the extent the app uses NOW (words, magenta on the map, always drawn) →
   the owner's call. Keep / Not sure / Wrong never carry an extent fix; Change opens on the extent now and says what the
   save does to it (keep / replace / add a piece) before it is made; the draft is teal on the map. Every mark names the
   extent it was made on, so a save on an extent that moved since is refused (`dfo.mark_for`). */
/** what the checklist hands the editor to start from (T532): the place's one proposal, or another place's extent as
 *  pieces ("same place as…") — put in the DRAFT only; the owner's save here is the write, every guard its own */
export type InitialDraft = "proposal" | { fixes: ExtentFix[]; what: string };

/** THE ONE PROPOSAL of a place (T525 r3), for any screen that shows it: Claude's fix proposal, else the suggestion */
export function proposalOf(detail: DfoDetail) {
  const sugg = detail.suggestion ?? null;
  return oneProposal(detail.fix_proposal?.suggestion
    ? ({ location_id: detail.row.id, suggestion: detail.fix_proposal.suggestion } as unknown as DfoSuggestion) : null,
    sugg?.suggestion ? sugg : null);
}

/** the proposal's points as labelled map points (`PROPOSAL 1: …`); `label` names a cut that has no label of its own */
/** T532 r4: WHERE EVERY NEW CUT STANDS, by the server's own resolver (`api.dfoAnchor`), whatever its anchor (a point,
 *  a confluence, an offset from a cut, a lake, an area boundary, the border). Only when the server gives no position
 *  is a cut offset from an existing one put at that base cut, marked `approximate`. A failed read is reported. */
export async function newCutChecks(id: string, cuts: NewSplit[], splitAt: (sid: string) => [number, number] | null):
    Promise<Record<string, AnchorCheck>> {
  const out: Record<string, AnchorCheck> = {};
  for (const n of cuts) {
    let got: AnchorCheck | null = null;
    try { got = await api.dfoAnchor(id, n); } catch (e) { failed(`the position of the new cut ${n.ref}`)(e); }
    const base = n.split_id ? splitAt(n.split_id) : null;
    if (got?.ok && got.coord) out[n.ref] = got;
    else if (!n.coord && base) out[n.ref] = { ok: false, why: got?.why ?? "the server gave no position", coord: base, approximate: true };
    else if (got) out[n.ref] = got;
  }
  return out;
}

export function proposalPoints(detail: DfoDetail, s: DfoSuggestion | null, label: (sid: string) => string | null,
                               newOnly = false, checks: Record<string, AnchorCheck> = {}): GeoJSON.Feature[] {
  const sg = s?.suggestion;
  if (!sg) return [];
  return sg.points.flatMap((p, i) => {
    // r3 (`newOnly`): a point that IS an existing cut adds no marker — that cut's own marker is ringed instead
    if (newOnly && p.kind === "split") return [];
    const meta = s?.points?.[i];
    const prop = p.kind === "new" ? detail.proposed.find((x) => x.id === p.split_id) : undefined;
    const fresh = p.kind === "new" ? (sg.new_splits ?? []).find((n) => n.ref === p.split_id) : undefined;
    const cut = p.kind === "split" && p.split_id ? detail.splits.features.find((x) => x.properties.split_id === p.split_id) : undefined;
    const ck = p.kind === "new" ? checks[p.split_id ?? ""] : undefined;
    const at = ck?.coord ?? meta?.coord ?? prop?.coord ?? fresh?.coord ?? cut?.geometry.coordinates ?? null;
    return at ? [{ type: "Feature", properties: { label: `PROPOSAL ${i + 1}: ${newOnly && p.kind === "new" ? `new cut, not built${ck?.approximate ? " (position approximate)" : ""} — ` : ""}${meta?.label ?? label(p.split_id ?? "") ?? fresh?.name ?? ""}` },
                   geometry: { type: "Point", coordinates: at } } as GeoJSON.Feature] : [];
  });
}
/** can the proposal's reach be drawn now: every point a cut that exists, the op's points all there */
export function proposalDraws(s: DfoSuggestion | null): boolean {
  const sg = s?.suggestion;
  if (!sg) return false;
  const want = { whole: 0, upstream_of: 1, downstream_of: 1, between: 2 }[sg.op as string];
  return (sg.op === "whole" || sg.points.every((p) => p.kind === "split")) && want === sg.points.length;
}

/** T532 round 2 (owner 2026-11-09: "it just opened up a completely different page … hard to follow"): the editor
 *  EMBEDDED in the checklist's side panel. It draws no map of its own: its layers go up (`onMap`) to the checklist's
 *  map, which stays put; `onFull` opens the full page in case something is missing inline. */
export interface EditLayers {
  draft: GeoJSON.FeatureCollection | null; cutPreview: GeoJSON.FeatureCollection | null; named: EntrySplits;
  editPoints: EditPoint[]; onPick: ((ll: [number, number]) => void) | null;
  onMovePoint: (id: string, ll: [number, number]) => void;
  /** the draft differs from the extent now: leaving the place asks first */
  dirty: boolean;
  /** r3: the existing cuts the draft uses (ringed on the map), and — when the draft cannot be resolved because a cut
   *  is not built — the two points an approximate stretch is walked between */
  ring: string[]; approx: [[number, number], [number, number]][] | null;
  onApprox: (got: { km: number; why?: string } | { why: string } | null) => void;
}
export interface Embedded { onMap: (layers: EditLayers | null) => void; onFull: () => void }

function Fold({ on, summary, open, children, testid }: { on: boolean; summary: string; open?: boolean; children: React.ReactNode; testid?: string }) {
  return on ? <details className="dfo-more ck-more" data-testid={testid} open={open}><summary>{summary}</summary>{children}</details>
    : <>{children}</>;
}

export function DfoLocation({ detail, mode, nav, saving, onMarked, initialCall = null, onBack, initialDraft = null, embedded = null }: {
  detail: DfoDetail; mode: Mode;
  nav: { pos: number; total: number; onNext?: () => void; onPrev?: () => void };
  /** `said`: what the save also did (the other wordings of the place it gave the extent to), for the save line */
  saving: boolean; onMarked: (said?: string) => void;
  /** T532: the checklist's "change the extent" opens here with Change picked; `onBack` returns to the checklist */
  initialCall?: DfoCall | null; onBack?: () => void;
  /** T532: the draft the checklist opens the editor on ("Use this proposal", "Same place as…"); nothing is saved */
  initialDraft?: InitialDraft | null;
  embedded?: Embedded | null;
}) {
  const id = detail.row.id;
  const was = detail.mark;
  const now = detail.extent_now;
  const [answers, setAnswers] = useState<Partial<Record<"T" | "R", CheckAnswer>>>({});
  const [call, setCall] = useState<DfoCall | null>(initialCall);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [reviewer, setName] = useState(getReviewer);
  const [splits, setSplits] = useState<NewSplit[]>([]);
  const [checks, setChecks] = useState<Record<string, AnchorCheck>>({});
  // THE DRAFT: the extent now, as pieces (T524: the place binds their union) — a change starts from it, never from an
  // empty editor or an old mark
  const [fixes, setFixes] = useState<ExtentFix[]>(now.pieces);
  const effect: DfoEffect = call === "change" ? effectOf(now.pieces, fixes) : "keep";
  const [reach, setReach] = useState<(ExtentPreview & { walks_tributaries?: boolean }) | null>(null);
  // "Show tributaries": off by default (the walk is the slow, huge part of a reach); remembered per viewer
  const [showTribs, setShowTribs] = useState<boolean>(() => {
    try { return window.localStorage.getItem("dfo-show-tributaries") === "1"; } catch { return false; }
  });
  const [loadingTribs, setLoadingTribs] = useState(false);
  const toggleTribs = (on: boolean) => {
    setShowTribs(on);
    setLoadingTribs(on);
    try { window.localStorage.setItem("dfo-show-tributaries", on ? "1" : "0"); } catch { /* per-viewer only */ }
  };
  // the draft's preview, teal on the map (the extent now stays magenta under it)
  const [fixPreview, setFixPreview] = useState<GeoJSON.FeatureCollection | null>(null);
  // T355: a new split's live preview (the build's resolver), orange on the map
  const [cutPv, setCutPv] = useState<GeoJSON.FeatureCollection | null>(null);
  const [pick, setPick] = useState<{ cb: ((ll: [number, number]) => void) | null }>({ cb: null });
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState("");
  const [showNote, setShowNote] = useState(false);
  const since = useRef(Date.now());
  // the write-through's word on this place's last save, this session (saving / refused + why)
  const [outcome, setOutcome] = useState(() => writeThrough().outcomes[wtKey("dfo", id)] ?? null);
  useEffect(() => onWriteThrough((s) => setOutcome(s.outcomes[wtKey("dfo", id)] ?? null)), [id]);

  // what the extent binds now — magenta, always
  useEffect(() => {
    let live = true;
    api.dfoReach(id, showTribs).then((r) => {
      if (!live) return;
      setReach(r);
      // T755 follow-up: the size walk comes after — never holding the place up — and shows when it arrives
      if (r.size_pending) api.dfoSize(id).then((z) => live && setReach((cur) => cur ? { ...cur, size: z.size, size_pending: false } : cur))
        .catch(failed("the saved extent's size"));
    }).catch(failed("the DFO reach"))
      .finally(() => live && setLoadingTribs(false));
    return () => { live = false; };
  }, [id, showTribs]);

  const savedNew = (was?.new_splits ?? []) as NewSplit[];
  const items: NamedRef[] = detail.items.map((i) => ({ id: i.id, name: i.name }));
  // T210: the proposals other marks made on this river (deduped), not yet carried by this mark
  const shared = detail.proposed.filter((p) => !splits.some((n) => n.ref === p.id));
  const mapSplits: NamedRef[] = detail.splits.features.map((f) => ({ id: f.properties.split_id, name: f.properties.name }));
  const splitAt = (sid: string) => {
    const f = detail.splits.features.find((x) => x.properties.split_id === sid);
    return f ? f.geometry.coordinates : null;
  };

  // the map's labelled points: the cuts on the water, plus every NEW split proposed (amber)
  const named: EntrySplits = useMemo(() => ({
    ...detail.splits,
    features: [
      ...detail.splits.features,
      ...shared.flatMap((p) => p.coord ? [{
        type: "Feature" as const, geometry: { type: "Point" as const, coordinates: p.coord },
        properties: { split_id: `proposed:${p.id}`, label: `PROPOSED ${p.name || p.anchor}`
                        + (p.n_marks > 1 ? ` (${p.n_marks} marks)` : ""),
                      water: "", name: `PROPOSED ${p.name || p.anchor}`, rules: ["extent"], parts: [],
                      to_verify: true, grade: null, item_id: p.on_item },
      }] : []),
    ],
  }), [detail.splits, detail.proposed, splits, checks]);  // eslint-disable-line react-hooks/exhaustive-deps

  // owner 2026-11-02: THE EDITABLE POINTS — each new cut where it lands (an offset cut at its offset),
  // and each REFERENCE an offset cut is measured from (hollow, not a cut); all draggable on the map
  const editPoints = useMemo(() => editPointsOf(splits, checks), [splits, checks]);
  const [moveErr, setMoveErr] = useState("");
  // T1719: each change of a cut is checked by the server, ONE AFTER THE OTHER, on the cuts as the change before it left
  // them (two quick moves: the second answer put the first cut back). A save pressed meanwhile waits for the last check.
  // The cuts and checks as they are NOW, not as of the last render: every change goes through changeCuts / changeChecks,
  // so the next one in the line, and the save after it, see it.
  const splitsNow = useRef(splits);
  const checksNow = useRef(checks);
  const changeCuts = (change: (cur: NewSplit[]) => NewSplit[]) => {
    splitsNow.current = change(splitsNow.current);
    setSplits(splitsNow.current);
  };
  const changeChecks = (change: (cur: Record<string, AnchorCheck>) => Record<string, AnchorCheck>) => {
    checksNow.current = change(checksNow.current);
    setChecks(checksNow.current);
  };
  const line = useRef<Promise<void>>(Promise.resolve());
  const inLine = useRef(0);
  const refused = useRef(false);
  const [checking, setChecking] = useState(0);
  const [saveNext, setSaveNext] = useState<{ defer: boolean } | null>(null);
  /** put a change in the line; it says whether it was taken */
  function inTurn(change: () => Promise<boolean>): Promise<boolean> {
    if (!inLine.current) refused.current = false;
    inLine.current += 1;
    setChecking(inLine.current);
    const before = line.current;
    const done = (async () => {
      await before;
      try { return await change(); } catch (e) { setMoveErr(errorText(e)); return false; }
    })();
    line.current = done.then((ok) => {
      if (!ok) refused.current = true;
      inLine.current -= 1;
      setChecking(inLine.current);
    });
    return done;
  }
  function landCuts(was: NewSplit[], next: NewSplit[], got: Record<string, AnchorCheck>) {
    const still = new Set(splitsNow.current.filter((x) => was.includes(x)).map((x) => x.ref));
    const other = splitsNow.current.find((x) => x.ref in got && !still.has(x.ref));
    changeCuts((cur) => landChanges(cur, was, next));
    changeChecks((m) => ({ ...m, ...Object.fromEntries(Object.entries(got).filter(([ref]) => still.has(ref))) }));
    if (other) throw new Error(`${other.ref}: it was changed while this change was checked: do it again`);
  }
  const movePoint = (pid: string, ll: [number, number]) => inTurn(async () => {
    setMoveErr("");
    const was = splitsNow.current;
    const got = await movedSplits(id, pid, ll, was, checksNow.current);
    if (!Object.keys(got.checks).length) throw new Error("the point had already moved: drag it again");
    landCuts(was, got.splits, got.checks);
    return true;
  });
  const setOffset = (ref: string, off: number | null) => inTurn(async () => {
    const was = splitsNow.current;
    const n = was.find((x) => x.ref === ref);
    if (!n) return true;
    const ns = { ...n, offset_m: off || null };
    const got = await api.dfoAnchor(id, ns);
    if (!got.ok) throw new Error(`${ref}: ${got.why}`);
    setMoveErr("");
    landCuts(was, was.map((x) => (x.ref === ref ? ns : x)), { [ref]: got });
    return true;
  });

  // T525 r3: ONE PROPOSAL per place — Claude's fix proposal when there is one, else the suggested extent (never
  // applied): its points violet on the map, and its reach when every point already exists; "use this" fills the draft
  // — the save is the write
  const sugg = detail.suggestion ?? null;
  // memoised on the detail: the map effect below keys on it (a fresh object per render re-fetched the preview forever)
  const best = useMemo(() => proposalOf(detail), [detail]);
  const bestS = best?.s ?? null;
  const [suggestedFc, setSuggestedFc] = useState<GeoJSON.FeatureCollection | null>(null);
  useEffect(() => {
    let live = true;
    setSuggestedFc(null);
    const sg = bestS?.suggestion;
    if (!sg) return;
    const pts = proposalPoints(detail, bestS, cutLabel);
    setSuggestedFc({ type: "FeatureCollection", features: pts });
    if (proposalDraws(bestS)) {
      api.dfoExtentPreview(id, { scope: "entry", op: sg.op, points: sg.points, items: sg.items,
                                 tributaries: sg.tributaries }, showTribs)
        .then((r) => live && r.resolvable && setSuggestedFc({ type: "FeatureCollection",
          features: [...((r.geojson?.features ?? []) as GeoJSON.Feature[]), ...pts] }))
        .catch(failed("the DFO reach preview"));
    }
    return () => { live = false; };
  }, [id, bestS, showTribs]);  // eslint-disable-line react-hooks/exhaustive-deps

  /** a suggestion, a fix proposal or the owner's own earlier mark INTO THE DRAFT: the call becomes Change, and the
   *  effect line says what saving it does to the extent now — nothing is saved here */
  function draftFrom(got: { fixes: ExtentFix[]; newSplits: NewSplit[] } | null, what: string) {
    if (!got) return;
    setCall("change");
    setFixes(got.fixes);
    setFixPreview(null);
    if (got.newSplits.length) changeCuts((cur) => [...cur.filter((n) => !got.newSplits.some((x) => x.ref === n.ref)),
                                                  ...got.newSplits]);
    setAccepted(`${what} is in your change below. Nothing is saved yet.`);
  }
  const taken = () => [...splits.map((n) => n.ref), ...detail.proposed.map((p) => p.id), ...savedNew.map((n) => n.ref)];
  function useProposal() { draftFrom(suggestionFix(bestS, taken()), "The proposal"); }
  // the proposal as pieces, to compare with the extent now and with a save still waiting to land
  const proposalFixes = useMemo(() => suggestionFix(bestS, [])?.fixes ?? [], [bestS]);
  // T532: opened from the checklist ON a draft — the proposal, or another place's extent — once, at mount
  useEffect(() => {
    if (initialDraft === "proposal") useProposal();
    else if (initialDraft) draftFrom({ fixes: initialDraft.fixes, newSplits: [] }, initialDraft.what);
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const cuts = call === "change" && proposesCuts(fixes, splits);
  // the server's ops and the points each takes: a piece half made holds the save (T525)
  const [opPoints, setOpPoints] = useState<Record<string, number> | null>(null);
  useEffect(() => { loadOps().then((xs) => setOpPoints(Object.fromEntries(xs.map((o) => [o.op, o.points]))),
                                    failed("the extent ops")); }, []);
  const incomplete = call === "change" && effect !== "keep"
    ? (opPoints ? incompletePieces(fixes, opPoints) : ["the extent ops are still loading"]) : [];
  const changes = call === "change" && effect !== "keep";
  // EMBEDDED: the draft is drawn LIVE on the checklist's map — its reach (the server's own preview) once every piece
  // is whole and names only cuts that exist, and its points labelled either way (a NEW cut has no reach until built)
  const [liveWhy, setLiveWhy] = useState("");
  // (owner 2026-11-15) what the live draft binds, said in numbers: sections, km, the water's own channels it holds
  const [livePv, setLivePv] = useState<ExtentPreview | null>(null);
  const [approx, setApprox] = useState<[[number, number], [number, number]][] | null>(null);
  const [approxGot, setApproxGot] = useState<{ km: number; why?: string } | { why: string } | null>(null);
  // T742 E1: the effects below depend on WHETHER it is embedded, never on the object (a new one per parent render
  // looped them)
  const isEmbedded = !!embedded;
  useEffect(() => {
    if (!embedded || call !== "change" || !opPoints) return;
    const where = (pt: ExtentFix["points"][number]): [number, number] | null => {
      const sid = pt.split_id ?? "";
      return (pt.kind === "split" ? splitAt(sid)
        : pt.kind === "new" ? (checks[sid]?.coord ?? splits.find((n) => n.ref === sid)?.coord ?? detail.proposed.find((x) => x.id === sid)?.coord ?? null)
        : pt.coord ?? null) as [number, number] | null;
    };
    // an approximate stretch is offered for EVERY piece that runs between two points whose places are known
    // a LAKE cut's own point is the lake: the stretch is drawn from where the water meets it (`ends`: inlet, outlet),
    // the end nearest the piece's other point
    const lakeEnds = (pt: ExtentFix["points"][number]) => (pt.kind === "split"
      ? ((detail.splits.features.find((x) => x.properties.split_id === pt.split_id)?.properties as { ends?: [number, number][] } | undefined)?.ends ?? null) : null);
    const near = (ends: [number, number][], to: [number, number]) =>
      ends.reduce((a, b) => (Math.hypot(a[0] - to[0], a[1] - to[1]) <= Math.hypot(b[0] - to[0], b[1] - to[1]) ? a : b));
    const pairs = fixes.flatMap((f) => {
      const two = f.op === "between" && f.points.length === 2 ? f.points.map(where) : [];
      if (two.length === 2) {
        const [e0, e1] = [lakeEnds(f.points[0]), lakeEnds(f.points[1])];
        if (e0?.length && two[1]) two[0] = near(e0, two[1]);
        if (e1?.length && two[0]) two[1] = near(e1, two[0]);
      }
      return two.length === 2 && two[0] && two[1] ? [[two[0], two[1]] as [[number, number], [number, number]]] : [];
    });
    const mock = pairs.length ? pairs : null;
    const pts: GeoJSON.Feature[] = fixes.flatMap((f) => f.points.flatMap((pt, i) => {
      const sid = pt.split_id ?? "";
      if (pt.kind === "split") return [];      // an existing cut: its own marker is ringed (`ring`), no second point
      if (pt.kind === "new" && splits.some((n) => n.ref === sid)) return [];   // drawn once, as the orange NEW marker
      const at = where(pt);
      return at ? [{ type: "Feature", properties: { label: `${i + 1}: ${pt.kind === "new" ? "new cut, not built — " : ""}${cutLabel(sid) ?? pt.name ?? ""}` },
                     geometry: { type: "Point", coordinates: at } } as GeoJSON.Feature] : [];
    }));
    const only = (why: string, unbuilt = false) => {
      setFixPreview({ type: "FeatureCollection", features: pts }); setLiveWhy(why); setApprox(unbuilt ? mock : null);
      setLivePv(null);
    };
    if (!fixes.length) { only(""); return; }
    const inc = incompletePieces(fixes, opPoints);
    if (inc.length) { only(inc.join("; ")); return; }
    let live = true;
    const t = window.setTimeout(() => {
      api.dfoExtentPreview(id, fixes.length > 1 ? fixes : fixes[0], showTribs).then((r) => {
        if (!live) return;
        if (!r.resolvable) {
          const unbuilt = /NEW split/.test(r.why ?? "");
          only(unbuilt ? "it uses a new cut that is not built yet" : r.why ?? "it does not resolve", unbuilt);
          return;
        }
        setApprox(null);
        setFixPreview({ type: "FeatureCollection", features: [...((r.geojson?.features ?? []) as GeoJSON.Feature[]), ...pts] });
        setLiveWhy("");
        setLivePv(r);
      }).catch((e) => { if (live) only(`the preview failed: ${e}`); failed("the draft's preview")(e); });
    }, 250);
    return () => { live = false; window.clearTimeout(t); };
  }, [isEmbedded, call, fixes, opPoints, showTribs, splits, checks]);  // eslint-disable-line react-hooks/exhaustive-deps
  // r4: every new cut of the draft gets its position from the server (an offset from a cut has no coordinate of its own)
  useEffect(() => {
    if (!embedded) return;
    const need = splits.filter((n) => !checks[n.ref]);
    if (!need.length) return;
    let live = true;
    void newCutChecks(id, need, splitAt).then((got) => { if (live && Object.keys(got).length) changeChecks((m) => ({ ...got, ...m })); });
    return () => { live = false; };
  }, [isEmbedded, splits]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!embedded) return;
    embedded.onMap({ draft: call === "change" ? fixPreview : null, cutPreview: cutPv, named, editPoints, onPick: pick.cb,
                     onMovePoint: (pid, ll) => void movePoint(pid, ll), dirty: changes || !!saveNext,
                     ring: call === "change" ? fixes.flatMap((f) => f.points.filter((p) => p.kind === "split" && p.split_id).map((p) => p.split_id as string)) : [],
                     approx: call === "change" ? approx : null, onApprox: setApproxGot });
  }, [fixPreview, cutPv, named, editPoints, pick, call, changes, approx, fixes, saveNext]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => embedded?.onMap(null), []);  // eslint-disable-line react-hooks/exhaustive-deps
  // r3 (owner 2026-11-09: "if you save extent you assume it is correct?"): the inline editor asks no T / R — a mark
  // needs both answered, so they go as y and the note says where the y came from
  const asked: Partial<Record<"T" | "R", CheckAnswer>> = embedded ? { T: "y", R: "y" } : answers;
  const IMPLIED = "T and R not asked: implied yes by the owner saving this extent from the checklist";
  // r9: inline, a draft that equals the extent now is CONFIRMED as it is (the keep mark) — it is never "held" on a
  // button that is not on this screen
  const inline = embedded ? inlineAction({ changes: changes || cuts, extents: detail.location.binding.extents.length }) : null;
  const asKeep = inline?.kind === "confirm";
  const held = heldBy({ call: asKeep ? "keep" : call, answers: asked, problem, note, effect, cuts, cannotChange: asKeep ? [] : now.cannot_change,
                        extents: detail.location.binding.extents.length, incomplete });

  // T742 (owner 2026-11-14: "remove the grouping option … one at a time is better"): a save writes ONE mark, on this
  // wording only — there is no save for a group or for every wording any more
  async function submit(defer = false) {
    setErrors([]);
    if (inLine.current) { setSaveNext({ defer }); return; }   // T1719: saved below, once every cut is checked
    if (!defer && held) { setErrors([`Not saved yet — ${held}.`]); return; }
    if (defer && !note.trim()) { setShowNote(true); setErrors(["A defer needs a note: say what is unclear."]); return; }
    if (!reviewer.trim()) { setErrors(["Type your name first: every mark names its reviewer."]); return; }
    setReviewer(reviewer.trim());
    setBusy(true);
    try {
      // a point of the draft that names a split another mark proposed rides in this mark too
      // (the mark is self-contained); the server folds it back onto the proposal's id
      const used = fixes.flatMap((f) => f.points.filter((p) => p.kind === "new").map((p) => p.split_id));
      const carried = [...splits, ...shared.filter((p) => used.includes(p.id))
        .map((p) => asNewSplit(p, detail.verbatim.specific_area)),
        // a point naming a split THIS location's earlier mark proposed
        ...savedNew.filter((n) => used.includes(n.ref) && !splits.some((x) => x.ref === n.ref)
          && !shared.some((p) => p.id === n.ref))];
      const body = markBody({ target: id, call: asKeep && !defer ? "keep" : call ?? "unsure", answers: asked, problem,
                              note: embedded && !defer ? [note.trim(), asKeep ? CONFIRMED_AS_IS : "", IMPLIED].filter(Boolean).join(" · ") : note, reviewer: reviewer.trim(),
                              seconds: Math.round((Date.now() - since.current) / 100) / 10, fixes, carried, now,
                              defer });
      await api.postMark(body);
      onMarked("");
    } catch (e) {
      const fe = (e as EntryRefused).fieldErrors;
      setErrors([`Refused: ${fe ? fe.map((x) => x.msg).join("; ") : String(e)}`]);
      window.setTimeout(() => document.querySelector('[data-testid="dfo-errors"]')
        ?.scrollIntoView({ block: "nearest" }), 0);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (checking || !saveNext) return;
    setSaveNext(null);
    if (refused.current) { setErrors(["Not saved: a change to a cut was refused. Look at that cut, then save again."]); return; }
    void submit(saveNext.defer);
  }, [checking, saveNext]);  // eslint-disable-line react-hooks/exhaustive-deps
  // T449: the tidal-water proposal (`dfo.tidal_of`) — the owner's call is a mark like any other: accept is every
  // check y with call "tidal water" (verified); reject is deferred with call "not tidal" (still to curate)
  const tidal = detail.row.tidal ?? null;
  async function decideTidal(tcall: "tidal water" | "not tidal") {
    setErrors([]);
    if (!reviewer.trim()) { setErrors(["Type your name first: every mark names its reviewer."]); return; }
    setReviewer(reviewer.trim());
    setBusy(true);
    try {
      const accept = tcall === "tidal water";
      await api.postMark({
        scope: "dfo", target: id, reviewer: reviewer.trim(), call: tcall, extent_before: now.seen,
        seconds: Math.round((Date.now() - since.current) / 100) / 10,
        ...(accept ? { answers: { T: "y", R: "y", P: "y" }, note: note.trim() || `wholly in tidal water: ${tidal?.why ?? ""}` }
          : { answers: {}, verdict: "deferred" as const,
              note: note.trim() || "not wholly in tidal water — its freshwater extent is still to curate" }),
      });
      onMarked();
    } catch (e) {
      const fe = (e as EntryRefused).fieldErrors;
      setErrors([`Refused: ${fe ? fe.map((x) => x.msg).join("; ") : String(e)}`]);
    } finally {
      setBusy(false);
    }
  }
  // y n ? answer T, then R, then make the call (y keep · n wrong · ? not sure); Enter saves; j k move
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (isTyping(ev.target) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "Enter") { if (enterSaves(ev)) { void submit(); ev.preventDefault(); } return; }
      const a = ev.key === "y" ? "y" : ev.key === "n" ? "n" : ev.key === "?" ? "?" : null;
      if (!a) return;
      const c = (["T", "R"] as const).find((k) => !answers[k]);
      if (c) setAnswers((x) => ({ ...x, [c]: a }));
      else if (!call) setCall(a === "y" ? "keep" : a === "n" ? "wrong" : "unsure");
      else return;
      ev.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });  // eslint-disable-line react-hooks/exhaustive-deps

  // a cut by its label in the curated cuts file (`detail.cut_labels`), a proposed one by its name — else none (an error)
  const cutLabel = (sid: string) => detail.cut_labels[sid] ?? shared.find((p) => p.id === sid)?.name
    ?? [...splits, ...savedNew].find((n) => n.ref === sid)?.name ?? null;
  const itemNameOf = (iid: string) => items.find((x) => x.id === iid)?.name ?? detail.item_names[iid] ?? iid;
  const wrongChecks = [...(["T", "R"] as const).filter((c) => answers[c] === "n"), ...(call === "wrong" ? ["P" as const] : [])];
  const problems = wrongChecks.flatMap((c) => mode.problems[c] ?? []);
  const loc = detail.location;
  const ex = loc.binding.extents;
  const tribNow = now.tributaries == null ? "" : `${now.tributaries ? "with" : "without"} tributaries`;
  const extentText = (exs: DfoExtent[], testid?: string) =>
    <Words testid={testid} parts={piecesParts(exs, (e) => extentParts(e, cutLabel, itemNameOf))} />;
  const fixPartsOf = (f: ExtentFix) => fixParts(f, cutLabel, itemNameOf, now.walks_tributaries);
  // T525 r3: what the last save did, in one line (the write-through's outcome first, then `dfo.saved_status`)
  const pending = detail.saved && detail.saved.state !== "landed" && detail.saved.state !== "deferred"
    ? savedFixesOf(was) : null;
  const status = statusLine({
    saved: detail.saved, outcome, saving, stale: detail.row.verify === "stale",
    nowText: ex.length ? partsText(piecesParts(ex, (e) => extentParts(e, cutLabel, itemNameOf))) : "",
    cutName: (c) => cutLabel(c) ?? c,
  });
  const offer = !!best && offerProposal(now.pieces, proposalFixes, pending);
  const draftCuts = newCutsOf(fixes).map((c) => cutLabel(c) ?? c);
  // (owner 2026-11-15) DFO's words against the tributaries of the extent being saved: warnings, never a block
  const saving_ = call === "change" && effect !== "keep" ? fixes : now.pieces;
  const tribWarn = tribWarnings(detail.words_tributaries, {
    walks: saving_[0]?.tributaries ?? now.walks_tributaries,
    only: !!(saving_[0]?.tributaries_only ?? detail.location.binding.tributaries_only),
    excepted: saving_[0]?.tributary_excludes ?? (detail.location.binding.tributary_excludes ?? [])
      .flatMap((x) => (x.item_id ? [x.item_id] : [])),
  }, itemNameOf);
  // (owner 2026-11-15) the earlier mark against this save: what differs, said before it is made
  const earlier = was ? earlierDiff(savedFixesOf(was), call === "change" && effect !== "keep" ? fixes : [],
                                    (f) => partsText(fixPartsOf(f))) : [];
  const saveText = busy ? "saving…" : saveWords(call, effect);
  const noteOpen = showNote || note.trim() !== "" || (call !== null && call !== "keep" && call !== "change")
    || wrongChecks.length > 0;

  return (
    <div className={embedded ? "ck-inline" : "detail review-mode"} data-testid="dfo-detail">
      <div className={embedded ? undefined : "detail-cols"}>
        <div className={embedded ? undefined : "detail-content"}>
          {embedded ? (
            <div className="ck-inline-head">
              <span className="ck-sec">Your draft · on the map in teal · nothing is saved until you press the save button at the bottom</span>
              <span style={{ flex: 1 }} />
              <button type="button" className="btn small link" data-testid="ck-full-editor" onClick={embedded.onFull}
                title="the full editor page, in case something is missing here">open the full editor</button>
              <button type="button" className="btn small" data-testid="ck-edit-cancel" onClick={onBack}
                title="closes the editor; nothing is saved">Discard my changes</button>
            </div>
          ) : <div className="verify-bar">
            <div className="verify-row">
              {onBack && <button type="button" className="btn small" data-testid="dfo-back" onClick={onBack}>
                ← back to the checklist</button>}
              <strong>{detail.row.water || detail.row.kind}</strong>
              <span className="dim">region {detail.row.region}{loc.status !== "active" ? " · no longer on the live page" : ""}</span>
              <span className="spacer" style={{ flex: 1 }} />
              <span className="verify-nav">
                <button className="btn small" disabled={!nav.onPrev} onClick={nav.onPrev}>‹ k</button>
                <span className="dim">{nav.pos || "–"}/{nav.total}</span>
                <button className="btn small" disabled={!nav.onNext} onClick={nav.onNext}>j ›</button>
              </span>
            </div>
          </div>}

          {status && (
            <div className={`dfo-status ${status.tone}`} role="status" data-testid="dfo-status">
              <span data-testid="dfo-status-text">{status.text}</span>
              {pending && pending.length > 0 && (
                <details className="dfo-more">
                  <summary>what you saved</summary>
                  <Words parts={piecesParts(pending, fixPartsOf)} />{" "}
                  {!now.cannot_change.length && <button type="button" className="btn small" data-testid="dfo-load-mark"
                    onClick={() => draftFrom({ fixes: pending, newSplits: [] }, "What you saved")}>load it into a change</button>}
                </details>
              )}
            </div>
          )}

          {reach?.size_pending && <div className="dim" data-testid="dfo-size-pending" style={{ fontSize: 12 }}>
            Checking how big the saved extent is (its tributaries too)…</div>}
          {reach?.size && (
            <div className={reach.size.warnings.length ? "warn-text" : "dim"} data-testid="dfo-size" style={{ fontSize: 12 }}>
              The saved extent binds {reach.size.n_sections.toLocaleString()} section{reach.size.n_sections === 1 ? "" : "s"} ·{" "}
              {reach.size.km.toLocaleString()} km{reach.size.tributary_km > 0 ? ` (${reach.size.tributary_km.toLocaleString()} km of it tributaries)` : ""}
              {" "}— the water itself is {reach.size.own_km.toLocaleString()} km.
              {reach.size.warnings.map((w) => <div key={w} data-testid="dfo-size-warning">⚠ {w}</div>)}
            </div>
          )}
          {errors.length > 0 && (
            <div className="errors dfo-errors" role="alert" data-testid="dfo-errors"
              style={{ position: "static", margin: "6px 0" }}>
              {errors.map((e, i) => <div key={i} style={i === 0 ? { fontWeight: 700 } : undefined}>{e}</div>)}
            </div>
          )}

          <Fold on={!!embedded} testid="ck-more" summary="more: DFO's rule lines, the extent now, the proposal's details">
          <div className="source-pin" data-testid="dfo-source">
            <div className="dfo-step">1 · DFO says</div>
            <div className="evidence-head">
              <h3 style={{ margin: 0 }}>{detail.verbatim.waters}</h3>
              {detail.page_url && <a href={detail.page_url} target="_blank" rel="noreferrer">DFO page ↗</a>}
            </div>
            <div className="verbatim" data-testid="dfo-verbatim">{detail.verbatim.full || detail.verbatim.specific_area || "(the whole water)"}</div>
            {detail.rows.length > 0 && <div className="coverage" style={{ marginTop: 4 }}>{detail.rows.join("\n")}</div>}
          </div>

          <div className="section entry-scope" data-testid="dfo-extent">
            <div className="dfo-step">2 · The extent now</div>
            <div className="dfo-now" data-testid="dfo-now">
              {!detail.items.length ? <span className="warn-text">no water found for it — nothing is drawn</span>
                : ex.length ? <strong>{extentText(ex, "dfo-now-words")}</strong>
                : <span className="warn-text">none yet</span>}
              <div className="dim" style={{ fontSize: 12 }}>
                {tribNow && <>{tribNow} · </>}
                {detail.side_streams && <span data-testid="dfo-side-streams-why">{sideStreamsWhy(detail.side_streams)} · </span>}
                {reach ? (reach.resolvable ? `${reach.n_sections} section(s), magenta on the map` : reach.why) : "drawing…"}
                {" · "}
                <label className="dim" data-testid="dfo-show-tribs" title="also draw its tributaries (slow)">
                  <input type="checkbox" checked={showTribs} onChange={(e) => toggleTribs(e.target.checked)} /> draw tributaries
                  {loadingTribs && <span className="dim" data-testid="dfo-tribs-loading"> loading…</span>}
                </label>
              </div>
              {cannotEditOf(now) && <div data-testid="dfo-cannot-change"><CannotEditNote why={cannotEditOf(now)!} /></div>}
            </div>
            <details className="dfo-more">
              <summary>more about this place</summary>
              <div className="ext-row">
                <span className="k">waters</span>
                {detail.items.map((i) => <span key={i.id} className="chip-tag">{i.name}</span>)}
              </div>
              {loc.binding.notes.length > 0 && <div className="ext-row"><span className="k">notes</span>{loc.binding.notes.join(" · ")}</div>}
              {(detail.places?.length ?? 0) > 0 ? (
                <DfoPlaces places={detail.places!} href={(x) => `#${DFO_HASH}${encodeURIComponent(x)}`} />
              ) : detail.siblings.length > 0 && (
                <ul className="named-splits">
                  {detail.siblings.map((s) => (
                    <li key={s.id}><a href={`#${DFO_HASH}${encodeURIComponent(s.id)}`}>{s.text || "(the whole water)"}</a></li>
                  ))}
                </ul>
              )}
            </details>
          </div>

          {tidal && (
            <div className="section dfo-tidal-proposal" data-testid="dfo-tidal-proposal">
              <div className="ext-row">
                <span className="k" style={{ color: "#b45309" }}>{tidal.status === "proposed" ? "proposal: tidal water"
                  : tidal.status === "accepted" ? "tidal water" : "not tidal"}</span>
                <span data-testid="dfo-tidal-why">{tidal.why}</span>
              </div>
              {tidal.status === "proposed" && (
                <div className="ext-row">
                  <button type="button" className="btn small" data-testid="dfo-tidal-accept" disabled={busy}
                    title="it binds nothing on the freshwater map"
                    onClick={() => void decideTidal("tidal water")}>yes, tidal water</button>
                  <button type="button" className="btn small" data-testid="dfo-tidal-reject" disabled={busy}
                    title="it still needs its freshwater extent"
                    onClick={() => void decideTidal("not tidal")}>no, not tidal</button>
                </div>
              )}
            </div>
          )}
          {offer && best && (
            <div className="section dfo-suggestion" data-testid="dfo-proposal">
              <div className="ext-row">
                <span className="k" style={{ color: "#7c3aed" }}>proposal</span>
                <span data-testid="dfo-proposal-words">
                  {best.s.suggestion?.words ?? <Words parts={piecesParts(proposalFixes, fixPartsOf)} />}</span>
                {!now.cannot_change.length && (
                  <button type="button" className="btn small" data-testid="dfo-use-proposal" onClick={useProposal}
                    title="puts it in your change; nothing is saved until you save">use this</button>
                )}
              </div>
              {best.from === "suggestion" && sugg?.caveat && (
                <div className="ext-row" data-testid="dfo-suggestion-caveat" style={{ fontSize: 12, color: "#b45309" }}>
                  Careful: {sugg.caveat}</div>
              )}
              <details className="dfo-more" data-testid="dfo-proposal-details">
                <summary>details</summary>
                {best.from === "fix" && <div className="ext-row dim" style={{ fontSize: 12 }}>{detail.fix_proposal!.why}</div>}
                {best.from === "suggestion" && sugg && <div className="ext-row dim" style={{ fontSize: 12 }}>{sugg.reason}</div>}
                {best.from === "fix" && sugg?.suggestion && (
                  <div className="ext-row dim" style={{ fontSize: 12 }}>The matcher also suggested: {sugg.suggestion.words
                    ?? partsText(fixPartsOf({ scope: "entry", op: sugg.suggestion.op, points: sugg.suggestion.points,
                         items: sugg.suggestion.items, tributaries: sugg.suggestion.tributaries }))}</div>
                )}
                {sugg && <SuggestionCoverage sugg={sugg} />}
                {sugg?.hunt?.status === "found" && <HuntProposals hunt={sugg.hunt} />}
              </details>
            </div>
          )}
          {!offer && detail.suggestion?.hunt?.status === "not_found" && !ex.length && (
            <div className="section dfo-suggestion" data-testid="dfo-hunt-not-found">
              <div className="ext-row dim">No proposal: {detail.suggestion.hunt.why}</div>
            </div>
          )}

          </Fold>
          <div className="checklist" data-testid="dfo-checklist">
            <div className="dfo-step" style={embedded ? { display: "none" } : undefined}>{"3 · Your call"} <span className="dim" style={{ textTransform: "none", letterSpacing: 0 }}>
              keys: y n ? · Enter saves · j k move</span></div>
            {!embedded && (["T", "R"] as const).map((c) => (
              <div key={c} className="check-row">
                <span className="check-q">{QUESTIONS[c]}</span>
                <span className="check-a">
                  {(["y", "n", "?"] as CheckAnswer[]).map((a) => (
                    <button key={a} type="button" className={`ans ans-${a === "?" ? "q" : a}${answers[c] === a ? " on" : ""}`}
                      aria-pressed={answers[c] === a} data-testid={`dfo-${c}-${a}`}
                      onClick={(ev) => answered(ev, () => setAnswers((x) => ({ ...x, [c]: a })))}>{a}</button>
                  ))}
                </span>
              </div>
            ))}
            {!embedded && <div className="dfo-calls" role="radiogroup" aria-label="your call">
              {CALLS.map((c) => {
                const off = c.v === "change" && now.cannot_change.length > 0;
                return (
                  <button key={c.v} type="button" role="radio" aria-checked={call === c.v} disabled={off}
                    className={`dfo-call${call === c.v ? " on" : ""}`} data-testid={`dfo-call-${c.v}`}
                    title={off ? now.cannot_change.join("; ") : c.hint}
                    onClick={(ev) => answered(ev, () => { setCall(c.v); setFixPreview(null); })}>
                    <b>{c.words}</b>
                  </button>
                );
              })}
            </div>}
            {accepted && <div className="ext-row notice inline-notice" role="status" data-testid="dfo-accepted">
              <span style={{ flex: 1 }}>{accepted}</span><CloseX onClick={() => setAccepted("")} /></div>}

            {call === "change" && (
              <div className="dfo-draft" data-testid="dfo-draft">
                <div className="dim" style={{ fontSize: 12 }}>
                  {now.pieces.length ? "Starts from the extent now. Change only what is wrong." : "There is no extent yet. Set it."}</div>
                <Fold on={!!embedded} testid="ck-new-cuts" summary={`new cuts${splits.length ? ` (${splits.length} in this change)` : ": only for a cut DFO names that the map does not have"}`}>
                <NewSplits id={id} items={detail.items} hints={detail.hints} quote={detail.verbatim.specific_area}
                  op={detail.need.op} shared={shared} value={splits} onChange={changeCuts} checks={checks}
                  current={() => ({ value: splitsNow.current, checks: checksNow.current })}
                  onChecked={(ref, c) => changeChecks((m) => ({ ...m, [ref]: c }))}
                  onPick={(cb) => setPick({ cb })} picking={!!pick.cb} onOffset={setOffset} inTurn={inTurn} onPreview={setCutPv}
                  onUseExisting={(ref, splitId) => {
                    // T590: a new cut within 200 m of an existing one IS the existing one — every point that named the
                    // new cut names the existing cut instead, and the new cut is dropped (never left half-used)
                    setFixes((cur) => useExistingCut(cur, ref, splitId));
                    changeCuts((cur) => cur.filter((x) => x.ref !== ref));
                    changeChecks((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== ref)));
                    setFixPreview(null);
                  }}
                  onCuts={(refs) => {
                    // two cuts off one reference ("100 m up and down of the weir"): the first piece between them, on
                    // the waters and tributary call it already holds
                    if (refs.length !== 2) return;
                    setFixes((cur) => betweenCuts(cur, refs));
                    setFixPreview(null);
                  }} />
                </Fold>
                {embedded && liveWhy && <div className="dim" data-testid="ck-live-why" style={{ fontSize: 12 }}>
                  {approx && approxGot && "km" in approxGot
                    ? <><b>Approximate</b> (dashed on the map, about {approxGot.km < 1 ? `${Math.round(approxGot.km * 1000)} m` : `${approxGot.km.toFixed(1)} km`} along the river): {liveWhy} — the exact stretch is drawn after the next rebuild.{approxGot.why ? ` (${approxGot.why})` : ""}</>
                    : <>Not drawn as a stretch yet (its points are on the map): {liveWhy}
                      {approx && approxGot && "why" in approxGot ? ` — and no approximate stretch could be drawn: ${approxGot.why}` : ""}</>}</div>}
                {embedded && livePv?.resolvable && <div className="dim" data-testid="ck-live-size" style={{ fontSize: 12 }}>
                  Your draft binds <b>{livePv.n_sections?.toLocaleString()} section{livePv.n_sections === 1 ? "" : "s"}
                  {livePv.km != null && ` · ${livePv.km.toLocaleString()} km`}</b>{tribWords(livePv.walks_tributaries, showTribs)}
                  {(livePv.channels?.length ?? 0) > 0 && <> — its own side channels included: {livePv.channels!.map((c) =>
                    `${c.name} (${c.n_sections}, ${c.km} km)`).join("; ")}</>}.</div>}
                {moveErr && <div className="fix-row warn-text inline-notice" data-testid="dfo-move-refused">
                  <span style={{ flex: 1 }}>not moved: {moveErr}</span><CloseX onClick={() => setMoveErr("")} /></div>}
                {(fixes.length ? fixes : [undefined]).map((pc, i) => (
                  <ExtentFixEditor key={i} defaultOpen scope="entry" entryId={id} piece={i}
                    currentOp={i === 0 ? detail.need.op ?? undefined : "downstream_of"}
                    mapSplits={mapSplits} waters={items} value={pc}
                    onChange={(f) => setFixes((cur) => (f ? sameTribCall(withPiece(cur, i, f), f) : dropPiece(cur, i)))}
                    dfo restOf={detail.extent_now?.rest_of ?? null}
                    tributariesNow={tribNow} tributariesDrawn={showTribs} cutLabels={detail.cut_labels}
                    itemNames={detail.item_names}
                    onPreview={(fc) => setFixPreview(fc)}
                    onPick={(cb) => setPick({ cb })} splitAt={splitAt}
                    newSplits={[
                      ...splits.map((n) => ({ id: n.ref, name: `${n.ref}: ${anchorWords(n)}` })),
                      ...shared.map((p) => ({ id: p.id, name: `${p.id}: ${proposedWords(p)} (proposed)` })),
                      ...savedNew.filter((n) => !splits.some((x) => x.ref === n.ref) && !shared.some((p) => p.id === n.ref))
                        .map((n) => ({ id: n.ref, name: `${n.ref}: ${anchorWords(n)} (in your earlier mark)` })),
                    ]}
                    sources={["map", "search", "new"]}
                    previewFn={(f) => api.dfoExtentPreview(id, previewOf(fixes, i, f), showTribs)} />
                ))}
                <div className="fix-row">
                  <button type="button" className="btn small" data-testid="dfo-add-piece"
                    title="a place on more than one water (the Chilliwack below the Slesse line AND the Sumas below the pump station): one more piece — the place binds the union"
                    onClick={() => setFixes((cur) => addPiece(cur, loc.binding.tributaries))}>
                    + add a piece on another water</button>
                  {fixes.length > 1 && <span className="dim">{fixes.length} pieces — the place binds their union;
                    "preview on map" on any piece shows the union</span>}
                </div>
              </div>
            )}

            {(call === "wrong" || wrongChecks.length > 0) && (
              <div className="check-wrong">
                <select aria-label="problem" value={problem} onChange={(e) => setProblem(e.target.value)}>
                  <option value="">— the problem —</option>
                  {problems.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            )}
            {noteOpen ? <textarea className="check-note" placeholder="note: what is wrong or unclear" value={note}
              onChange={(e) => setNote(e.target.value)} />
              : <button type="button" className="btn small link" data-testid="dfo-add-note" onClick={() => setShowNote(true)}>+ note</button>}

            {call && (
              <div className={`dfo-effect ${call === "change" && effect !== "keep" ? "replace" : "keep"}`} data-testid="dfo-effect"
                role="status">
                {call !== "change" || effect === "keep" ? (
                  <strong data-testid="dfo-effect-head">{asKeep ? "Your draft is the extent now: nothing to change. Confirm it as it is below, or edit a point above."
                    : "Keeps the extent now."}</strong>
                ) : (
                  <><strong data-testid="dfo-effect-head">{effectHead(effect, ex.length)}</strong>
                    <div className="dfo-ov">
                      <span className="k now">now</span>
                      <span data-testid="dfo-effect-old" className={effect === "replace" ? "old" : undefined}>{ex.length ? extentText(ex) : "none"}</span>
                      <span className="k new">new</span>
                      {/* r10: several pieces read as a numbered list, one per line, in the order they are listed */}
                      {fixes.length > 1 ? (
                        <ol className="dfo-pieces" data-testid="dfo-effect-new">
                          {fixes.map((f, i) => <li key={i} data-testid="dfo-effect-piece"><Words parts={fixPartsOf(f)} /></li>)}
                        </ol>
                      ) : <Words testid="dfo-effect-new" parts={piecesParts(fixes, fixPartsOf)} />}
                    </div>
                    {draftCuts.length > 0 && <div data-testid="dfo-effect-waits">Takes effect after the next rebuild builds
                      {draftCuts.length === 1 ? <> the new cut {draftCuts[0]}.</> : <> these {draftCuts.length} cuts, none built yet:
                        <ul className="dfo-pieces">{draftCuts.map((c) => <li key={c} data-testid="dfo-effect-cut">{c}</li>)}</ul></>}</div>}
                    {incomplete.length > 0 && <div className="field-error" data-testid="dfo-incomplete">
                      Not ready to save: {incomplete.join("; ")}</div>}</>
                )}
              </div>
            )}
            {was && (call || embedded) && (
              <div className={`dfo-earlier${earlier.length ? " warn-text" : " dim"}`} role="status" data-testid="dfo-earlier"
                style={{ fontSize: 12 }}>
                You marked this place before, {was.date} ({was.verdict}{was.extent_fix?.length ? "" : ", the extent kept as it was"}).
                {earlier.length ? <> This save differs: <ul className="dfo-pieces">{earlier.map((d) => <li key={d} data-testid="dfo-earlier-diff">{d}</li>)}</ul></>
                  : call === "change" && effect !== "keep" ? null : " This save says the same."}
                {was.note?.trim() ? <div className="dim">its note: “{was.note.trim().slice(0, 200)}”</div> : null}
              </div>
            )}
            {tribWarn.length > 0 && (
              <div className="warn-text" role="status" data-testid="dfo-trib-warning" style={{ fontSize: 12 }}>
                {tribWarn.map((w) => <div key={w} data-testid="dfo-trib-warning-line">⚠ {w}</div>)}
                <div className="dim">You can save past this: what the wording means is your call.</div>
              </div>
            )}
            {held && call && <div className="warn-text" role="alert" data-testid="dfo-held">Save held: {held}.</div>}
            <div className="verdict-bar" style={{ position: "static", margin: 0 }}>
              <input placeholder="your name" value={reviewer} onChange={(e) => setName(e.target.value)} aria-label="reviewer" />
              <button className={`btn primary${call === "change" && effect !== "keep" ? " dfo-replace" : ""}`}
                disabled={busy || !!saveNext || !!held || inline?.kind === "none"} data-testid="dfo-save" onClick={() => void submit()}>
                {inline && !busy ? inline.label
                  : saveText}</button>
              {embedded && <button className="btn small" disabled={busy} onClick={onBack}>Discard my changes</button>}
              <button className="btn small" disabled={busy || !!saveNext} data-testid="dfo-defer"
                title="decides nothing, changes nothing; needs a note"
                onClick={() => void submit(true)}>defer</button>
            </div>
          </div>
        </div>
        {!embedded && <div className="detail-map">
          <div className="dim" style={{ fontSize: 12, marginBottom: 4 }}>
            <span style={{ color: "#c026d3" }}>magenta: the extent now</span>
            {call === "change" && <> · <span style={{ color: "#0d9488" }}>teal: your change</span></>}
            {offer && <> · <span style={{ color: "#7c3aed" }}>violet: the proposal</span></>}
          </div>
          <MapPanel itemId={detail.items[0]?.id ?? null} alsoItemIds={detail.items.slice(1).map((i) => i.id)}
            namedSplits={named} preview={(reach?.geojson ?? null) as GeoJSON.FeatureCollection | null}
            saved={call === "change" ? fixPreview : null} suggested={offer ? suggestedFc : null} onPick={pick.cb}
            editPoints={editPoints} onMovePoint={(pid, ll) => void movePoint(pid, ll)} cutPreview={cutPv} />
        </div>}
      </div>
    </div>
  );
}

export function proposedWords(p: ProposedSplit): string {
  return anchorWords(asNewSplit(p, ""))
    + (p.n_marks > 1 ? ` · proposed on ${p.n_marks} marks` : "")
    + ` · ${p.confidence} confidence`;
}

export function anchorWords(n: NewSplit): string {
  const off = n.offset_m ? `${Math.abs(n.offset_m)} m ${n.offset_m > 0 ? "above" : "below"} ` : "";
  const end = n.area_end === "upstream" ? "where it enters " : n.area_end === "downstream" ? "where it leaves " : "";
  const what = n.anchor === "confluence" ? `confluence of ${n.name || n.item_id || "?"}`
    : n.anchor === "lake_inlet" ? `inlet of ${n.name || n.item_id || "?"}`
    : n.anchor === "lake_outlet" ? `outlet of ${n.name || n.item_id || "?"}`
    : n.anchor === "lake" ? `both ends of ${n.name || n.item_id || "?"}`
    : n.anchor === "split" ? `split ${n.split_id}`
    : n.anchor === "area_boundary" ? `${end}${n.area || "?"} (${n.area_layer || "provincial_parks"} boundary)`
      + (n.wsc_descendants ? " + its WSC subtree" : "") + ((n.exclude_gnis ?? []).length ? ` · not gnis ${(n.exclude_gnis ?? []).join(", ")}` : "")
    : n.anchor === "border" ? `B.C. border${n.name ? ` (${n.name})` : ""}`
    : `${n.anchor}${n.name ? ` ${n.name}` : ""}`;
  return off + what + (n.side ? ` · extent ${n.side}` : "");
}

/* NEW SPLIT PROPOSALS (T164, T210; one panel with a type picker, T355). A split is proposed by its
   TYPE — point, confluence, lake (inlet / outlet / both), area boundary, border — each filling exactly
   the `marks.NewSplit` fields its splits.json anchor needs (`proposals.split_record`), with an offset
   on every type the build can offset. The cut is PREVIEWED LIVE by the build's own resolver
   (GET /split-preview: `resolve_split_defs` on the build's chains) — nothing here computes geometry.
   A cut already proposed (any mark on this river) is the SAME split: reused, never entered twice, and
   EDITED IN PLACE through this mark (`NewSplit.amends`: the edit replaces that cut, keeping its id).
   Recorded in the mark, never in splits.json. */
type SplitType = "point" | "confluence" | "lake" | "area_boundary" | "border" | "split";
const TYPES: { v: SplitType; words: string; hint: string }[] = [
  { v: "point", words: "point", hint: "a bridge, dam, sign or map point: click the river" },
  { v: "confluence", words: "confluence", hint: "a tributary's mouth: click it, or pick it from the list" },
  { v: "lake", words: "lake", hint: "a lake's outlet, inlet or both ends: click the lake" },
  { v: "area_boundary", words: "area boundary", hint: "where the water crosses a park / admin polygon: click it" },
  { v: "border", words: "border", hint: "where the water crosses the B.C. outline (a click picks the crossing)" },
];
const POINT_KINDS: { v: AnchorKind; words: string }[] = [
  { v: "bridge", words: "bridge" }, { v: "dam", words: "dam" }, { v: "sign", words: "sign" }, { v: "coord", words: "map point" },
];
const LAKE_EDGES: { v: AnchorKind; words: string }[] = [
  { v: "lake_outlet", words: "outlet" }, { v: "lake_inlet", words: "inlet" }, { v: "lake", words: "both ends" },
];
/** the anchors the build can offset (`marks.OFFSET_ANCHORS`) until the server's list arrives */
// (T434) the anchor policy comes from the server only (GET /api/split-anchors); a failed read is shown, never replaced
// by a copy kept here (a second copy of the policy drifts)
let anchorsOnce: Promise<SplitAnchors> | null = null;
const loadAnchors = () => (anchorsOnce ??= api.splitAnchors().catch((e) => { anchorsOnce = null; throw e; }));

export const typeOf = (a: AnchorKind): SplitType =>
  a === "confluence" || a === "area_boundary" || a === "border" || a === "split" ? a
    : a.startsWith("lake") ? "lake" : "point";

/** the draft as another type: the fields the new type does not have are dropped (pure) */
export function retype(d: NewSplit, t: SplitType, offsettable: AnchorKind[]): NewSplit {
  const anchor: AnchorKind = t === "point" ? (typeOf(d.anchor) === "point" ? d.anchor : "coord")
    : t === "lake" ? (typeOf(d.anchor) === "lake" ? d.anchor : "lake_outlet") : t;
  const keep: NewSplit = { ref: d.ref, anchor, on_item: d.on_item, quote: d.quote, side: d.side,
    confidence: d.confidence ?? null, amends: d.amends ?? null,
    offset_m: offsettable.includes(anchor) ? d.offset_m ?? null : null };
  if (t === typeOf(d.anchor)) return { ...d, ...keep };
  return { ...keep, name: null, coord: t === "point" || t === "border" ? d.coord ?? null : null };
}

/** is the draft enough to resolve? (the server says the rest) */
export function draftReady(d: NewSplit | null): boolean {
  if (!d) return false;
  switch (typeOf(d.anchor)) {
    case "point": return !!d.coord;
    case "confluence": case "lake": return !!((d.item_id ?? "").trim() || (d.name ?? "").trim());
    case "area_boundary": return !!(d.area ?? "").trim();
    case "split": return !!d.split_id;
    default: return true;
  }
}

/** the preview as map features: the cuts, an offset cut's reference, an area's edge (pure) */
export function previewFc(pv: SplitPreview | null, mouths: Tributary[] = []): GeoJSON.FeatureCollection | null {
  const feats: GeoJSON.Feature[] = mouths.map((t) => ({ type: "Feature", properties: { kind: "mouth", label: t.name },
    geometry: { type: "Point", coordinates: t.mouth } }) as GeoJSON.Feature);
  if (pv?.outline) feats.push(pv.outline as GeoJSON.Feature);
  for (const c of pv?.reference ?? [])
    feats.push({ type: "Feature", properties: { kind: "reference", label: "reference" },
                 geometry: { type: "Point", coordinates: c.coord } } as GeoJSON.Feature);
  for (const c of pv?.cuts ?? [])
    feats.push({ type: "Feature", properties: { kind: "cut", label: `cut · ${c.measure.toFixed(0)} m` },
                 geometry: { type: "Point", coordinates: c.coord } } as GeoJSON.Feature);
  return feats.length ? { type: "FeatureCollection", features: feats } : null;
}

/** one autocomplete choice: `key` is what is picked, `label` shown, `sub` dim beside it */
export interface Choice { key: string; label: string; sub?: string }

/** T355: AN AUTOCOMPLETE BOX — `fetch(q)` answers as you type (150 ms debounce); ↑ ↓ move, Enter or a
 *  click picks, Esc closes. Picking hands back the choice exactly as the source spells it. */
export function Autocomplete({ value, placeholder, fetch, onPick, onText, testid, label, minChars = 1 }: {
  value: string; placeholder: string; fetch: (q: string) => Promise<Choice[]>; onPick: (c: Choice) => void;
  onText?: (t: string) => void; testid?: string; label: string; minChars?: number;
}) {
  const [q, setQ] = useState(value);
  const [hits, setHits] = useState<Choice[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  useEffect(() => { setQ(value); }, [value]);
  useEffect(() => {
    if (!open || q.trim().length < minChars) { setHits([]); return; }
    let live = true;
    const t = window.setTimeout(() => fetch(q.trim()).then((h) => { if (live) { setHits(h); setAt(0); } })
      .catch(failed("the search")), 150);
    return () => { live = false; window.clearTimeout(t); };
  }, [q, open]);  // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (c: Choice) => { setQ(c.label); setOpen(false); setHits([]); onPick(c); };
  return (
    <span className="fix-search">
      <input className="fix-text" placeholder={placeholder} value={q} aria-label={label} data-testid={testid}
        aria-autocomplete="list" aria-expanded={open && hits.length > 0}
        onFocus={() => setOpen(true)} onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); onText?.(e.target.value); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { setAt((i) => Math.min(i + 1, hits.length - 1)); e.preventDefault(); }
          else if (e.key === "ArrowUp") { setAt((i) => Math.max(i - 1, 0)); e.preventDefault(); }
          else if (e.key === "Enter" && open && hits[at]) { pick(hits[at]); e.preventDefault(); e.stopPropagation(); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      {open && hits.length > 0 && (
        <ul className="fix-hits" role="listbox" data-testid={testid ? `${testid}-hits` : undefined}>
          {hits.map((h, i) => (
            <li key={h.key} role="option" aria-selected={i === at}
              style={i === at ? { background: "#fde68a" } : undefined}
              onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setAt(i)} onClick={() => pick(h)}>
              {h.label} {h.sub && <span className="dim">{h.sub}</span>}
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}

/** the loaded tributaries matching `q` (contained, case-insensitive), prefix first — a list filter (pure) */
export function tribChoices(tribs: Tributary[], q: string): Choice[] {
  const k = q.trim().toLowerCase();
  return tribs.filter((t) => (t.name ?? "").toLowerCase().includes(k))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(k)) - Number(!b.name.toLowerCase().startsWith(k))
      || a.name.localeCompare(b.name))
    .slice(0, 15).map((t) => ({ key: t.id, label: t.name, sub: t.id }));
}

function NewSplits({ id, items, hints, quote, op, shared, value, onChange, checks, onChecked, current, onPick,
                     picking, onOffset, inTurn, onCuts, onPreview, onUseExisting }: {
  id: string; items: DfoDetail["items"]; hints: DfoDetail["hints"]; quote: string; op: string | null;
  shared: ProposedSplit[];
  value: NewSplit[]; onChange: (change: (cur: NewSplit[]) => NewSplit[]) => void;
  checks: Record<string, AnchorCheck>; onChecked: (ref: string, c: AnchorCheck) => void;
  onPick: (cb: ((ll: [number, number]) => void) | null) => void; picking: boolean;
  onOffset: (ref: string, off: number | null) => Promise<boolean>;
  /** T1719: the cuts and checks as they are now: a change that waited in the line was made on an older render */
  current: () => { value: NewSplit[]; checks: Record<string, AnchorCheck> };
  /** T1719: a cut's check waits for the one before it, and a save waits for both */
  inTurn: (change: () => Promise<boolean>) => Promise<boolean>;
  onCuts: (refs: string[]) => void;
  /** T355: the live preview on the map (null clears it) */
  onPreview: (fc: GeoJSON.FeatureCollection | null) => void;
  /** T590: swap a new cut for the existing cut within 200 m of it, in every point that names it */
  onUseExisting: (ref: string, splitId: string) => void;
}) {
  const [anchors, setAnchors] = useState<SplitAnchors | null>(null);
  useEffect(() => { loadAnchors().then(setAnchors, failed("the split anchor policy")); }, []);
  const offsettable: AnchorKind[] = anchors?.offset_anchors ?? [];
  const sideOf = (): NewSplit["side"] =>
    op === "downstream_of" ? "downstream" : op === "upstream_of" ? "upstream" : null;
  const hintFor = (t: SplitType) => hints.find((h) =>
    t === "confluence" ? h.anchor === "confluence" : t === "lake" ? h.anchor.startsWith("lake") : false);

  const [draft, setDraft] = useState<NewSplit | null>(null);
  /** the ref being edited: one in this mark, or a proposal's id (an edit in place, `amends`) */
  const [editing, setEditing] = useState<string | null>(null);
  const [pv, setPv] = useState<SplitPreview | null>(null);
  const [pvBusy, setPvBusy] = useState(false);
  const [said, setSaid] = useState<AnchorCheck | null>(null);
  const [msg, setMsg] = useState("");
  const [reusedWords, setReusedWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [tribs, setTribs] = useState<Tributary[] | null>(null);
  const [areaHits, setAreaHits] = useState<SplitPick["hits"]>([]);
  // owner 2026-11-02: the anchor as a REFERENCE (not a cut): the cuts are N m up / down of it
  const [asRef, setAsRef] = useState(false);
  const [up, setUp] = useState("");
  const [down, setDown] = useState("");
  const type = draft ? typeOf(draft.anchor) : null;
  const canOffset = !!draft && offsettable.includes(draft.anchor);

  // T1719: a map click still being looked up belongs to the draft it was made on: another draft, type or thing chosen
  // since then wins, and a click not made yet is called off with the draft
  const [looks] = useState(latest);
  useEffect(() => () => looks.drop(), [looks]);
  const otherDraft = () => { looks.drop(); onPick(null); };
  const set = (patch: Partial<NewSplit>) => {
    if ("on_item" in patch) otherDraft();
    else if ("item_id" in patch || "area" in patch || "coord" in patch) looks.drop();
    setSaid(null); setDraft((d) => (d ? { ...d, ...patch } : d));
  };
  const start = (t: SplitType) => {
    otherDraft();
    setReusedWords(""); setSaid(null); setMsg(""); setEditing(null); setAreaHits([]);
    const h = hintFor(t);
    const base: NewSplit = { ref: "", anchor: "coord", on_item: items[0]?.id ?? null, quote, side: sideOf() };
    const d = retype(base, t, offsettable);
    setDraft({ ...d, ...(h ? { name: h.items[0]?.name ?? h.name ?? null, item_id: h.items[0]?.id ?? null } : {}),
               confidence: defaultConfidence(d.anchor) });
  };
  /** edit a cut in place: one of this mark's (by its ref), or a proposal (`amends`: that cut, by its anchor) */
  const edit = (n: NewSplit, amends: NewSplit | null) => {
    otherDraft();
    setReusedWords(""); setSaid(null); setMsg(""); setAsRef(false); setAreaHits([]);
    setEditing(n.ref);
    setDraft({ ...n, ...(amends ? { amends: { ...amends, amends: null } } : {}) });
  };
  const reset = () => {
    looks.drop(); setDraft(null); setEditing(null); setSaid(null); setPv(null); setAreaHits([]); setMsg("");
    onPick(null); onPreview(null);
  };

  // the tributaries of the water, for a confluence (loaded once per water)
  useEffect(() => {
    if (type !== "confluence" || tribs !== null) return;
    api.dfoTributaries(id, draft?.on_item).then(setTribs).catch(failed("the tributaries"));
  }, [type, id, draft?.on_item, tribs]);
  useEffect(() => { setTribs(null); }, [draft?.on_item]);

  // THE LIVE PREVIEW: the build's resolver on the draft, a moment after it changes
  const draftKey = draft ? JSON.stringify({ ...draft, ref: "", name: "", quote: "", confidence: null, side: null }) : "";
  useEffect(() => {
    if (!draft || !draftReady(draft)) { setPv(null); onPreview(type === "confluence" ? previewFc(null, tribs ?? []) : null); return; }
    let live = true;
    const t = window.setTimeout(() => {
      setPvBusy(true);
      api.dfoSplitPreview(id, { ...draft, ref: draft.ref || "draft", name: (draft.name ?? "").trim() || null },
                          value.filter((v) => v.ref !== editing))
        .then((r) => { if (!live) return; setPv(r); onPreview(previewFc(r, type === "confluence" ? tribs ?? [] : [])); })
        .catch((e) => live && setPv({ ok: false, why: String(e) }))
        .finally(() => live && setPvBusy(false));
    }, 350);
    return () => { live = false; window.clearTimeout(t); };
  }, [draftKey, tribs]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { onPick(null); onPreview(null); }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  /** a map click for the draft's type: a point, a tributary's mouth, a lake, an area polygon */
  function pickOnMap() {
    if (picking) { onPick(null); return; }
    setMsg("");
    onPick(async (ll) => {
      onPick(null);
      if (!draft) return;
      if (type === "point" || type === "border") { set({ coord: ll }); return; }
      const kind = type === "confluence" ? "tributary" : type === "lake" ? "lake" : "area";
      const stillThis = looks.ask();
      try {
        const r = await api.dfoSplitPick(id, kind, ll, draft.on_item);
        if (!stillThis()) return;
        if (!r.ok) { setMsg(r.why ?? "nothing there"); return; }
        if (kind === "area") {
          if (r.hits.length === 1) pickArea(r.hits[0]); else setAreaHits(r.hits);
          return;
        }
        const h = r.hits[0];
        set({ item_id: h.id, name: h.name });
      } catch (e) { if (stillThis()) setMsg(String(e)); }
    });
  }
  function pickArea(h: SplitPick["hits"][number]) {
    setAreaHits([]);
    set({ area: h.name, area_layer: h.layer ?? null, area_field: null,
          name: draft?.name || `${h.name} boundary` });
  }

  async function addOffsets(base: NewSplit): Promise<boolean> {
    const offs = [Number(up) > 0 ? Number(up) : 0, Number(down) > 0 ? -Number(down) : 0].filter((x) => x);
    if (!offs.length) { setSaid({ ok: false, why: "give the metres upstream and / or downstream of the reference" }); return false; }
    const { value } = current();
    const taken = [...value.map((v) => v.ref), ...shared.map((p) => p.id)];
    const add: NewSplit[] = [];
    for (const off of offs) {
      const nm = (base.name || "").trim() || anchorWords(base);
      const cut: NewSplit = { ...base, ref: "draft", amends: null, offset_m: off,
        name: `${nm} (${Math.abs(off)} m ${off > 0 ? "upstream" : "downstream"})` };
      // T355: the REAL id it lands under, from the server (placed beside this mark's other cuts)
      const real = (await api.dfoSplitPreview(id, cut, [...value, ...add])).split_id;
      const ref = real || newRef([...taken, ...add.map((a) => a.ref)]);
      const ns: NewSplit = { ...cut, ref };
      const got = await api.dfoAnchor(id, ns);
      if (!got.ok) { setSaid(got); return false; }
      onChecked(ref, got);
      add.push(ns);
    }
    onChange((cur) => [...cur, ...add]);
    onCuts(add.map((a) => a.ref));
    setAsRef(false); setUp(""); setDown("");
    reset();
    return true;
  }

  /** -> true when the cut is in the mark (or was already), false when it was refused */
  async function commit(): Promise<boolean> {
    if (!draft) return true;
    setBusy(true);
    const { value, checks } = current();
    try {
      const base: NewSplit = { ...draft, name: (draft.name || "").trim() || null };
      if (asRef && canOffset && !editing) return await addOffsets(base);
      const inMark = editing ? value.find((n) => n.ref === editing) : undefined;
      // T355: the REAL id (the preview's, from the server) — a local key only if the server gave none
      const real = editing ? null : (pv?.split_id ?? (await api.dfoSplitPreview(id, { ...base, ref: "draft" }, value)).split_id);
      const ref = editing ?? real ?? newRef([...value.map((v) => v.ref), ...shared.map((p) => p.id)]);
      const ns: NewSplit = { ...base, ref };
      // the check the save runs (`dfo.check_anchor`): the mark's stamp
      const got = await api.dfoAnchor(id, ns);
      setSaid(got);
      if (!got.ok) return false;
      if (editing) {
        onChecked(ref, got);
        onChange((cur) => (cur.some((n) => n.ref === ref) ? cur.map((n) => (n.ref === ref ? ns : n)) : [...cur, ns]));
        setReusedWords(inMark ? `${ref} changed` : `${ref} edited — the edit rides in this mark and replaces the proposal (Save extent / Record mark)`);
        reset();
        return true;
      }
      // the same cut as one already in this mark (same blk within 10 m)
      const mine = value.find((n) => checks[n.ref]?.blk === got.blk && checks[n.ref]?.measure != null
        && got.measure != null && typeOf(n.anchor) === typeOf(ns.anchor)
        && Math.abs((checks[n.ref].measure as number) - got.measure) <= SAME_CUT_M);
      if (mine) { setReusedWords(`already proposed — reused (${mine.ref})`); reset(); return true; }
      // ... or one another mark proposed
      const dup = typeOf(ns.anchor) === "point" ? sameCut(shared, got) : undefined;
      if (dup) {
        onChange((cur) => [...cur, asNewSplit(dup, quote)]);
        setReusedWords(`already proposed — reused (${dup.id}: ${proposedWords(dup)})`);
        reset();
        return true;
      }
      onChecked(ref, got);
      onChange((cur) => [...cur, ns]);
      setReusedWords("");
      reset();
      return true;
    } catch (e) {
      setSaid({ ok: false, why: String(e) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const layers = Object.keys(anchors?.area_layers ?? {});
  const typeHint = TYPES.find((t) => t.v === type)?.hint;
  return (
    <div className="section extent-fix" data-testid="dfo-new-splits">
      <div className="fix-row"><strong>New cuts</strong>
        <span className="dim">only for a cut DFO names that the map does not have</span></div>
      {value.map((n) => (
        <div key={n.ref} className="fix-row" data-testid={`dfo-split-${n.ref}`}>
          <span className="chip-tag new">{n.ref}</span>
          <span>{anchorWords(n)}</span>
          <ConfChip c={n.confidence ?? defaultConfidence(n.anchor)} />
          {n.amends && <span className="chip-tag" title="replaces the proposed cut at that anchor">edit of {anchorWords(n.amends)}</span>}
          {checks[n.ref] && <span className="dim">→ {checks[n.ref].words}{checks[n.ref].blk ? ` · blk ${checks[n.ref].blk} @ ${checks[n.ref].measure?.toFixed(0)} m` : ""}</span>}
          {checks[n.ref]?.nearest && <span className={checks[n.ref].nearest!.near ? "warn-text" : "dim"} data-testid={`dfo-split-nearest-${n.ref}`}>
            {" "}· nearest existing cut: “{checks[n.ref].nearest!.label}”, {checks[n.ref].nearest!.metres.toLocaleString()} m away
            {checks[n.ref].nearest!.near ? " — that close, use the existing cut instead of a new one" : ""}</span>}
          {checks[n.ref]?.nearest?.near && (
            <button type="button" className="btn small" data-testid={`dfo-use-existing-${n.ref}`}
              title="replace this new cut by the existing one in the extent below"
              onClick={() => onUseExisting(n.ref, checks[n.ref].nearest!.split_id)}>use it</button>)}
          {offsettable.includes(n.anchor)
            ? <OffsetInput value={n.offset_m ?? null} onSet={(v) => onOffset(n.ref, v)} />
            : <span className="dim" title="the build cuts it where it is">no offset</span>}
          <button type="button" className="btn small" data-testid={`dfo-edit-${n.ref}`} onClick={() => edit(n, null)}>edit</button>
          <button type="button" className="btn small" onClick={() => onChange((cur) => cur.filter((x) => x.ref !== n.ref))}>remove</button>
        </div>
      ))}
      {shared.length > 0 && (
        <div data-testid="dfo-proposed">
          <div className="fix-row"><span className="k">already proposed</span>
            <span className="dim">on this river, by any mark — amber on the map; pick one as a point in the extent below, or edit it in place</span></div>
          {shared.map((p) => (
            <div key={p.id} className="fix-row" data-testid={`dfo-proposed-${p.id}`}>
              <span className="chip-tag new">{p.id}</span>
              <span>{proposedWords(p)}</span>
              <span className="dim" title={p.marks.map((m) => `${m.target} (${m.reviewer})`).join("\n")}>
                {p.marks[0]?.target.split(":").slice(1).join(":")}{p.n_marks > 1 ? ` +${p.n_marks - 1}` : ""}</span>
              <button type="button" className="btn small" onClick={() => onChange((cur) => [...cur, asNewSplit(p, quote)])}>
                this location needs it too</button>
              <button type="button" className="btn small" data-testid={`dfo-proposed-edit-${p.id}`}
                title="change its type, anchor or offset — recorded in this mark, it replaces the proposal (same id)"
                onClick={() => edit(asNewSplit(p, quote), asNewSplit(p, quote))}>edit</button>
            </div>
          ))}
        </div>
      )}
      {reusedWords && <div className="fix-row notice" data-testid="dfo-reused">{reusedWords}</div>}

      <div className="fix-row" data-testid="dfo-split-types">
        <span className="k">{editing ? `edit ${editing}` : "+ add a split"}</span>
        {TYPES.map((t) => (
          <button key={t.v} type="button" className={`ans trib-call${type === t.v ? " on" : ""}`} title={t.hint}
            aria-pressed={type === t.v} data-testid={`dfo-type-${t.v}`} disabled={!items.length}
            onClick={() => { if (!draft) { start(t.v); return; } otherDraft(); setDraft(retype(draft, t.v, offsettable)); }}>{t.words}</button>
        ))}
        {draft && <button type="button" className="btn small" onClick={reset}>cancel</button>}
      </div>

      {draft && (
        <div className="fix-split-draft" data-testid="dfo-split-draft">
          <div className="fix-row dim">{typeHint}{editing && !value.some((n) => n.ref === editing)
            ? ` · editing the proposal ${editing}: the edit rides in this mark and replaces it (same id)` : ""}</div>
          {items.length > 1 && (
            <div className="fix-row"><span className="k">on</span>
              <select aria-label="the water it cuts" value={draft.on_item ?? ""} onChange={(e) => set({ on_item: e.target.value })}>
                {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select></div>
          )}
          {type === "point" && (
            <div className="fix-row"><span className="k">it is a</span>
              {POINT_KINDS.map((k) => (
                <button key={k.v} type="button" className={`ans trib-call${draft.anchor === k.v ? " on" : ""}`}
                  aria-pressed={draft.anchor === k.v} data-testid={`dfo-anchor-${k.v}`}
                  onClick={() => set({ anchor: k.v })}>{k.words}</button>
              ))}
            </div>
          )}
          {type === "lake" && (
            <div className="fix-row"><span className="k">the lake's</span>
              {LAKE_EDGES.map((k) => (
                <button key={k.v} type="button" className={`ans trib-call${draft.anchor === k.v ? " on" : ""}`}
                  aria-pressed={draft.anchor === k.v} data-testid={`dfo-anchor-${k.v}`}
                  onClick={() => set({ anchor: k.v })}>{k.words}</button>
              ))}
              {!!draft.offset_m && <span className="dim">with an offset the build measures from the end it runs away from
                (upstream: the inlet, downstream: the outlet)</span>}
            </div>
          )}
          {type === "split" && (
            <div className="fix-row"><span className="k">existing split</span><code>{draft.split_id}</code></div>
          )}
          {type !== "split" && (
            <div className="fix-row">
              <button type="button" className={`btn small${picking ? " primary" : ""}`} data-testid="dfo-pick"
                onClick={pickOnMap}>
                {picking ? "click the map… (cancel)" : type === "point" ? "click the river"
                  : type === "border" ? "click the crossing (optional)" : type === "confluence" ? "click the mouth"
                  : type === "lake" ? "click the lake" : "click the area"}</button>
              {(type === "point" || type === "border") && draft.coord &&
                <span className="dim">{draft.coord[1].toFixed(5)}, {draft.coord[0].toFixed(5)}</span>}
              {type === "confluence" && (
                <Autocomplete label="tributary" testid="dfo-tributary" minChars={0}
                  value={draft.name ?? ""} placeholder={tribs === null ? "loading tributaries…" : `type a tributary (${tribs.length})`}
                  fetch={async (q) => tribChoices(tribs ?? [], q)}
                  onPick={(c) => set({ item_id: c.key, name: c.label })} />
              )}
              {type === "lake" && (
                <Autocomplete label="lake" testid="dfo-lake" value={draft.name ?? ""} placeholder="or type the lake…"
                  minChars={2}
                  fetch={async (q) => (await api.searchItems(q, "lake")).slice(0, 15)
                    .map((h) => ({ key: h.id, label: h.name, sub: `MU ${h.mus.join(", ")} · ${h.id}` }))}
                  onPick={(c) => set({ item_id: c.key, name: c.label })} />
              )}
              {(type === "confluence" || type === "lake") && (draft.item_id || draft.name) &&
                <span className="fix-chosen">→ {draft.name ?? draft.item_id} <span className="dim">{draft.item_id}</span></span>}
            </div>
          )}
          {type === "area_boundary" && (
            <>
              {areaHits.length > 0 && (
                <div className="fix-row"><span className="k">the click is in</span>
                  {areaHits.map((h) => (
                    <button key={`${h.layer}:${h.name}`} type="button" className="btn small" onClick={() => pickArea(h)}>
                      {h.name} <span className="dim">{h.layer}</span></button>
                  ))}</div>
              )}
              <div className="fix-row">
                <span className="k">layer</span>
                <select aria-label="area layer" data-testid="dfo-area-layer" value={draft.area_layer ?? "provincial_parks"}
                  onChange={(e) => set({ area_layer: e.target.value, area_field: null })}>
                  {layers.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
                <span className="k">{draft.area_field || anchors?.area_layers[draft.area_layer ?? "provincial_parks"]}</span>
                <Autocomplete label="area name" testid="dfo-area-name" value={draft.area ?? ""}
                  placeholder="type the polygon's name…"
                  fetch={async (q) => (await api.dfoAreaNames(id, draft.area_layer ?? "provincial_parks", q, draft.on_item))
                    .map((a) => ({ key: a.name, label: a.name, sub: a.distance_km != null ? `${a.distance_km} km` : a.layer }))}
                  onText={(t) => set({ area: t || null })}
                  onPick={(c) => set({ area: c.key, area_field: null, name: draft.name || `${c.key} boundary` })} />
              </div>
              <div className="fix-row">
                <span className="k">end</span>
                {([[null, "both"], ["upstream", "where it enters"], ["downstream", "where it leaves"]] as [NewSplit["area_end"], string][]).map(([v, w]) => (
                  <button key={w} type="button" className={`ans trib-call${(draft.area_end ?? null) === v ? " on" : ""}`}
                    aria-pressed={(draft.area_end ?? null) === v} onClick={() => set({ area_end: v })}>{w}</button>
                ))}
                <label className="check" title="also cut every stream of the water's watershed-code subtree where it crosses (needs the water named by WSC)">
                  <input type="checkbox" checked={!!draft.wsc_descendants}
                    onChange={(e) => set({ wsc_descendants: e.target.checked || null })} /> its WSC subtree too</label>
                <span className="k">leave uncut (gnis)</span>
                <input className="fix-text" style={{ width: 140 }} aria-label="exclude gnis" placeholder="17209, …"
                  value={(draft.exclude_gnis ?? []).join(", ")}
                  onChange={(e) => { const g = e.target.value.split(/[ ,]+/).filter((x) => /^\d+$/.test(x));
                                     set({ exclude_gnis: g.length ? g : null }); }} />
              </div>
            </>
          )}
          <div className="fix-row">
            <span className="k">name</span>
            <input className="fix-text" aria-label="split name" value={draft.name ?? ""}
              onChange={(e) => set({ name: e.target.value || null,
                ...(type === "confluence" || type === "lake" ? { item_id: null } : {}) })} />
            <span className="k">offset</span>
            {canOffset ? (
              <>
                <input className="fix-num" type="number" step={10} style={{ width: 80 }} aria-label="offset" data-testid="dfo-draft-offset"
                  value={draft.offset_m ?? ""} disabled={asRef}
                  onChange={(e) => set({ offset_m: e.target.value === "" ? null : Number(e.target.value) || null })} />
                <span className="dim">m (+ upstream, − downstream)</span>
                {!editing && (
                  <label className="check" title="the anchor is the named feature itself (a weir, a bridge); the cuts are measured along the river from it">
                    <input type="checkbox" checked={asRef} data-testid="dfo-as-reference"
                      onChange={(e) => setAsRef(e.target.checked)} /> two cuts off it</label>
                )}
                {asRef && <>
                  <input className="fix-num" type="number" min={0} step={10} placeholder="m up" aria-label="metres upstream"
                    data-testid="dfo-offset-up" value={up} onChange={(e) => setUp(e.target.value)} style={{ width: 70 }} />
                  <span className="dim">up</span>
                  <input className="fix-num" type="number" min={0} step={10} placeholder="m down" aria-label="metres downstream"
                    data-testid="dfo-offset-down" value={down} onChange={(e) => setDown(e.target.value)} style={{ width: 70 }} />
                  <span className="dim">down</span>
                </>}
              </>
            ) : (
              <span className="dim" data-testid="dfo-no-offset">none — the build cannot offset {type === "border" ? "the border" : "an area boundary"} (it cuts where the water crosses it)</span>
            )}
          </div>
          <div className="fix-row">
            <span className="k">extent is</span>
            {([[null, "—"], ["upstream", "upstream"], ["downstream", "downstream"]] as [NewSplit["side"], string][]).map(([v, w]) => (
              <button key={w} type="button" className={`ans trib-call${(draft.side ?? null) === v ? " on" : ""}`}
                aria-pressed={(draft.side ?? null) === v} onClick={() => set({ side: v })}>{w}</button>
            ))}
            <span className="k">confidence</span>
            {CONFIDENCES.map((c) => (
              <button key={c} type="button" className={`ans trib-call${(draft.confidence ?? defaultConfidence(draft.anchor)) === c ? " on" : ""}`}
                aria-pressed={(draft.confidence ?? defaultConfidence(draft.anchor)) === c} data-testid={`dfo-confidence-${c}`}
                title="how sure you are of where this cut stands — medium by default for a point you placed"
                onClick={() => set({ confidence: c })}>{c}</button>
            ))}
          </div>
          <div className="fix-row" data-testid="dfo-split-id">
            <span className="k">split id</span>
            <code>{editing ?? pv?.split_id ?? "—"}</code>
            <span className="dim">{editing ? "kept" : "the splits.json id it lands under"}</span>
          </div>
          <div className="fix-row" data-testid="dfo-split-preview">
            <span className="k">preview</span>
            {!draftReady(draft) ? <span className="dim">{type === "point" ? "click the river" : type === "area_boundary"
              ? "name the area (or click it)" : "pick the " + (type === "confluence" ? "tributary" : "lake")}</span>
              : pvBusy ? <span className="dim">the build is resolving it…</span>
              : pv?.ok ? <span data-testid="dfo-split-preview-ok"><strong>{pv.words}</strong>
                  {(pv.cuts ?? []).some((c) => c.concern) && <span className="warn-text"> · {(pv.cuts ?? []).map((c) => c.concern).filter(Boolean).join("; ")}</span>}
                  <span className="dim"> · orange on the map{(pv.notes ?? []).length ? ` · ${(pv.notes ?? []).join("; ")}` : ""}</span></span>
              : pv ? <span className="warn-text" data-testid="dfo-split-preview-refused">the build cuts nothing: {pv.why}</span> : null}
          </div>
          <div className="fix-row">
            <button type="button" className="btn small primary" disabled={busy || !draftReady(draft)}
              data-testid="dfo-add-split" onClick={() => { setBusy(true); void inTurn(commit); }}>
              {busy ? "checking…" : editing ? "save the edit" : asRef ? "add the offset cuts" : "add"}</button>
            {msg && <span className="warn-text">{msg}</span>}
          </div>
        </div>
      )}
      {said && !said.ok && <div className="fix-row warn-text" data-testid="dfo-anchor-refused">not added: {said.why}</div>}
    </div>
  );
}

/** a new cut's offset along the river, edited in place: + metres upstream, - downstream of its reference */
function OffsetInput({ value, onSet }: { value: number | null; onSet: (v: number | null) => Promise<boolean> }) {
  const [v, setV] = useState(value == null ? "" : String(value));
  useEffect(() => { setV(value == null ? "" : String(value)); }, [value]);
  const commit = () => {
    const n = v.trim() === "" ? null : Number(v);
    if (n !== null && !Number.isFinite(n)) return;
    if ((n || null) === (value || null)) return;
    // T1719: refused, the box goes back to what the cut has (unless he typed on): the save and the box agree
    void onSet(n || null).then((ok) => { if (!ok) setV((now) => (now === v ? value == null ? "" : String(value) : now)); });
  };
  return (
    <label className="dim" title="offset along the river from the reference: + upstream, - downstream (m)">
      offset <input type="number" step={10} className="fix-num" style={{ width: 70 }} value={v}
        data-testid="dfo-offset" onChange={(e) => setV(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); }} /> m
    </label>
  );
}

const refKey = (c: [number, number]) => `${c[0].toFixed(6)},${c[1].toFixed(6)}`;

/** THE EDITABLE POINTS (owner 2026-11-02): each new cut where it lands (`cut:<ref>`), and the reference
 *  each offset cut is measured from (`ref:<lon,lat>`, shared by the cuts off one reference). Pure. */
export function editPointsOf(splits: NewSplit[], checks: Record<string, AnchorCheck>): EditPoint[] {
  const out: EditPoint[] = [];
  const refs = new Map<string, EditPoint>();
  for (const n of splits) {
    const c = checks[n.ref];
    const at = (c?.coord ?? n.coord) as [number, number] | null | undefined;
    if (at) out.push({ id: `cut:${n.ref}`, coord: at, kind: "cut",
      label: `NEW ${n.ref}${n.offset_m ? ` (${n.offset_m > 0 ? "+" : ""}${n.offset_m} m)` : ""}${c?.approximate ? " · position approximate" : ""}` });
    const r = n.offset_m ? (c?.ref?.coord ?? n.coord) as [number, number] | null | undefined : null;
    if (r && n.coord && !refs.has(refKey(n.coord as [number, number]))) {
      refs.set(refKey(n.coord as [number, number]), { id: `ref:${refKey(n.coord as [number, number])}`, coord: r,
        kind: "reference", label: `reference${n.name ? `: ${n.name.replace(/ \(.*\)$/, "")}` : ""}` });
    }
  }
  return [...refs.values(), ...out];
}

/** A DRAGGED POINT re-resolved by the server (`api.dfoAnchor`): a reference moves every cut made off it
 *  (their offsets kept); an offset cut keeps its reference and takes the new along-river distance as its
 *  offset (the drop snapped to the same blue line); a plain cut moves. -> the new splits and checks. */
export async function movedSplits(id: string, pid: string, ll: [number, number], splits: NewSplit[],
                                  checks: Record<string, AnchorCheck>):
    Promise<{ splits: NewSplit[]; checks: Record<string, AnchorCheck> }> {
  const out: Record<string, AnchorCheck> = {};
  if (pid.startsWith("ref:")) {
    const key = pid.slice(4);
    const next: NewSplit[] = [];
    for (const n of splits) {
      if (n.offset_m && n.coord && refKey(n.coord as [number, number]) === key) {
        const ns = { ...n, coord: ll };
        const got = await api.dfoAnchor(id, ns);
        if (!got.ok) throw new Error(`${n.ref}: ${got.why}`);
        out[n.ref] = got;
        next.push(ns);
      } else next.push(n);
    }
    return { splits: next, checks: out };
  }
  const ref = pid.slice(4);
  const n = splits.find((x) => x.ref === ref);
  if (!n) return { splits, checks: out };
  if (n.offset_m && checks[ref]?.ref) {
    const r = checks[ref].ref!;
    const at = await api.dfoAnchor(id, { ...n, coord: ll, offset_m: null });
    if (!at.ok) throw new Error(`${ref}: ${at.why}`);
    if (at.blk !== r.blk) throw new Error(`${ref}: dropped on another blue line than its reference — drag it along the river`);
    const off = Math.round((at.measure ?? 0) - r.measure);
    if (!off) throw new Error(`${ref}: dropped on its reference — an offset cut is off it`);
    const ns = { ...n, offset_m: off,
      name: (n.name ?? "").replace(/ \(\d+(\.\d+)? m (upstream|downstream)\)$/, "") + ` (${Math.abs(off)} m ${off > 0 ? "upstream" : "downstream"})` };
    const got = await api.dfoAnchor(id, ns);
    if (!got.ok) throw new Error(`${ref}: ${got.why}`);
    out[ref] = got;
    return { splits: splits.map((x) => (x.ref === ref ? ns : x)), checks: out };
  }
  const ns = { ...n, coord: ll };
  const got = await api.dfoAnchor(id, ns);
  if (!got.ok) throw new Error(`${ref}: ${got.why}`);
  out[ref] = got;
  return { splits: splits.map((x) => (x.ref === ref ? ns : x)), checks: out };
}
