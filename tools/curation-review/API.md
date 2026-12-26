# Curation Review — HTTP API contract

Backend base URL (dev): `http://127.0.0.1:8787`. All responses JSON. No auth. Start with
`bash tools/curation-review/backend/run.sh`. Makes **no LLM calls** — pure local file review, safe to run
out of parsing credits.

**Write model: two write routes, then the write-through** (T134, T185, T325, T434). The app reads the catalogue region
files (`data/curated/regulations/synopsis/region-*.json`, the single source of truth) and splits.json. Its write
routes: `POST /api/marks` (a reviewer's mark, appended to the marks store) and `POST /api/inseason/matches` (T230: the
in-season matches file, `data/curated/inseason/notice_waters.json`, below); both log every refusal. A saved mark then
reaches its domain's curated file by the WRITE-THROUGH (`GET /api/review/write-through`): sloughs, names and tidal in the
request; dfo and entries (the catalogue, splits.json) in the background, one commit per proposal. The editors' routes
(`POST /api/check`, `PUT /api/entries/{id}`, split add / save / delete / rename — the retired fix mode) are gone: a
request to one is refused by the router (404 / 405). A missing input is a 503 whose `detail` names it, never an empty
answer. Every route is in the generated table at the end.
`GET /api/mode` → `{app_url, checks: {entry, rule}, problems: {T, R, P, A: [..]},
prechecks: {code: {severity, what}}, commands: {commit_marks, tickets, prechecks}}` (T135: the
commands the screen PRINTS for the human; it runs none).

**Entries only (T184).** No split is a review target: the queue, and the tiers are
entries; a split is checked BY PROXY on the map of each entry whose rules name it
(`GET /api/entries/{id}/splits`), and a wrong one is a "Place: wrong" mark on such an entry.

**Environment: every variable the tool reads** (T1192). A data path moves only with its WHOLE tree: `CURATED_ROOT` /
`GENERATED_ROOT`, copies made by `pipeline.common.curated.make_root` / `make_generated_root` (tests, a rehearsal on a
copy). The per-file overrides they replaced are refused when set (`curated.RETIRED_ENV`, `RETIRED_GENERATED_ENV`).

