// T525: what a DFO mark does to the place's curated extent — run by `node --test` (Node strips the types), from
// pipeline/tests/test_review_dfo.py. Real places: Morice Lake (whole, its tributaries from the DFO title) and the
// Cowichan from 66 Mile Trestle (between two cuts).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addPiece, betweenCuts, dropPiece, effectOf, heldBy, incompletePieces, markBody, newCutsOf, offerProposal, oneProposal, placeAnswer, previewOf,
  proposesCuts, saveWords, statusLine, tribWords, withPiece,
} from "../src/dfoExtent.ts";
import { cutNamer, extentParts, fixParts, otherWaters, partsText, piecesParts } from "../src/extentWords.ts";
import type { DfoExtentNow, ExtentFix } from "../src/types.ts";

const between = (a: string, b: string, trib: boolean | null = null): ExtentFix => ({
  scope: "entry", op: "between", items: ["gnis:12227"], tributaries: trib,
  points: [{ kind: "split", split_id: a }, { kind: "split", split_id: b }] });
const COWICHAN = between("cowichan_river__cnr_trestle", "cowichan_river__white_triangle_boundary_sign_loc");
const GREENDALE = between("cowichan_river__cnr_trestle", "cowichan_river__greendale_trestle");
const SUMAS: ExtentFix = { scope: "entry", op: "downstream_of", items: ["gnis:26216"], tributaries: null,
                           points: [{ kind: "split", split_id: "sumas_river__barrow_town_pump_station" }] };
const now = (pieces: ExtentFix[]): DfoExtentNow => ({
  pieces, cannot_change: [], tributaries: null,
  seen: { extents: [{ op: "between", splits: ["cowichan_river__cnr_trestle", "cowichan_river__white_triangle_boundary_sign_loc"],
                      item_id: "gnis:12227" }], tributaries: null } });
const base = { target: "1:cowichan-river:from-66-mile-trestle-downstream-to", answers: { T: "y", R: "y" } as const,
               problem: "", note: "", reviewer: "dawson", seconds: 3, carried: [] };

test("the effect a change has on the extent now: keep, replace, add a piece", () => {
  assert.equal(effectOf([COWICHAN], [COWICHAN]), "keep");
  assert.equal(effectOf([COWICHAN], [{ ...COWICHAN, items: ["gnis:12227"] }]), "keep");
  assert.equal(effectOf([COWICHAN], [GREENDALE]), "replace");
  assert.equal(effectOf([COWICHAN], [COWICHAN, SUMAS]), "add");
  assert.equal(effectOf([COWICHAN, SUMAS], [SUMAS, COWICHAN]), "keep", "a union has no order");
  assert.equal(effectOf([COWICHAN, SUMAS], [COWICHAN]), "replace", "dropping a piece replaces");
  assert.equal(effectOf([COWICHAN], [{ ...COWICHAN, tributaries: true }]), "replace", "a tributary call is a change");
  assert.equal(effectOf([], [GREENDALE]), "replace", "setting an extent where there is none");
  assert.equal(effectOf([COWICHAN], []), "keep", "no pieces change nothing");
});

test("pieces are added, replaced and dropped; a new piece takes the place's call (T524 review)", () => {
  assert.deepEqual(withPiece([COWICHAN], 0, GREENDALE), [GREENDALE]);
  assert.deepEqual(withPiece([COWICHAN], 1, SUMAS), [COWICHAN, SUMAS]);
  assert.deepEqual(dropPiece([COWICHAN, SUMAS], 0), [SUMAS]);
  const off = { ...COWICHAN, tributaries: false };
  assert.equal(addPiece([off], true)[1].tributaries, false, "piece 1 switched off: the new piece follows it");
  assert.equal(addPiece([], true)[0].tributaries, true);
  assert.deepEqual(addPiece([COWICHAN], null)[1], { scope: "entry", op: "downstream_of", points: [], items: [],
                                                     tributaries: null });
});

test("a piece's preview is the piece alone, or the place's union with it", () => {
  assert.deepEqual(previewOf([COWICHAN], 0, GREENDALE), GREENDALE);
  assert.deepEqual(previewOf([COWICHAN, SUMAS], 1, { ...SUMAS, op: "upstream_of" }), [COWICHAN, { ...SUMAS, op: "upstream_of" }]);
  assert.deepEqual(previewOf([COWICHAN], 1, SUMAS), [COWICHAN, SUMAS], "a new piece previews with the union");
});

test("keep, not sure and wrong never carry a fix; every mark names the extent it was made on", () => {
  for (const call of ["keep", "unsure", "wrong"] as const) {
    const body = markBody({ ...base, call, fixes: [GREENDALE], now: now([COWICHAN]) });
    assert.equal(body.extent_fix, undefined, call);
    assert.equal(body.new_splits, undefined, call);
    assert.deepEqual(body.extent_before, now([COWICHAN]).seen, call);
    assert.equal(body.answers.P, placeAnswer(call, false));
  }
  assert.deepEqual(markBody({ ...base, call: "keep", fixes: [COWICHAN], now: now([COWICHAN]) }).answers,
                   { T: "y", R: "y", P: "y" });
});

test("a change carries its pieces only when it changes the extent", () => {
  const same = markBody({ ...base, call: "change", fixes: [COWICHAN], now: now([COWICHAN]) });
  assert.equal(same.extent_fix, undefined);
  const moved = markBody({ ...base, call: "change", fixes: [GREENDALE], now: now([COWICHAN]) });
  assert.deepEqual(moved.extent_fix, [GREENDALE]);
  assert.equal(moved.answers.P, "y", "existing cuts: the extent is set (T210)");
  const cut = { ...GREENDALE, points: [GREENDALE.points[0], { kind: "new" as const, split_id: "n1" }] };
  const carried = [{ ref: "n1", anchor: "bridge" as const, name: "Greendale Trestle" }];
  const withCut = markBody({ ...base, call: "change", fixes: [cut], carried, now: now([COWICHAN]) });
  assert.equal(withCut.answers.P, "?", "a cut still to build");
  assert.deepEqual(withCut.new_splits, carried);
  const deferred = markBody({ ...base, call: "change", fixes: [GREENDALE], now: now([COWICHAN]), defer: true,
                              note: "later" });
  assert.equal(deferred.extent_fix, undefined);
  assert.equal(deferred.verdict, "deferred");
  assert.deepEqual(deferred.answers, { T: "y", R: "y" });
  // T742: one place per mark — a DFO mark never names several targets
  const one = markBody({ ...base, call: "keep", fixes: [], now: now([COWICHAN]) });
  assert.equal(one.targets, undefined);
  assert.equal((one as Record<string, unknown>).members, undefined);
});

test("the save is held, in words, until it can be made", () => {
  const ok = { call: "keep" as const, answers: { T: "y", R: "y" } as const, problem: "", note: "", effect: "keep" as const,
               cuts: false, cannotChange: [], extents: 1, incomplete: [] as string[] };
  assert.equal(heldBy(ok), "");
  assert.match(heldBy({ ...ok, answers: { T: "y" } }), /answer T and R/);
  assert.match(heldBy({ ...ok, call: null }), /pick your call/);
  assert.match(heldBy({ ...ok, extents: 0 }), /no extent to keep/);
  assert.match(heldBy({ ...ok, call: "change" }), /is the extent now/);
  assert.equal(heldBy({ ...ok, call: "change", cuts: true }), "", "proposing a cut alone is a change");
  assert.match(heldBy({ ...ok, call: "change", effect: "replace", cannotChange: ["holds within_area"] }), /cannot be changed/);
  assert.match(heldBy({ ...ok, call: "change", effect: "add", incomplete: ["piece 2 (downstream of): 1 of its 1 point not picked"] }),
               /finish your change first — piece 2 \(downstream of\): 1 of its 1 point not picked/);
  assert.match(heldBy({ ...ok, call: "wrong" }), /problem/);
  assert.equal(heldBy({ ...ok, call: "wrong", problem: "wrong extent", note: "ends at Greendale" }), "");
});

test("the save button says what it does", () => {
  assert.equal(saveWords("keep", "keep"), "Save: keep extent");
  assert.equal(saveWords("change", "keep"), "Save: keep extent");
  assert.equal(saveWords("change", "replace"), "Save: replace extent");
  assert.equal(saveWords("change", "add"), "Save: add a piece");
  assert.equal(saveWords("unsure", "keep"), "Save: not sure (keeps the extent)");
  assert.equal(saveWords("wrong", "keep"), "Save: wrong (keeps the extent)");
  assert.ok(proposesCuts([], [{ ref: "n1", anchor: "bridge" }]));
  assert.ok(!proposesCuts([COWICHAN], []));
});