| variable | kind | default | set by |
|---|---|---|---|
| `CURATION_BUILD`, `_REACH_DIR`, `_BUNDLE`, `_RELEASE_ROOT`, `_TILES` | path: the served vintage (`vintage.Target`) | `GENERATED.build()`, its reach run, `GENERATED.bundle`, `GENERATED.tiles`, `ROOTS.release` | side builds (`proposals.side_commands`, `apply_proposals`), `regs.review.gate` / `parity`, tests |
| `CURATION_BACKUP_DIR`, `_REFUSED_LOG`, `_WRITE_THROUGH_LOG` | path: where it writes its own backups and logs | under `GENERATED` | tests (conftest: every app's refused log) |
| `CURATION_BACKUP_KEEP` / `_BACKUP_DAYS` / `_BACKUP_BURST_S` | tunable: snapshots kept, days, burst seconds | 500 / 60 / 120 | nobody |
| `CURATION_WRITE_THROUGH_DEBOUNCE`, `CURATION_SYNC_DEBOUNCE` | tunable: seconds of quiet before an apply / a sync | 1.5 / 2 | tests |
| `CURATION_WRITE_THROUGH` | switch: 1 on, 0 off | on over the live marks store only | tests |
| `CURATION_SYNC_INPUTS`, `CURATION_SYNC_CMD` | switch, and its command | off; `deploy/staging/sync-inputs.sh` | `run.sh` (1), tests |
| `CURATION_WARM` | switch: load the caches at startup | off | `run.sh` (1) |
| `PORT`, `CURATION_VITE_PORT`, `CURATION_API`, `CURATION_READY_WAIT` | the ports, the API address, the start-up wait | 8787, 5173, `http://127.0.0.1:$PORT`, 180 s | `run.sh`, the browser test |
| `CURATION_APP_URL` | the app's link | `http://127.0.0.1:39218/` | tests |

---

## Queue

### GET /api/regions
→ `[{ "id": "1", "total": 211, "by_status": {"no_registry":3,"parser-uncertain":35,"unused_splits":5,"plain":168,"zone":0} }]`

### GET /api/entries?region=&status=
Both query params optional; **no `region` is THE ONE QUEUE over every region** (T135). `status` ∈
`no_registry | parser-uncertain | unused_splits | plain | zone` (`422` otherwise) — what the PARSE and
the build left, never review progress (that is `verify`). `no_registry` = a water row whose `matched`
names no item of this build (it binds nothing); `parser-uncertain` (was "flagged") = a rule or licensing
record carries a `review_reason` (or a rule an unresolved locator); `plain` (was "unreviewed") =
nothing the parser or the build flagged.
Rows are pre-sorted in the review order (`order=risk`, below).
```json
{ "entry_id":"r2:chilliwack_vedder_rivers@2-2", "region":"2", "name":"CHILLIWACK / VEDDER RIVERS",
  "mus":["2-2"], "status":"plain", "kind":"water", "n_rules":6,
  "matched_item_id":"gnis:8634", "matched_item_name":"Chilliwack River",
  "also_item_ids":["gnis:3062","wbk:329707189"], "unused_curated_splits":0 }
```
`also_item_ids` — a combined override's OTHER registry items. One synopsis row can regulate several
waters (Chilliwack + Vedder River + Vedder Canal; the Fraser plus twelve side channels), and the entry
covers all of them.

---

## One entry

### GET /api/entries/{entry_id}
```json
{
  "entry": { ...a CatalogueEntry — see pipeline/regs/parsing/catalogue.py; each rule AND each
             licensing record also carries its generated `label` (catalogue.label /
             catalogue.licensing_label), which is not stored... },
  "region": "2",
  "item": { "id":"gnis:8634", "name":"Chilliwack River", "kind":"stream", "variants":[], "mus":[],
            "boundaries":[ { "id":"chilliwack_vedder_rivers__tamihi_rapids_bridge",
                             "label":"Tamihi Rapids Bridge", "kind":"split",
                             "ref":"split:chilliwack_vedder_rivers__tamihi_rapids_bridge",
                             "wbk":"", "curated":true, "item_id":"gnis:8634",
                             "meta":{"anchor_type":"point","route_measure":11988.68,"blk":"380887781"},
                             "in_graph":true, "in_splits":true, "live":{...} } ] },
  "also_items": [ {"id":"gnis:3062","name":"Vedder River","kind":"stream"} ],
  "related_entries": [ {"entry_id":"r2:vedder_river@2-2","region":"2","name":"VEDDER RIVER",
                        "n_rules":1,"pointer":true,"shared_items":[{"id":"gnis:3062","name":"Vedder River"}]} ],
  "unused_curated_splits": [ {"id":"foo_falls","label":"Foo Falls","anchor_type":"confluence"} ],
  "source_image": "row_00123.png",  // matched from the synopsis rows by regs_verbatim
  "marks": [...], "vintage": {...},   // the marks in force; one vintage on screen (below)
  "reviewed": {"by": ["Ann"], "on": "2026-10-24", "holds": true}   // or null (T184, below)
}
```
`item.boundaries` is the **union over the item AND `also_items`**, each tagged with its owning
`item_id`, so a combined entry can bind a cut on any water it covers. `related_entries` are other
synopsis rows over the same water — the synopsis splits one regulation across several rows, and
reviewing one without the other is how a half-linked entry gets signed off.

**`matched` is authoritative.** The items an entry covers are `entry.matched` (filtered to this
build's registry, via `pipeline.atlas.reach.covered.covered_ids` with no matcher). An empty
`matched` binds nothing; there is no live re-match fallback.

**The entry is the model, whole.** `entry.rules[]` are `CatalogueRule`s and `entry.licensing[]` are
`LicensingRecord`s (`kind` ∈ designation | not_classified | requirement | licence_terms | exemption |
alternative); `pipeline/regs/parsing/catalogue.py` is the definition. The app shows it and edits none
of it; the pass-through fields (`entry_id`, `name`, `display_name`, `region`, `regs_verbatim`,
`source_pages`, `symbols`) come from the synopsis row.

- **`Extent.op`** ∈ `whole | upstream_of | downstream_of | between | within` (from `entry_models.Op`);
  `splits` are boundary **ids** from `item.boundaries`. `Extent.item_id` scopes the extent to ONE
  covered item. Also `item_ids`, `area_id`, `area_kind`, `feature_types`, `within_area`,
  `outside_area`, `outside_areas` — the keys of `entry_models.Extent`.
- **`tributary_excludes`** — per-rule / per-designation tributary carve-outs, extents of the same shape.

### GET /api/entries/{entry_id}/reaches
What each rule actually selects on the map — the answer to "show me what this rule covers".
```json
{ "covered": ["gnis:8634","gnis:3062","wbk:329707189"],
  "rules": { "chilliwack_vedder_rivers.r2": [ { "sections":["380887781:11988", ...],
                                                "unclassified":[],
                                                "ambiguous_cut":[],
                                                "waters":["Chilliwack River"] } ],
             "chilliwack_vedder_rivers.r1": [] } }
```
One array element per extent, in order; `null` for an extent that cannot be resolved to geometry (a
`within(area)` scope, or a cut that is not on the scoped water).

- **`sections`** is exact, and includes braided side channels whose ends both attach inside the reach.
  `upstream_of` and `downstream_of` the same cut never overlap, and together with `unclassified` they
  cover the item exactly.
- **`unclassified`** — pieces that genuinely STRADDLE the reach's end (attached inside on one side and
  outside on the other), surfaced rather than silently included or dropped.
- **`waters`** — the named waters the reach actually lands on, biggest share first. A section id says
  nothing to a reader, and the authored extent text hides the answer: "downstream of Vedder Crossing
  Bridge" does not reveal that it resolves onto the **Vedder**, which is the thing to check.
- **`ambiguous_cut`** — `[{split_id, used, also_at[]}]`. One split id landing at more than one measure
  on the same blue line (an area boundary the stream crosses twice) has two honest readings; the lower
  is used and the alternatives reported, so the curator is told rather than quietly given one of them.

Reaches are computed by ROUTE MEASURE on the cut's own blue line, not by a flow walk. A `between`
whose two cuts sit on DIFFERENT blue lines — a reach spanning a name change, "downstream of Tamihi
Rapids Bridge to Vedder Crossing Bridge" running from the Chilliwack onto the Vedder — is resolved as
the intersection of the two half-lines instead. Such an extent must NOT be scoped with `item_id` to
one of the waters, or the other water's cut falls outside the scope and the reach is unresolvable.

A boundary is looked up by the REF its kind implies (`split:{id}` for a curated cut, `lake:{wbk}` for
a lake outlet), so reaches bounded by a lake resolve like any other.

Reaches come from the built graph and the entry as it is in its file (a change to the file is
reflected on the next call). `verdict` is the builder's answer per rule
(`outcome`, `reason`, `n_sections`, `sections`, `diagnostics`) — what ships; the UI binds and
highlights from it, and falls back to the raw per-extent resolve only when it is absent.

---

## The review pass

### GET /api/entries?…&verify=&order=
`verify` ∈ `unmarked | verified | wrong | unsure | deferred | stale | todo | recheck` (todo = not
currently verified — human-reviewed; recheck = human-reviewed once and changed since, T184); `order` ∈ `risk` (default) `| book` (region, printed page, chapter before tables, file
order); anything else `422`. **`risk` is the review order (T135, PLAN §3):** by tier, within a tier the
most urgent risk factor (`tiers.RISKS`: no match, unresolved, undrawn part, ambiguous cut, cut, several
waters, flag), then the more severity-A pre-checks, then the book's order (`tiers.queue_rank`).
Entries only (T184). Each row also carries `page` (first printed page), `pointer` (a "See X" row with
no rules), `verify`, `verify_note`, `mark_reasons` (the stale reasons) and `reviewed` (below). `GET /api/regions` adds
`by_verify` counts.

`tier` filters on the review tier (`P1 | Z | P2 | P3 | P4 | sweep`,
`pipeline.regs.review.tiers.entry_tier`); each row carries `tier`, `risks` (most urgent first) and
`prechecks: {A, B}` (how many findings of each severity, `precheck.prechecks`). The `unresolved` and
`ambiguous cut` factors come from the served reach run (`runfacts.RunFacts`: `rule_diagnostic` /
`rule_unresolved`, read only when `report.json` says the run is complete); with no run they are not
claimed and `GET /api/review/progress` `facts` says why.

**Severity (owner 2026-10-26).** Each row (and `GET /api/entries/{id}/review`) carries `severity`
(`high | medium | low | none`, `pipeline.regs.review.severity.entry_severity`) and `severity_reasons`
(most severe first — the chip's hover). The `risk` order puts severity FIRST, then `tiers.queue_rank`.
`severity` filters on it: a level, or `issues` (high + medium); anything else `422`. High: parser
flag, missing split (a named undrawn part, an unresolved locator), unresolved, unplaced, ambiguous
cut, binds nothing, failed gate, unused curated cut. Medium: split to verify, quote not in row.
Low: cuts its water, several waters, a cut decided by hand, unquoted text, an "on parts" note.

### GET /api/review/tickets  ·  GET /api/review/tickets.md  (T135)
Every **wrong** and **unsure** mark in force as ticket text (`pipeline.regs.review.tickets`):
`[{name, text}]`, or one Markdown text. Read only — the owner files them (PLAN §6 Q3). A ticket carries
the mark's own fields (scope, target, rule, verdict, answers, problem, the reviewer's note, reviewer,
date, printed pages, the book's sha256), the entry or split it is about, what changed since (when the
mark went stale) and the work: a reviewed change to the curated files (T185), then the rebuild
that ships it. `tickets.parse_ticket` reads
the mark's fields back (the round trip is a test). CLI: `python -m pipeline.regs.review.tickets --out <dir>`
— the same text, "what changed since" included (`tickets.statuses_now` for both); two marks whose
targets slug to one file name are refused, never written over each other.

### Proposals (T185; the read-only list view and `GET /api/proposals` were removed in T290)
The proposed edits the marks make (`python -m pipeline.regs.review.proposals build [--check]` writes
`data/generated/review/proposals/index.json` + one `.patch` each). The owner applies the accepted ones:
`python -m pipeline.regs.review.apply_proposals [--dry-run]` (one commit each, new splits first).

### Commit marks (T135)
`python -m pipeline.regs.review.commit_marks [-m msg] [--dry-run]` — `git commit --only` of
`data/curated/review/marks.jsonl` and nothing else (staged and edited files elsewhere stay
as they were). It commits whenever the store differs from HEAD, a store that lost lines included (a
migration's rewrite adds none). Not an endpoint: review mode writes one thing, a mark; the screen prints
the command.

### POST /api/marks  (T97)
Body `{scope: entry | rule, target, rule_id?, verdict?: verified | wrong | unsure | deferred,
answers: {T, R, P, A: y | n | ?}, problem?, note, reviewer, pages?, seconds?, tributaries?,
lake_split_later?, entry_before}`. **T1712:** `entry_before` is the `digest` `GET /api/entries/{id}` served: a
mark on an entry that has changed since it was opened is refused (`422`); a checklist mark names its own
`digest` instead. **T189:** `tributaries` `{"entry" | rule_id: include | exclude}` is the
reviewer's call (a rule mark calls only its own rule); `lake_split_later` puts the target on the
deferred lake-split list (`marks.lake_splits_later`; CLI
`python -m pipeline.regs.review.tickets --lake-splits`). Both live in the mark — never a file edit.
**T191:** `extent_fix?` `[{scope: "entry" | rule_id, op, points: [{kind: split | confluence |
lake_inlet | lake_outlet | coord, split_id?, name?, item_id?, coord?: [lon, lat]}], items: [registry
id], tributaries?: bool | null, area?}]` — the reviewer's proposed extent (`marks.ExtentFix`): `op` is
the catalogue's own (`marks.OP_POINTS`: whole 0, upstream_of 1, downstream_of 1, between 2, within /
rest / steelhead_waters 0), one fix per scope, never where it would drop something (`fix_refused` of `GET /api/entries/{id}`:
several extents, or a limit a fix cannot say), a rule mark fixes only its rule, only on a wrong or
unsure mark. In the ticket as `- **Extent fix:**` JSON (`parse_ticket` reads it back) for T185.
Its reads: `GET /api/extent-fix/ops` (ops, point counts, the owner's words), `GET
/api/splits/search?q=` (curated splits by id / label / water), `GET /api/items/search?q=&kind=`
(registry items by name), `GET /api/entries/{id}/extent-preview?fix=<ExtentFix JSON>` →
`{resolvable, why, n_sections, outcomes, truncated, geojson}` — `build_reach` on an in-memory copy;
a NEW point is `resolvable: false` until T185 builds it. **T184:** scope
`split` is refused (`422`, "A split is not marked on its own: check it on the map of an entry whose
rules name it, and mark that entry's Place wrong…").
**T134:** with no `verdict` the answers decide it (`marks.verdict_from_answers`: any n → wrong, else
any ? → unsure, all y → verified; `422` while a check is unanswered); `deferred` is only ever sent.
**T142:** a refusal is said in the reviewer's words (`marks.refusal_words` / `unanswered_words`), with
`path: ""` — e.g. "A wrong mark needs a problem (pick one from the list under the checklist) and a note
saying what is wrong.", never pydantic's "Value error, …". A target awaiting its build is told that only
T and R can be answered and "all fine" waits for the build (wrong / unsure / defer now), not to "answer
every check" (`unanswered_words(scope, awaiting=reuse.awaiting_build(...))`).
The server stamps `date`, `pdf_sha256` (the repo PDF) and the target's fingerprints
(`pipeline.regs.review.fingerprint`), and APPENDS the mark to `data/curated/review/marks.jsonl`
(a sandbox's copy under `CURATED_ROOT`) through the backed-up commit. `422` for a mark the model refuses (`verified`
needs every check `y`; `wrong` a `n`, a problem and a note; no reviewer; an unknown field) or an
entry that FAILS THE GATE; `404` for an unknown entry or rule. → the mark with `status` and
`reasons`. **T133:** also `422` ("awaiting build …", with the command to run) when the target is
AWAITING ITS BUILD and the mark answers anything but `T` and `R` — so no `verified` mark until the reach run, the bundle and the release are this entry's
(below).

### Human-reviewed (T184)
An entry is HUMAN-REVIEWED when its mark in force is `verified` — every check (T R P A) answered y —
or, a zone entry, when every rule's is. `GET /api/entries/{id}` and each queue row carry
`reviewed: {by: [reviewer, …], on: <latest date>, holds}` (null when never reviewed): `holds` is false
once the entry's fingerprint moved (text, rules or extent — the mark's typed stale reasons, T97), when
it is back in the queue for a re-check (`verify=recheck`). The screen shows "Human-reviewed by X on
date", and "Was human-reviewed … changed since: re-check it".

### One vintage on screen (T133)
`GET /api/entries/{id}` carries `vintage: {state: current | "awaiting build", reasons, splits,
splits_checked: anchors | ids, commands}` (`pipeline.regs.review.vintage.entry_state`): `current`
only when the reach run's `report.json` `entry_digests[id]`, the bundle's `meta` `entry_digests[id]`
and the entry's digest now (`io.entry_digest`) agree, the newest release's manifest `bundle` states
that bundle's `entries_digest` + `reach_digest`, the reach run and the bundle were made on the
served atlas, and every split the entry reads is in that atlas as authored (`split_anchors.json`;
an atlas built before that record checks split ids only — `splits_checked: ids`). No bundle is
awaiting build. Queue rows carry `vintage` and `vintage_reasons`; `/api/marks/splits` carries each
split's `vintage`. Re-read from disk by the files' stamps on every request: a rebuild run in a
terminal clears it with no restart. `CURATION_REACH_DIR` / `CURATION_RELEASE_ROOT` point the reach
run and the release root at copies (tests).

### GET /api/build
→ `{built, entries: [{entry_id, region, name, reasons, splits}], splits: [{split_id, reasons}],
splits_checked, commands}` — the pending-build panel: everything awaiting its build and what the
human runs (`scripts/heavy.sh build 30 -- python -m pipeline build --no-tiles` for an entry fix;
the atlas build, binding diff and promote first when a split or the atlas is why). Never runs it.

### GET /api/marks?target=&scope=
→ the marks in force (the last per target), each with `status` (`verified | wrong | unsure |
deferred | stale`) and `reasons` (`book text changed | rule changed | binding moved | answer changed
| awaiting build`) against the target NOW. `GET /api/entries/{id}` carries `marks` (its entry and
rule marks, the same shape).

### GET /api/marks/splits
→ `{split_id: {status, verdict, reasons, vintage}}` for every split in splits.json — the OLD split
marks' status (history since T184; most read `unmarked`). A split whose old mark went stale is one
still to verify (`tiers.splits_to_verify`, the `split_to_verify` pre-check).

### The review screen (T134)
- `GET /api/entries/{id}/review?date=` → `{entry_id, name (the RAW name — the heading),
  display_name, kind, region, tier, risks, evidence, coverage, vintage, answer, date, rules,
  prechecks, parse_findings, scope, run}`. T135: `prechecks` `[{code, severity: A | B,
  rule_id, what}]` (`precheck.prechecks`, the gate included; an ambiguous cut's candidates and
  pick are its `ambiguous_cut` / `cut_picked` finding — T189 removed the second copy,
  `ambiguous_cuts`); T189: `scope` `{entry: {items, where, tributaries: {yes, stated}, carve_outs,
  name_except, rules_walking}, rules: {rule_id: {where, book_says, items, splits, in_part, side,
  unresolved, tributaries: {yes, only, why}, carve_outs, exceptions}}}` — each extent in plain
  words (`pipeline.regs.review.scope_words`, the bundle's place-namer); `parse_findings` the second-pass agent's lines (`io.read_review_findings`; none exist yet); `run`
  `{run: digest | null, why}`.
  `evidence`: `{kind: row | passage | none | missing, printed, pdf_page, boxes, found, total, why,
  crop_url, page_url, row_image}` — a water row's box from `row_boxes.json`
  (`missing` with the command when there is none), a zone passage found by
  text on its printed page (`found` / `total` words). `coverage`: `{segments: [{text, kind: quoted |
  unquoted | gap}], unquoted_chars, missing: [record ids whose quote is not in the row]}`.
  `answer` / each zone rule's `answer`: `{url, item, part, sections, via}` — the app's start link
  (`CURATION_APP_URL`, default `http://127.0.0.1:39218/`), or `{url: null, why}` while awaiting
  build. Each zone rule carries `impact` ("binds N sections in region R", the bundle's count).
- `GET /api/entries/{id}/evidence/crop.png` — the row (water column above regulation column) or
  passage at 2.6 px/pt; `…/evidence/page.png` — the printed page with it marked. `404` naming the
  command when the sidecar is missing.
- `GET /api/review/progress` → `{tiers: [{tier, total, done, stale, todo}], overall, facts}` (done =
  a mark in force: verified, wrong, unsure, deferred; `facts` = `{run, why}`, the reach run the
  risk factors were read from). Entries only: the tiers are P1 Z P2 P3 P4 sweep.
- `GET /api/review/ids?path=FILE` (T414) → ONLY THESE ENTRIES: `{path, ids, total, found, reviewed,
  verified, missing, repeats}` for an ids file (one entry id per line, `#` comments and blank lines
  skipped; the yearly `synopsis_diff --ids-out`), repo-relative or absolute inside the repo.
  `reviewed` = a mark in force (as progress's done), `missing` = every id no entry has (shown by the
  screen, never dropped). `422` naming why when the file is missing, outside the repo or unreadable.
  The screen opens it as `/?ids=FILE`: the queue lists only those ids, with "N of M reviewed".
- `GET /api/entries/{id}/splits` (T184) → EVERY SPLIT THE ENTRY'S RULES NAME (its scope and
  licensing records too), as a FeatureCollection of Points: `properties` `{split_id, label (the
  built label, else splits.json's, else the boundary's), water (its splits.json waterbody; a lake
  boundary, the item it is on), name ("WATER: label"), rules: [rule ids naming it], parts: ["entry
  scope" | licensing ids], to_verify (an open auto-proposal or a "Verify:" note), grade, item_id}`,
  plus `unplaced: [{…the same, why}]` for an id the served atlas has no point for — listed, never
  dropped. `404` for an unknown entry. The map draws and labels each (the proxy check of a split).

## What an angler is told (the live bundle)

Read from `data/generated/bundle/bundle.sqlite` — the LAST BUNDLE BUILD, not the entry file.

### GET /api/entries/{entry_id}/bundle
→ `{vintage, awaiting, bundle: {built, version, …}, in_bundle, bundle_matches, mismatches: {rule_id:
[what differs]}, unchecked: [rule_id], rules: [{rule_id, label_bundle, label_now, n_sections,
n_sections_now, unresolved}], licensing: [{kind, id, label, unresolved, n_sections, n_waters, waters:
[{name, n}]}]}`. `bundle_matches` (`vintage.bundle_matches`, T133) compares each rule's label AND its
section count — the bundle's (`fingerprint.rule_section_counts`) beside the reach builder's on the
served atlas now (`n_sections_now`; `None` → `unchecked` for a rule one entry alone cannot count).
Labels alone called Tacheeda / Twin / Main Lake a match while the bundle bound one lake of two. For
an entry AWAITING BUILD only `{vintage, awaiting: true, bundle_matches: false}`: the bundle's copy is
another vintage's.

### GET /api/entries/{entry_id}/answer/waters?q=&limit=60
→ `[{item_id, name, n_sections, pieces: [{sid, n_sections, rules: [{rule_id, via}]}]}]` — the waters
the entry reaches in the bundle (`"(unnamed streams)"` for sections no named item holds), each split
into pieces that answer to one rule set; `sid` is a representative bundle section (a handle within
one bundle vintage — never stored). `409 {vintage}` while the entry awaits its build (T133).

### GET /api/answer?sid=&date=YYYY-MM-DD&fish=
→ `{sid, date, fish, waters, tidal, rules: [{entry_id, rule_id, entry_name, state, type, label,
verbatim, via, undrawn_part, standing}], licensing: [{kind, entry_id, id, via, label}], bundle}` —
`pipeline.deliver.bundle.read.effective_rules`, unchanged. `fish` is one leaf code; a group → 422.

## The book

`source_pages` are PRINTED page numbers. `GET /api/synopsis/pages` → `{printed: pdf_page}` read off
the repo copy's footers (`pipeline.common.synopsis_pages.printed_to_pdf` — the one map, also
shipped as the UI export's `guide.pdf_pages`); `GET /api/synopsis.pdf` serves that copy (link `#page=<pdf_page>`);
`GET /api/synopsis/page/{printed}.png` renders the whole page.

---

## Map

### GET /api/items/{item_id}/geojson
Stream sections + curated split points (+ a point inside each lake boundary) in EPSG:4326, to overlay the web-mercator PMTiles basemap.
Line features carry `node_id` (matches `reaches[].sections`) and `item_id`; point features carry
`split_id` and `auto`. `properties.kind` is `stream | side_channel | split | waterbody`.

**`side_channel`** — the item's NAMED anabranches, drawn with the river though they are separate
registry items. A named channel is split into its own item on purpose (folded in, its name became the
river's and its rules resolved to the whole mainstem), but that also dropped it off the river's map:
the Fraser drew dozens of anonymous side channels while Seabird Island North Side Channel, Herrling
Island Side Channel and Maria Slough were absent. Told apart from a tributary by direction — a side
channel both takes water from the item and returns it, a tributary only flows in.

### GET /api/items/{item_id}/tributaries/geojson?limit=6000
One level of tributaries as geometry — what `includes_tributaries` actually covers. Each tributary is
drawn in full, not just its joining piece. Their own tributaries are NOT followed.

Returns `n_tributaries`, `n_drawn` and `truncated` alongside the features. `limit` counts SECTIONS,
and only whole tributaries are drawn — a half-drawn stream looks exactly like one that has lost its
connection to the river. At the old cap of 400 the Fraser drew 125 of its 389 tributaries while still
reporting 389, so two thirds were missing with nothing to say so.

### GET /api/entries/{entry_id}/rules/{rule_id}/resolved?limit=6000
**What is IN this rule, and what is OUT** — from `pipeline.atlas.reach.build.build_reach`, the same call the
artifact build makes, so what a curator confirms here is what ships.

Exists because the map cannot answer this from the item layer. It draws the entry's own item geometry
and highlights sections inside it, which works only while a rule stays inside its own water. Two
common shapes do not:

| shape | example | bound | in the entry's own geometry |
|---|---|---|---|
| `within(area)` | Pitt River within Garibaldi Park | 466 | **18** |
| tributaries | "between A and B, including tributaries" | 34 | 15 |

So 448 sections of the Garibaldi rule — 96% of it — had no geometry loaded and could not appear on
the map at all.

```jsonc
{
  "outcome": "bound", "within_area": true, "wants_tributaries": true,
  "n_direct": 18,     // the extents alone, before expansion
  "n_added": 448,     // what the builder ADDED: the area's other waters, or the tributary walk
  "n_total": 466,     // IN — the exact set the build ships
  "n_offitem": 448,   // bound sections the item layer never had; they exist only in this payload
  "n_excluded": 0,    // OUT — removed by EXCEPT carve-outs
  "carve_outs": [ { "extent": {...}, "resolved": true, "n_sections": 12, "above": 197 } ],
  "sections": ["..."], "truncated": false, "limit": 6000,
  "geojson": { "features": [ /* kind: "reach_extra" (IN) | "reach_excluded" (OUT) */ ] }
}
```

The map draws `reach_extra` green and `reach_excluded` red, so an EXCEPT is visible **as an
exclusion** rather than inferable from a smaller total. `above` is everything upstream of the water a
carve-out names, which an EXCEPT always takes with it — note the block walk will not cross a
`continuation` edge out of the excepted stretch, which is what makes a partial carve-out mean what it
says.

`sections` is deliberately NOT trimmed to one level of tributaries. Showing less than ships is the
failure the `build_reach` docstring records, and it costs nothing to avoid — the builder has already
walked it.

**Button-driven.** The resolve is cheap (median 0.04 s); the geometry is not — the largest rule is
~3,200 sections, ~4 s and ~12 MB. `truncated` is reported, never hidden.

### GET /api/row-image/{filename}
The source synopsis row-crop PNG (`data/generated/regs/extraction/row_images/`). Filename must match
`[A-Za-z0-9_]+\.png`.

### Tidal mode (T212) — reads; accepting is a mark
The proposed tidal boundaries (`data/generated/review/tidal/tidal-candidates.json`, from
`python -m pipeline.tools.audit.tidal_candidates`).
- `GET /api/tidal/queue?confidence=&verify=&enters=&words=&q=` — one row per candidate.
- `GET /api/tidal/progress` — marked / total, by confidence, the file's coverage.
- `GET /api/tidal/candidates/{id}` — the candidate (proposal, polygon crossing, sources), labelled map
  points, the mark in force.
- `GET /api/tidal/candidates/{id}/edge` — the tidal polygon's edge within 4 km (the build gpkg's
  `tidal_boundary` layer, read only).
- Accepting: `POST /api/marks` with `scope: "tidal"`, `answers: {P: "y"}` and the cut as ONE `new_splits`
  entry (`anchor: "coord"`, snapped to the stream and stamped by the server). P n with the reviewer's
  own point is a wrong mark ("split misplaced"). Never a splits.json write (T185 builds the split).

### In-season mode (T230) — reads, and the one non-mark write
The provincial in-season feed (T225 `inseason-feed/1`: `data/generated/inseason/feed/index.json`) and where each row applies, `data/curated/inseason/notice_waters.json`
(`CURATED.inseason.matches`, never env-overridable; read through `pipeline.regs.inseason.matches`). INFORMATIONAL ONLY: a match puts a
banner on the water in the app, never changes an answer.
- `GET /api/inseason/queue` → `{available, message, source, fetchedAt, rows, progress: {matched, auto, unmatched,
  total, removed, stale}}`. One row per feed row and removed row (`removed: true`, `status: "removed"`), plus a
  match on a row the feed no longer holds (`state: "stale"`). Each row: the feed's fields (`region, section,
  water` as printed, `effective` text, `from, to, change, parsed, status`), `state` matched | unmatched | stale,
  `match` (`extents[]` with `item_name` / `split_labels`, `effective`, `note, by, at`) or null, `dates`
  `{from, to, source: curated | feed, dated}` (the curated `effective` overrides the feed's field by field;
  `dated`: by the notice's own range or a cell with both ends, T1167), `in_effect` (from ≤ today ≤ to; `to` null =
  open-ended; no dates = in force, as the app shows it; null only on a stale match with no feed row), `banner` (T1258: what the app shows today, `"in force"` | `"upcoming"` | null —
  `matches.on`; null on a removed or stale row) and `history[]` (this row's
  edits). No feed file: 200 with `available: false` and a message. Progress counts live rows only.
  `match.source` owner | auto | claude (the auto matcher was removed in T520; its matches stay labelled), with
  `match.confidence` / `match.evidence` where it wrote them; `progress.auto`. (T520) `match.waters` is where the
  match lands on the file's release (per water `{all: true}` or `{ends, runs, lakes}` counts) and `match.unresolved`
  why a re-resolve could not place it. A save RESOLVES the match on the shipped release (`pipeline.regs.inseason.resolve`)
  and is refused when it does not resolve; publish only formats the file.
  (T520, publish from the Mac only) a save also answers `sync` and starts the Mac publish path in the background —
  `deploy/staging/sync-inputs.sh` (re-resolve if stale, publish's refusals, the STAGING put; never git); so does a
  write-through that writes a DFO places / wording file. `GET /api/inputs/sync` → `{enabled, state: off | idle | queued |
  running | done | failed, at, reasons, rc, took_s, output}`; a failure is also in the server log and
  `data/generated/review/inputs-sync.jsonl`. Off on a sandboxed server (`CURATED_ROOT`); `CURATION_SYNC_INPUTS=0|1`.
- `GET /api/inseason/items/{item_id}/splits` → `{item, splits}`: the splits.json splits on that water as
  labelled points (the `EntrySplits` shape) — the editor's split picker.
- `GET /api/inseason/extent-preview?extent=<json>` — one `{op, item_id, splits}` or a list (a union), each
  resolved on its own water by the builder's extent resolver (`extent.resolve_extent`) → `{resolvable, why,
  n_sections, per_extent[{n_sections, why}], truncated, geojson}`. 422 for a malformed extent, an unknown water
  or split. Read only.
- `POST /api/inseason/matches` body `{id, extents | null, effective?: {from?, to?}, note, by?}` — SET the row's
  match (extents given) or CLEAR it (`null` / `[]`), appending a history row `{at, id, action, by, note}`.
  Refused 400: an empty note, an id not in the feed (rows or removed), a malformed extent (op / split count), a
  water not in the registry, a split not in splits.json, an extent that binds no section, a clear of an
  unmatched row. Written by `writes.commit` (backup + atomic) under `writes.LOCK`; returns the row as the queue
  shows it.

### GET /basemap/bc.pmtiles
Serves `data/bc.pmtiles`, honouring HTTP Range requests (the pmtiles protocol needs byte ranges).

---

### UI must-haves
- The book first (the row / passage, legible), then the checklist (T R P A) with the verdict bar.
- Every rule's generated label and quote, WHERE it binds (its splits by name), the builder's answer.
- **Every split the rules name, labelled on the map** (T184) — the proxy check of a split.
- The item's **bindable boundaries** (curated splits flagged via `boundaries[].curated`), spanning
  every item a combined entry covers; **unused curated splits** (`unused_curated_splits[]`).
- **Show reach** per rule, with the straddling / ambiguous-cut warnings surfaced.
- **Related entries** — jump to the other synopsis rows over the same water.
- **Human-reviewed** on the entry and in the queue (T184); the queue in the review order.

## Every route (generated)

<!-- routes:start (tools/curation-review/api_routes.py --write) -->
| method | path | what |
|---|---|---|
| GET | `/api/answer` | The EFFECTIVE answer an angler gets: `read.effective_rules` on one bundle section, one day, |
| GET | `/api/areas/search` | The atlas's areas whose id or name contains `q` — the "within an area" op's pick list. |
| GET | `/api/build` | THE PENDING BUILD (T133, PLAN §5): every entry and split awaiting its build, why, the |
| GET | `/api/checks/dfo/{location_id:path}` | One DFO place's checklist rows (`checks.dfo_check`). |
| GET | `/api/checks/progress` | Checked / total over the whole list, by check state and worst row, per water (`checks.progress`). |
| GET | `/api/checks/queue` | THE CHECKLIST QUEUE (`checks.queue`): every place of `source` (dfo \| regs \| all) grouped by water, each with |
| GET | `/api/checks/rule/{entry_id}/{rule_id}` | One regulation rule's checklist rows (`checks.rule_check`). |
| GET | `/api/checks/water` | Every place on the water `place` (a queue place or an older wording) is on, older wordings too, each with its |
| GET | `/api/checks/water/reach` | What each DFO extent on one water binds, as geometry (`checks.water_reach`). |
| GET | `/api/dfo/cascade-regions` | Every region's DFO cascade (`region_cascade.regions`): the page's region-wide scopes and section |
| GET | `/api/dfo/cascade-regions/{slug}/map` | One region's outline and each scope's coverage (`region_cascade.region_map`), plus its check. |
| GET | `/api/dfo/cascade/{name}` | T229 THE CASCADE of one watershed (`cascade.cascade`): every section coloured by the DFO |
| GET | `/api/dfo/locations/{location_id:path}` | One DFO location: the notice's words verbatim, its scraped rows, its curated extent, the |
| GET | `/api/dfo/locations/{location_id:path}/anchor` | A PROPOSED NEW SPLIT's anchor resolved, READ ONLY (`dfo.check_anchor`): `split` is one |
| GET | `/api/dfo/locations/{location_id:path}/area-names` | T355: an area_boundary's name, as you type — up to 15 names of `layer` containing `q`, prefix |
| GET | `/api/dfo/locations/{location_id:path}/closed-area-preview` | A CLOSED AREA's placement being edited, drawn before it is saved (`dfo.piece_preview`, READ ONLY): `piece` is one |
| GET | `/api/dfo/locations/{location_id:path}/extent-preview` | A proposed extent (`marks.ExtentFix`) on a DFO location resolved, READ ONLY. |
| GET | `/api/dfo/locations/{location_id:path}/reach` | What the location's curated extent binds NOW (`build_reach`), as geometry. The tributary |
| GET | `/api/dfo/locations/{location_id:path}/size` | (T755 follow-up) How big the place's saved extent is, its tributary walk included (`dfo.saved_size`): asked by |
| GET | `/api/dfo/locations/{location_id:path}/split-pick` | T355: what a map click names for a new split — `kind` tributary \| lake \| area (`split_preview.pick`). |
| GET | `/api/dfo/locations/{location_id:path}/split-preview` | T355: A PROPOSED SPLIT'S CUT, READ ONLY, by the build's own resolver (`split_preview.resolve`): |
| GET | `/api/dfo/locations/{location_id:path}/tributaries` | T355: the streams whose mouth joins the water (a confluence split's pick list), with their mouths. |
| GET | `/api/dfo/progress` | Marked / total for the DFO queue, overall, live-page only and per region. |
| GET | `/api/dfo/queue` | THE DFO QUEUE: every scraped DFO location (`dfo.queue`), filtered — `status` active \| |
| GET | `/api/entries` | THE ONE QUEUE (T135): every region unless `region` names one. `kind` is zone \| water — the |
| GET | `/api/entries/{entry_id}` |  |
| GET | `/api/entries/{entry_id}/answer/waters` | The waters this entry reaches in the bundle, split into pieces that get one answer each. |
| GET | `/api/entries/{entry_id}/bundle` | The live bundle's copy of this entry beside the file's — per-rule label and section count |
| GET | `/api/entries/{entry_id}/evidence/crop.png` | The entry as printed, LEGIBLE: its row (the water column above the regulation column) or its |
| GET | `/api/entries/{entry_id}/evidence/page.png` | The whole printed page with the entry's row or passage marked. |
| GET | `/api/entries/{entry_id}/extent-preview` | THE PROPOSED EXTENT RESOLVED, READ ONLY (`reuse.extent_preview`): `fix` is one |
| GET | `/api/entries/{entry_id}/reaches` | Per-rule, per-extent section ids — the REACH each rule selects, for map highlighting. |
| GET | `/api/entries/{entry_id}/review` | What the T/R/P/A checklist is answered from: the raw name, where the entry is printed and a |
| GET | `/api/entries/{entry_id}/rules/{rule_id}/resolved` | What this rule covers and what it excepts — the reach builder's own answer, as geometry. |
| GET | `/api/entries/{entry_id}/splits` | EVERY SPLIT THE ENTRY'S RULES NAME, as labelled map points (T184: a split is reviewed by |
| GET | `/api/extent-fix/ops` | The ops a fix can propose — the catalogue's own names, their point counts, the owner's |
| GET | `/api/inputs/sync` | (T520) The last run of the Mac publish path after a saved input (state queued / running / done / failed, its |
| GET | `/api/inseason/extent-preview` | What the proposed extents (`extent`: one `{op, item_id, splits}` or a list, as JSON) bind, unioned, |
| GET | `/api/inseason/items/{item_id}/splits` | The splits.json splits on one water, as labelled map points — the extent editor's split picker. |
| POST | `/api/inseason/matches` | SET or CLEAR one in-season row's match (`inseason.save_match`): validated (row in the feed, known water |
| GET | `/api/inseason/queue` | Every in-season feed row (and removed row, and a match on a row the feed no longer holds: "stale") with |
| POST | `/api/inseason/resolve` | (T520) Re-resolve every in-season match on the shipped release (after a release promote), then publish (the Mac |
| GET | `/api/items/search` | Registry items whose name contains `q` (a tributary, a lake, an item the extent holds on). |
| GET | `/api/items/{item_id}/geojson` | Stream sections + curated split points for the map, in EPSG:4326 (lon/lat) to overlay the |
| GET | `/api/items/{item_id}/tributaries/geojson` | One level of tributaries as map geometry — what `includes_tributaries` actually covers. |
| GET | `/api/marks` | The marks in force (the last one on each target), each with its `status` and typed stale |
| POST | `/api/marks` | A reviewer's mark (one of the app's two writes), with every refusal logged (`REFUSED_LOG`) before it is |
| GET | `/api/marks/health` | EVERY OWNER MARK ACCOUNTED FOR (owner 2026-10-28, `marks.health`): per scope held / landed / |
| GET | `/api/marks/splits` | Every split in splits.json -> its old split mark's status now (`unmarked` for most). Split |
| GET | `/api/mode` | What this server is: the app the answer is checked in, the checks each scope answers and the |
| GET | `/api/q154/ponds/{pid}` | One sample pond: its measures, the cutoff's prediction, its outline and the river lines. |
| GET | `/api/q154/queue` | THE Q154 SAMPLE (`ponds.queue`): `set` example \| sample, `verify` todo \| decided \| unsure, |
| GET | `/api/q154/tally` |  |
| GET | `/api/ready` | THE READY SIGNAL: whether the backend has loaded what a first entry needs (`reuse.warm`), |
| GET | `/api/regions` | Per region: how many entries, by status and by the reviewer's mark. One pass over the one |
| GET | `/api/reports` | The reports of one `source` (production \| staging) since `since` (YYYY-MM-DD; default 180 days), newest first, |
| GET | `/api/reports/crashes` | The crash kinds (defects) of one `source` (production \| staging), newest first; `counts` says how many of the |
| GET | `/api/reports/section` | The tapped section of a report as map geometry — empty when the report's tiles are another vintage. |
| GET | `/api/review/closed` | T325: the closed review domains (they feed nothing), each with its scopes — the app shows a "closed" notice. |
| GET | `/api/review/ids` | ONLY THESE ENTRIES (T414): the ids file `path` names (the yearly diff's `--ids-out`, under the |
| GET | `/api/review/not-landed` | THE MARKS IN FORCE THAT ARE NOT IN THEIR CURATED FILE (`apply.check`, read only): {state: checking \| done \| |
| GET | `/api/review/p1` | THE P1 PASS (owner 2026-10-28, `p1.view`): counts by risk and by the second check, the |
| GET | `/api/review/progress` | Done / to do per tier (PLAN §3) and overall — the progress bar; the ETA is the screen's, |
| GET | `/api/review/tickets` | THE TICKET EXPORT (T135): every wrong and unsure mark in force as ticket text, with what |
| GET | `/api/review/tickets.md` | The tickets as one Markdown text (`tickets.SEPARATOR` between them), to read or save. |
| GET | `/api/review/write-through` | What the write-through did: per domain (saving / done / refused, the files written, proposals waiting on a |
| GET | `/api/row-image/{filename}` | Serve a source synopsis row-crop image (<generated>/regs/extraction/row_images/<name>.png). |
| GET | `/api/sloughs/candidates/{cid}` | One slough / canal candidate: its row (pre-mark, why), the finder's evidence, its outline. |
| GET | `/api/sloughs/progress` |  |
| GET | `/api/sloughs/queue` | THE SLOUGH QUEUE (`sloughs.queue`): `group` premark \| owner list \| owner \| default, `basis` |
| GET | `/api/split-anchors` | T355: what a new split may be — the area layers (and the field each names its polygons by) and |
| GET | `/api/splits/search` | Curated splits (splits.json) whose id, label or water contains `q`; `first` (repeatable): the names of the |
| GET | `/api/synopsis.pdf` | The synopsis PDF the entries were read from (the repo copy), for `#page=<pdf page>` links. |
| GET | `/api/synopsis/page/{printed}.png` | The whole printed page, rendered — the region chapter a zone entry was transcribed from has |
| GET | `/api/synopsis/pages` | printed page -> PDF page. `source_pages` are PRINTED numbers; the PDF index differs by 2-6. |
| GET | `/api/synopsis/ref` | Where a printed page (and, when `water` names a row on it, that row) is in the repo PDF: the |
| GET | `/api/synopsis/row/{key}/page.png` | The whole printed page with one source row boxed (the row_boxes.json sidecar's box). |
| GET | `/api/tidal/candidates/{cid:path}` | One proposed tidal boundary: its sources verbatim, the polygon's crossing, the proposed cut, |
| GET | `/api/tidal/candidates/{cid:path}/edge` | The tidal polygon's edge near one candidate, as lon/lat lines (read only). |
| GET | `/api/tidal/candidates/{cid:path}/snap` | A clicked point SNAPPED to the candidate's stream (read only): {coord, blk, measure, |
| GET | `/api/tidal/progress` | Marked / total for the tidal queue, by confidence, and the proposal file's coverage. |
| GET | `/api/tidal/queue` | THE TIDAL QUEUE: every proposed tidal boundary (`tidal.queue`), filtered — `followup` only the marks the |
| GET | `/basemap/bc.pmtiles` | Serve the webapp's PMTiles basemap (data/bc.pmtiles). FileResponse honours HTTP Range requests, |
<!-- routes:end -->