test("a reach line never reads as excluding the tributaries it walks", () => {
  assert.equal(tribWords(true, false), " (with tributaries — not drawn; tick Show tributaries to draw)");
  assert.equal(tribWords(true, true), " (with tributaries)");
  assert.equal(tribWords(false, false), " (no tributaries)");
  assert.equal(tribWords(undefined, false), "");
});

// the server's own op table (`marks.OP_POINTS`), as GET /api/extent-fix/ops serves it
const OPS = { whole: 0, upstream_of: 1, downstream_of: 1, between: 2, within: 0, rest: 0, steelhead_waters: 0 };

test("a piece half made is named, with what it lacks (owner 11-09: the Chilliwack shot saved an empty piece)", () => {
  assert.deepEqual(incompletePieces([COWICHAN, SUMAS], OPS), []);
  const empty: ExtentFix = { scope: "entry", op: "downstream_of", points: [], items: [], tributaries: null };
  assert.deepEqual(incompletePieces([COWICHAN, empty], OPS), ["piece 2 (downstream of): 1 of its 1 point not picked"]);
  const half = { ...COWICHAN, points: [COWICHAN.points[0], { kind: "split" as const }] };
  assert.deepEqual(incompletePieces([half], OPS), ["piece 1 (between): 1 of its 2 points not picked"]);
  assert.deepEqual(incompletePieces([{ ...empty, op: "within" }], OPS), ["piece 1 (within an area): its area not picked"]);
  assert.deepEqual(incompletePieces([{ ...empty, points: [{ kind: "coord" }] }], OPS),
                   ["piece 1 (downstream of): 1 of its 1 point not picked"]);
  assert.deepEqual(incompletePieces([{ ...empty, points: [{ kind: "confluence", name: "Slesse Creek" }] }], OPS), []);
});

test("an extent reads by its cuts' labels; a cut with no label is its own part, never a bare id", () => {
  const label = (id: string) => ({ cowichan_river__cnr_trestle: "CNR Mile 66 Trestle" } as Record<string, string>)[id] ?? null;
  const item = (id: string) => (id === "gnis:12227" ? "Cowichan River" : id);
  const ex = { op: "between", splits: ["cowichan_river__cnr_trestle", "cowichan_river__nowhere"], item_id: "gnis:12227" };
  const parts = extentParts(ex, label, item);
  assert.deepEqual(parts, ["between", " ", "CNR Mile 66 Trestle", " and ", { cut: "cowichan_river__nowhere" },
                           " · on Cowichan River"]);
  assert.equal(partsText(parts), "between CNR Mile 66 Trestle and [cut cowichan_river__nowhere has no label] · on Cowichan River");
  assert.equal(partsText(piecesParts([COWICHAN, SUMAS], (f) => fixParts(f, label, item))),
               "piece 1: between CNR Mile 66 Trestle and [cut cowichan_river__white_triangle_boundary_sign_loc has no label]"
               + " · on Cowichan River · tributaries as the place has them + piece 2: downstream of"
               + " [cut sumas_river__barrow_town_pump_station has no label] · on gnis:26216 · tributaries as the place has them");
});

test("a water ticked beyond the place's own reads by its registry name; one with no name is said (the Forks' Bulkley)", () => {
  assert.deepEqual(otherWaters(["gnis:14918", "gnis:2195", "gnis:9"], ["gnis:14918"], { "gnis:2195": "Bulkley River" }),
                   [{ id: "gnis:2195", name: "Bulkley River" }, { id: "gnis:9", name: null }]);
  assert.deepEqual(otherWaters(["gnis:14918"], ["gnis:14918"], {}), []);
});

test("the editor names a cut from every source a screen has, and says 'no label' only when none has it", () => {
  const name = cutNamer({ a: "the curated label" }, { b: "picked by search" }, { a: "MAP: a", c: "MAP: c" });
  assert.equal(name("a"), "the curated label");
  assert.equal(name("b"), "picked by search");
  assert.equal(name("c"), "MAP: c");
  assert.equal(name("z"), "z (no label)");
});

// T525 round 3: one proposal per place, one status line after a save
test("one proposal: the fix proposal wins over the suggestion; never offered when it is the extent now or already saved", () => {
  assert.deepEqual(oneProposal("fix", "sugg"), { from: "fix", s: "fix" });
  assert.deepEqual(oneProposal(null, "sugg"), { from: "suggestion", s: "sugg" });
  assert.equal(oneProposal(null, undefined), null);
  assert.equal(offerProposal([COWICHAN], [COWICHAN], null), false, "the proposal is the extent now");
  assert.equal(offerProposal([COWICHAN], [GREENDALE], null), true);
  assert.equal(offerProposal([COWICHAN], [GREENDALE], [GREENDALE]), false, "what the owner saved, waiting to land");
  assert.equal(offerProposal([COWICHAN], [GREENDALE], [COWICHAN, SUMAS]), false, "any save waiting to land is the answer");
  assert.equal(offerProposal([COWICHAN], [GREENDALE], []), true);
  assert.equal(offerProposal([COWICHAN], [], null), false);
});

const BARROW: ExtentFix = { ...SUMAS, points: [{ kind: "new", split_id: "sumas_river__barrow_town_pump_station" }] };
const line = (over: Partial<Parameters<typeof statusLine>[0]>) => statusLine({
  saved: { state: "landed", date: "2026-11-09", verdict: "verified" }, outcome: null, saving: false, stale: false,
  nowText: "downstream of Slesse line", cutName: (c) => (c === "sumas_river__barrow_town_pump_station" ? "Barrow Town Pump Station" : c),
  ...over });

test("the status line says what the last save did, in plain words", () => {
  assert.equal(line({ saved: null }), null, "no save, no line");
  assert.deepEqual(line({ saving: true }), { tone: "wait", text: "Saving…" });
  assert.deepEqual(line({ outcome: { state: "saving" } }), { tone: "wait", text: "Saving…" });
  assert.deepEqual(line({ outcome: { state: "refused", why: "the place moved since you looked" } }),
                   { tone: "bad", text: "Refused: the place moved since you looked" });
  assert.equal(line({})!.text, "Saved 2026-11-09. The extent now: downstream of Slesse line.");
  assert.equal(line({ saved: { state: "landed", date: "2026-11-09", verdict: "unsure" } })!.text,
               "Saved 2026-11-09 as not sure. The extent now: downstream of Slesse line.");
  // Chilliwack / Sumas: saved, but the extent cannot change until the rebuild builds the new cut
  assert.deepEqual(line({ saved: { state: "waits_cut", date: "2026-11-09", verdict: "unsure",
                                   cuts: ["sumas_river__barrow_town_pump_station"] } }),
                   { tone: "wait", text: "Saved 2026-11-09. Takes effect after the next rebuild builds the new cut Barrow Town Pump Station." });
  assert.equal(line({ saved: { state: "not_landed", date: "2026-11-09", verdict: "verified" } })!.text,
               "Saved 2026-11-09, not applied yet. Its cuts are built now: it lands with the next DFO save.");
  assert.equal(line({ saved: { state: "deferred", date: "2026-11-09", verdict: "deferred" } })!.text,
               "Deferred 2026-11-09. Nothing changed.");
  assert.match(line({ stale: true })!.text, /changed since/);
  for (const s of ["landed", "waits_cut", "not_landed", "deferred"] as const) {
    const t = line({ saved: { state: s, date: "2026-11-09", verdict: "verified", cuts: ["sumas_river__barrow_town_pump_station"] } })!.text;
    assert.doesNotMatch(t, /sumas_river__|T\d{3}|binding|extent_fix/, `${s}: no ids or internals`);
  }
});

test("a change naming a cut not built yet says so before the save", () => {
  assert.deepEqual(newCutsOf([COWICHAN, BARROW]), ["sumas_river__barrow_town_pump_station"]);
  assert.deepEqual(newCutsOf([COWICHAN]), []);
});

test("inline, a draft that IS the extent now offers the confirm itself — never a button that is not on screen", async () => {
  const { inlineAction, CONFIRMED_AS_IS } = await import("../src/dfoExtent.ts");
  assert.deepEqual(inlineAction({ changes: true, extents: 1 }), { kind: "save", label: "Save this extent" });
  assert.deepEqual(inlineAction({ changes: false, extents: 1 }), { kind: "confirm", label: "Confirm it as it is (saves)" });
  assert.equal(inlineAction({ changes: false, extents: 0 }).kind, "none");
  assert.match(CONFIRMED_AS_IS, /confirmed as it is by the owner/);
});

test("a save's headline never says REPLACES beside none; no-call tributaries say what the place does", async () => {
  const { effectHead, tribsAsPlace, fixParts } = await import("../src/extentWords.ts");
  assert.equal(effectHead("replace", 0), "SETS this place's extent (it has none now)");
  assert.equal(effectHead("add", 0), "SETS this place's extent (it has none now)");
  assert.equal(effectHead("replace", 1), "REPLACES the extent now");
  assert.equal(effectHead("add", 1), "ADDS a piece to the extent now");
  assert.equal(effectHead("keep", 1), "Keeps the extent now.");
  assert.match(tribsAsPlace(false), /tributaries OFF/);
  assert.match(tribsAsPlace(true), /tributaries ON/);
  assert.equal(tribsAsPlace(null), "tributaries as the place has them");
  const f = { scope: "entry", op: "whole", points: [], items: [], tributaries: null } as never;
  const words = (w?: boolean | null) => fixParts(f, () => null, (i: string) => i, w).join("");
  assert.match(words(false), /tributaries OFF \(the place has no tributary call\)/);
  assert.match(words(undefined), /tributaries as the place has them/);
});

test("T590: a new cut within 200 m is swapped for the existing cut in every point that names it", async () => {
  const { useExistingCut } = await import("../src/dfoExtent.ts");
  const fixes = [
    { scope: "entry", op: "between", points: [{ kind: "new", split_id: "n1" }, { kind: "split", split_id: "keep_me" }], items: [], tributaries: null },
    { scope: "entry", op: "downstream_of", points: [{ kind: "new", split_id: "n1" }], items: [], tributaries: null },
    { scope: "entry", op: "upstream_of", points: [{ kind: "new", split_id: "n2" }], items: [], tributaries: null },
  ] as never as import("../src/types.ts").ExtentFix[];
  const got = useExistingCut(fixes, "n1", "existing_cut");
  assert.deepEqual(got[0].points.map((p) => [p.kind, p.split_id]), [["split", "existing_cut"], ["split", "keep_me"]]);
  assert.deepEqual(got[1].points.map((p) => [p.kind, p.split_id]), [["split", "existing_cut"]]);
  assert.deepEqual(got[2].points.map((p) => [p.kind, p.split_id]), [["new", "n2"]]);   // another new cut is left alone
});

const REST: ExtentFix = { scope: "entry", op: "rest", items: [], points: [], tributaries: null, siblings: ["a", "b"] };

test("a rest that leaves out other places, or is the rest of another stretch, is a change", () => {
  assert.equal(effectOf([REST], [{ ...REST, siblings: ["b", "a"] }]), "keep", "the places are a set");
  assert.equal(effectOf([REST], [{ ...REST, siblings: ["a", "b", "c"] }]), "replace", "one more place ticked");
  assert.equal(effectOf([REST], [{ ...REST, siblings: null }]), "replace", "a list is not every other live place");
  assert.equal(effectOf([{ ...REST, siblings: null }], [{ ...REST, siblings: undefined }]), "keep");
  assert.equal(effectOf([REST], [{ ...REST, bounds: "upstream_of", points: [{ kind: "split", split_id: "x" }] }]), "replace");
});

test("a rest of a stretch needs that stretch's points", () => {
  const points = { rest: 0, upstream_of: 1, between: 2 };
  assert.deepEqual(incompletePieces([REST], points), []);
  assert.match(incompletePieces([{ ...REST, bounds: "between" }], points).join(), /2 of its 2 points not picked/);
  assert.deepEqual(incompletePieces([{ ...REST, bounds: "upstream_of", points: [{ kind: "split", split_id: "x" }] }], points), []);
});

test("one more piece, or two new cuts, keeps the whole tributary call just made", () => {
  const call = { tributaries: true, tributaries_only: true, tributary_excludes: ["gnis:17209"] };
  const said = (f: ExtentFix) => ({ tributaries: f.tributaries, tributaries_only: f.tributaries_only, tributary_excludes: f.tributary_excludes });
  assert.deepEqual(addPiece([{ ...COWICHAN, ...call }], null).map(said), [call, call]);
  const [cut] = betweenCuts([{ ...COWICHAN, ...call }], ["n1", "n2"]);
  assert.deepEqual(said(cut), call);
  assert.deepEqual([cut.op, cut.items, cut.points.map((p) => p.split_id)], ["between", ["gnis:12227"], ["n1", "n2"]]);
  assert.equal(betweenCuts([], ["n1", "n2"])[0].tributaries, null);
});
