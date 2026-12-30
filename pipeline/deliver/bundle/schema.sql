-- The bundle. ONE definition of the format, used by every packager.
--
-- Settled by `app/design/data-contract.html` ("One Interface, Two Storages", §4 and §10):
-- SQLite, so one file serves a resident copy on the phone and a range-read copy on the web.
-- Tables are written in the order the queries read them, so one water's rules land in one
-- or two 64 KB reads — the format is not the thing to get right, the page layout is.
--
-- NOT IN HERE, deliberately:
--   geometry, name, alias, magnitude, order, mus, areas
--       -> the TILES (pipeline/deliver/tiles/tile-contract.json). A second copy is a second
--          source of truth. The one exception is `item.name` and `alias.alias`: a PMTiles
--          archive cannot be searched by text, so the strings must also live somewhere
--          queryable. That is a search index, not a duplicate of identity.
--   the current gauge reading
--       -> a FEED. It changes every 30 minutes; the bundle changes per edition. Different
--          clocks belong in different files or the whole bundle is invalidated hourly.

CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID;

-- identity ------------------------------------------------------------------------
-- item_id is durable across a rebuild (99.88%, measured). A SECTION is not named by a string
-- here at all: it is named by `sid`, its index in the atlas's `section_handles.txt`. That is
-- 3 bytes instead of ~12 and takes 12.5 MB off the bundle, and it makes AGENTS rule 5 —
-- section identity must never leave the bundle, not in a URL, a saved pin, or a feed —
-- structural rather than a rule to remember: a handle is meaningless without the table that
-- made it, and it changes whenever the atlas does.
--
-- THE TILE CARRIES THE SAME HANDLE, so the two artifacts must be built from one atlas. The
-- table's digest is in `meta.section_handles` and in the tile sidecar, and the app compares
-- them before it colours anything: a mismatch is not a missing lookup, it is a hit on the
-- WRONG section, which would show real regulations for the wrong piece of river.
-- `ord` IS THE ROWID, and it exists so place_water can name an item in two bytes instead
-- of eleven. It is a STORAGE HANDLE, not an identity: it is assigned by insertion order and
-- is NOT durable across a rebuild, so it must never leave the bundle. `item_id` is still the
-- identity and still unique — the UNIQUE index below is the same b-tree the old TEXT PRIMARY
-- KEY built, so naming the rowid costs nothing and buys 15.9 MB (measured) in place_water.
--
-- `part_of` IS THE PARENT ITEM of a lake PART, else NULL. The book writes some lakes as several
-- waters — Kootenay Lake's Main Body and two West Arms, Shannon Lake's netted-off corner — and
-- each part is drawn as its own polygon (`data/curated/waters/added_lakes.geojson`), so each is
-- its own item with its own sections. `part_of` is what says they are one lake: a reader groups
-- the parts on one screen by it, and never has to open the curated file to find out. It is the
-- registry's `part_of` (written by the atlas build from the polygons it ingested); the bundle
-- reads no curated waters file.
--
-- `area_ha` IS A LAKE'S SIZE, in hectares (`build.area_ha`: whole from 10 up), else NULL: the ranking signal a lake has in place
-- of the stream magnitude it cannot have (search and "water near a town" rank before any tile is
-- loaded). It is the tile's own polygon area (`waterbody_polys.pkl`), rounded — the second
-- exception to "no size in here", for the reason `name` is the first (build._lake_areas).
--
-- `kind` IS THE WATER KIND, the registry's (`item.kind`, decided once by the atlas build:
-- `registry.flowing` over `common.water_kind.flows`): stream | lake | wetland. A slough, a canal, a
-- river's wide reach drawn as a polygon is `stream` — the kind EVERY regulation reads (user ruling
-- 2026-10-03), the kind the export ships (`waters[].kind`) and the kind the tile carries (`water`).
-- The SHAPE a section is drawn as is per section: `section_span.shape`.
--
-- A lake with parts (`part_of` names it) OWNS NO SECTION (user ruling 2026-10-03): its parts are
-- the water; the build refuses a parent with an `item_section` row, and search finds the parts.
--
-- `name_key` / `alias_key` ARE WHAT SEARCH FILTERS ON (T114): `pipeline.common.search_key` of `name` / `alias`
-- (lower case, accents and apostrophes off, whitespace collapsed), the rule the app keys a query with
-- (`@app/core` `searchKey`, one case table for both). The app's SEARCH never compares the raw strings, so
-- "barriere" finds Barrière Lake and "childrens" Children's Fishing Pond. STORED THIN (core size gate): NULL
-- where the text is ASCII and its key is its lower case (`stored_key`); the app reads COALESCE(name_key,
-- lower(name)), which is the search key on every row (test_release.py holds a built core to it).
CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT NOT NULL UNIQUE,
                   name TEXT NOT NULL, kind TEXT, part_of TEXT, area_ha REAL, name_key TEXT);
CREATE TABLE alias (item_id TEXT NOT NULL, alias TEXT NOT NULL, alias_key TEXT);
-- T224 (owner 2026-10-28): WHERE A NAME CAME FROM, for every shown name and alias that is NOT the official (gazetted)
-- one — a city's stream layer, OpenStreetMap, an ECCC station, the synopsis… `src` is the `NameSource` code, `label`
-- the words the app shows (`pipeline.common.name_sources`). No row = an official name. Search shows
-- "also Kilgard Creek · City of Abbotsford stream layer".
CREATE TABLE name_source (item_id TEXT NOT NULL, name TEXT NOT NULL, src TEXT NOT NULL, label TEXT NOT NULL,
                          PRIMARY KEY (item_id, name)) WITHOUT ROWID;
-- AN ITEM ID THE REGISTRY ABSORBED (`registry.flowing`: a river's polygon folded into its river,
-- `wbk:329148363` -> `gnis:7836`): `alias` is the old id, `item_id` the water it names now. The
-- permanent record, so a link or a favourite saved under the old id still opens its water. No
-- row of this bundle carries an absorbed id (the corpus is read through `flowing.canonical_ids`).
CREATE TABLE item_alias (alias TEXT PRIMARY KEY, item_id TEXT NOT NULL) WITHOUT ROWID;
-- (T1923, owner 2026-12-24) A WATER'S OTHER NAMES, as its page says them ("Also called Jones Lake"): a reviewed list
-- (`bundle.other_names`, `waters/other_names.json`), never the raw aliases. `ix`: its place in the water's list; `srcs`:
-- the records that say it, comma-joined codes (`other_names.SOURCES`); `url`: B.C.'s depth chart that carries it;
-- `survey`: the report of B.C.'s lake survey that prints it (both PDFs of the Province).
CREATE TABLE other_name (item_id TEXT NOT NULL, ix INTEGER NOT NULL, name TEXT NOT NULL, srcs TEXT NOT NULL, url TEXT,
                         survey TEXT, PRIMARY KEY (item_id, ix)) WITHOUT ROWID;
-- `ord` and `sid` are HANDLES, not ids — item.ord and the section handle table. See
-- pipeline/common/section_handles for who owns the section one and why it may never leave
-- the bundle.
CREATE TABLE item_section (ord INTEGER NOT NULL, sid INTEGER NOT NULL);

-- WHICH SECTIONS OF ONE WATER BORDER EACH OTHER. A pair (a, b), a < b, for every flow edge of the
-- atlas graph whose two ends are sections of the same named water (`item_section`): river pieces
-- joined end to end (either side of a split point, `continuation`), and a branch of the water — a
-- side channel, a braid, a fork bearing the same name — flowing into it (`confluence`). Nothing
-- else: two pieces separated by a stretch that is not theirs do not touch, and a river above a
-- lake does not touch the river below it (the lake is another water, so the pair has no edge
-- between two sections of ONE water). Stored once per pair; a reader symmetrises.
--
-- WHY IT IS HERE. A reader that groups a water's sections (the UI export's `parts`) could not say
-- which groups are neighbours, so it merged every closed stretch of a water whether or not they
-- met. The graph is an atlas artifact and the bundle is the only source a reader may open, so
-- the build writes the adjacency down. Restricted to named waters because nothing groups the
-- sections of an unnamed one: 25,793 pairs over 63,396 sections, ~0.3 MB.
--
-- HANDLES, so AGENTS 5 holds: the export turns this into part-to-part `touches` and never ships
-- a section.
CREATE TABLE section_touch (a INTEGER NOT NULL, b INTEGER NOT NULL,
                           PRIMARY KEY (a, b)) WITHOUT ROWID;

-- WHERE EACH SECTION OF A STREAM WATER LIES ALONG IT, AND WHAT ENDS IT. One row per section of
-- every named STREAM (`item.kind = 'stream'`; a section belongs to one water, so `sid` is the key and
-- a second would fail the build); lakes and wetlands are one polygon each and have none. Written by `pipeline/deliver/bundle/spans.py` from the atlas graph's own section
-- bounds (`StreamNode.lower_bound` / `upper_bound`) — it reports the cuts the sectionizer made and
-- infers nothing.
--   lo_m, hi_m  metres along the water's MAIN STEM (the blue line carrying most of its length),
--               FROM THE MOUTH (the FWA route measure: 0 at the line's downstream end). A section
--               off the stem (side channel, braid; `off_stem` = 1) carries the stem measure where
--               it flows back in, at both ends, or NULL when it never does.
--   lo, hi      what ends it downstream / upstream: an END TOKEN (spans.py) — a split id (`split`
--               below), `region_line:<region>`, `bc_border`, `lake_inlet:<item_id>`,
--               `lake_outlet:<item_id>`, `confluence:<item_id>`, `mouth`, `source` — interned in
--               `span_end` (2.5 MB as text, ~1 MB interned).
-- WHY IT IS HERE. The UI export says where each part of a water runs (`parts[].runs`: from, to,
-- km). The graph is an atlas artifact and a reader opens only the bundle. HANDLES, so AGENTS 5
-- holds: the export composes runs from these rows and ships no section.
CREATE TABLE span_end (eid INTEGER PRIMARY KEY, token TEXT NOT NULL);
-- `shape` IS THE SECTION'S DRAWN SHAPE: 0 a line, 1 a polygon (a river's wide reach, a slough's
-- polygons — `stream` waters hold both since the registry folded them, `registry.flowing`). The
-- graph node's kind, written once here; the water's KIND is `item.kind`. A polygon ON the main stem
-- carries the measure window the line leaves and enters it at (`graph.windows.polygon_window`),
-- so a run passes through it as through any piece; one the stem does not pass through is off-stem.
CREATE TABLE section_span (sid INTEGER PRIMARY KEY,
                           lo_m INTEGER, hi_m INTEGER, lo INTEGER NOT NULL, hi INTEGER NOT NULL,
                           off_stem INTEGER NOT NULL DEFAULT 0,
                           shape INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;

-- THE CUTS, BY NAME. Every split the atlas resolved (`splits.resolved.json`: the curated splits'
-- own labels, gauges, area boundaries), once per id: `name` is short and human ("boundary signs",
-- "Thompson River confluence", "Garibaldi Park boundary"), `kind` the anchor it was cut at
-- (point | line | lake | confluence | area | gauge), and `at` a JSON list of [item_id, km] — every
-- position on a named water's main stem, km from the mouth. An area boundary crosses hundreds of
-- waters, so its `at` is []: the run that ends there carries the km. Region lines are not rows:
-- a run names them `region_line:<region>`.
-- `name` is unique among the PLACES of each water it stands on (`spans._unique_per_water`): a
-- length cut is named for the water joining there (or "side channel" / "unnamed tributary", placed
-- by the nearest named water), an offset cut says its offset ("5 km upstream of the Halfway River
-- confluence"), and a repeated label is placed by its nearest named landmark. `official_name` is
-- an area's name as its source spells it ("CLAYHURST ECOLOGICAL RESERVE") when `name` re-cases it;
-- `same_place_as` is the id of the cut at the SAME place (one curated cut authored under two
-- waters), which shares this one's name.
-- A LAKE'S EDGE IS A ROW TOO (kind `lake_edge`): the registry's bindable lake boundary on a river
-- (`cowichan_river__cowichan_lake`), the id a rule's extents bind by when a cut lands in the lake
-- (memory: split-alias-mechanism). Named for the lake, it stands at the lake's inlet AND outlet on
-- the river, so `at` lists both places (and a river entering one lake twice has two such ids with
-- one name — the lake's, not a clash); `lake_id` is the lake's item (NULL for an unnamed
-- waterbody), the water the runs' `lake_inlet:<lake_id>` / `lake_outlet:<lake_id>` ends name. The
-- provincial border on a water is a row the same way (kind `border`, the runs' `bc_border`). A cut
-- the sectionizer aliased onto such an edge (a gauge, a curated point) gets the same row under its
-- own id.
-- `confidence` (T207): the curated split's authored confidence, `medium` or `low`; NULL is high.
CREATE TABLE split (split_id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
                    at TEXT NOT NULL, official_name TEXT, same_place_as TEXT,
                    lake_id TEXT, confidence TEXT) WITHOUT ROWID;

-- (T927, owner 2026-11-19 23:49: "search something like ten Mile pool and get chuckwalla river") THE BOOK'S BOUNDARY
-- PLACES, for search: every CURATED cut (`splits.resolved.json` `source: curated` — the cuts of `cuts.json` and the
-- curated tidal limits that are cuts), at every PLACE it was put: the FWA stream key and the route measure in whole
-- metres (AGENTS 5: a place on the water, never a section), `n` 0 its host row, a braid sweep's extra rows last. Its words
-- are the `split` row's; the release ships it in core (`release.build.core_cut_place`) with the words the part ends say, at
-- the place that stands on the water it is listed under (T1658: Cedarvale's host is a side channel of the Skeena).
CREATE TABLE cut_place (split_id TEXT NOT NULL, n INTEGER NOT NULL, blk INTEGER NOT NULL, m INTEGER NOT NULL,
                        PRIMARY KEY (split_id, n)) WITHOUT ROWID;

-- regulations ---------------------------------------------------------------------
-- `name` is the display name — "Chilliwack River". `full_name` is what the curator wrote:
-- "CHILLIWACK / VEDDER RIVERS (does not include Sumas River) (see map on page 24)".
--
-- ONLY THE SHORT ONE SHIPPED, and it made a real sentence absurd. Six of the Chilliwack's
-- seven rules arrive from this entry by the tributary walk, so the screen wants to say
-- "these are not written for the Chilliwack — it joins X, whose entry includes tributaries".
-- With only the display name, X IS "Chilliwack River" and the river is told it joins itself.
-- The full name says which waters the entry actually covers, and 224 of 1,393 entries carry
-- an extent or an exclusion in that parenthetical that exists nowhere else.
-- `pages` is where the row is PRINTED in the synopsis, so a reader who wants to check us can
-- be told which page to open. A JSON array: seven MU 6-1 lakes are printed on two pages each.
-- `scope_note` is the curated sentence saying what part of the water the ENTRY covers. It was
-- the last thing a reader had to open the curated files to get, which is a fallback: an answer
-- the bundle never agreed to, and staleness that says nothing. It ships here now.
-- `extents` is the ENTRY's OWN reach, and it is not recoverable from its rules: a rule with
-- narrower extents of its own does not say what the entry's were, and a rule with none binds
-- nowhere (AGENTS 13) — its `rule.conditions` carries no extents at all, never the entry's.
-- `_entry_areas` needs exactly this — "z1: is the Region 1 quota table the book prints
-- '(excluding Haida Gwaii)' and z1: is also Haida Gwaii's own" is told apart by the entry's
-- area ids, not by the id prefix.
-- `matched` is EVERY water the entry matched, as a JSON list (`[]` = none). `item_id` is only the
-- first, and deriving the rest from the bindings gets 52 entries wrong — the Kootenay River's
-- co-waters bind through other entries' rules, and a water a row names may carry none of its own.
-- `see` is the row's POINTERS ("See Lonzo Creek") as a JSON list, NULL when it has none: each
-- `{verbatim, entry_ids, relation}` (or `{verbatim, unresolved}` when it names no entry).
-- `relation` is `see` (another water, governed by the named rows), `alias` (this row's water IS
-- the named row's: one lake under two names) or `twin` (the same row printed in two region
-- tables). A pointer binds nothing; a row whose only content is a pointer has no rules, and
-- the reader follows `entry_ids` ("see Lonzo Creek") instead.
CREATE TABLE entry (entry_id TEXT PRIMARY KEY, item_id TEXT, name TEXT, full_name TEXT,
                    verbatim TEXT, symbols TEXT, mus TEXT, pages TEXT, scope_note TEXT,
                    extents TEXT, matched TEXT NOT NULL DEFAULT '[]', see TEXT, authority TEXT,
                    includes_tributaries INTEGER);
-- (T1053) `includes_tributaries`: the ROW's own flag (1 / 0, NULL: the row says nothing), which every rule of it whose
-- own flag is unset inherits (AGENTS 9) — so a reader can say a rule's scope in words ("covers … and its tributary
-- streams") without the reach run.
-- (T981) `authority`: a LOCAL AUTHORITY's closure (the local-closures entry source, `pipeline.regs.local_closures`):
-- JSON {body, instrument, section?, url, quote}, cited where a book row cites its `pages` (it prints on none); NULL
-- for every synopsis row.
-- A GROUP NAME THAT ONLY POINTS (owner 2026-10-22): a row whose only content is "See …" ("TEE PEE
-- LAKES  See Friday, Saturday, and Sunday Lakes"; "CAMERON LAKES  See North and South Cameron
-- lakes") binds nothing and draws no line on the waters it names; the reader who looks the group
-- up is led to them. One row per named row, in the pointer's order (`ix`): the pointer's name and
-- the named row's, both the BOOK's heading without notes or quotes (`rules.see_name`: "Little
-- Campbell River", "Jones Lake" — what a reader types; a lake part keeps its authored name), and
-- `item_id`, the water opening it opens (the named row's first match; NULL when it matched none). A
-- twin (the same row printed in another region's table) is no group and is not here, nor is a zone
-- table's note; one water named twice under one name is one row. Search reads it from `core`.
CREATE TABLE see_pointer (entry_id TEXT NOT NULL, name TEXT NOT NULL, ix INTEGER NOT NULL,
                          target_entry TEXT NOT NULL, target_name TEXT NOT NULL, item_id TEXT,
                          PRIMARY KEY (entry_id, ix)) WITHOUT ROWID;

-- (T796, owner 2026-11-16: "take out the lakes but add a note"; RULINGS Z10) a section's NOTE, one sentence said once,
-- written by `bundle.outside_note`: a lake taken out by name (`area_closures.json` `outside_items`) of a reserve or park
-- its polygon only reaches into says the closure there does not apply ("Mostly outside Gladys Lake Ecological Reserve:
-- its closure (rule book p.9) does not apply here."). The release ships it in `core`; the app shows it on the page.
CREATE TABLE section_note (sid INTEGER PRIMARY KEY, note TEXT NOT NULL) WITHOUT ROWID;

-- rule_id is unique only WITHIN an entry — 49 collide corpus-wide (AGENTS rule 8), so
-- every table keys on (entry_id, rule_id) and never on rule_id alone.
-- `scope` is WHERE THE RULE WAS WRITTEN, and it drives precedence: a rule written for this
-- water displaces a zone default that contradicts it. (The client that reads it is not built
-- yet: app/packages/core/src/regulations.ts is where it plugs in; the export's `guide.ladder`
-- states the rule.)
-- Every rule in the corpus today is `section` — all 3,050 name a river or a lake — and `mu`
-- awaits zone regulations ("in MU 4-5, no bait") being parsed. It is stored rather than
-- assumed so that when they arrive the precedence rule does not have to be rediscovered.
--
-- DO NOT CONFUSE IT WITH `ruleset.via`, which is how a rule REACHES one section. They are
-- orthogonal: specificity is a property of the rule, provenance of the (section, rule) pair,
-- and an earlier draft of this schema had one column trying to be both.
-- THE RULE, AS A TYPE AND ITS CONDITIONS. `kind`/`details` are gone with the prose model.
--
-- `type` is one of fifteen and `family` one of six; both ship because the reader is shown
-- families as sections and a client should not carry its own copy of the mapping.
--
-- `dimension` is the OTHER HALF OF THE PRECEDENCE KEY, and it is why this replaced `subject`.
-- Two rules compete when they share (type, dimension): a water's daily quota displaces its
-- region's daily quota, and a fly-only rule does NOT displace a barbless rule because a fly
-- must also be barbless — so tackle's dimension is the facet each constrains, not the type.
-- `subject` came from `exempts_from` and was populated on 2 rules out of 3,273, so the
-- displacement machinery existed for two years and never had data to fire on.
--
-- `label` is GENERATED from type + conditions. It is not the curator's prose: that field was
-- removed because a label typed beside a number drifts from it, and this corpus proved it
-- twice. Every surface reads this one string, so the map, the sheet and the curation app
-- cannot word the same rule differently.
--
-- `take` and `may_target` ARE COLUMNS, not just conditions, because they are what separates a
-- closure from catch-and-release and the client decides an outcome from them. "No fishing for
-- bull trout" is take=0 with may_target=0; "bull trout catch and release" is take=0 with
-- may_target=1. Reading take=0 alone as "closed" turned 605 closures into permissions once,
-- in the label generator, and the same misreading is available to anything that only sees a
-- quota of zero.
CREATE TABLE rule (entry_id TEXT NOT NULL, rule_id TEXT NOT NULL,
                   type TEXT NOT NULL,        -- one of 13 (catalogue.RuleType)
                   family TEXT NOT NULL,      -- one of 6  (retention, gear_and_method, ...)
                   dimension TEXT NOT NULL,   -- precedence key, second half
                   -- `parts` (JSON object): the rule's line as PARTS, each generated from the
                   -- rule's fields — what, size, conditions, when, where, in_part, lifts, duty,
                   -- suspended, notice (catalogue.LABEL_PARTS). A part with nothing to say is
                   -- absent; no part is the verbatim. A reader composes its own line from them.
                   -- `label` is catalogue.compose(parts): one preview, from the one composer.
                   label TEXT NOT NULL,
                   parts TEXT NOT NULL,
                   scope TEXT NOT NULL DEFAULT 'section',   -- section | mu | area
                   -- `when` (catalogue.When, by alias): dates, hours, weekdays, and seasons
                   -- the parser could not read (`unparsed` — the client treats such a rule
                   -- as uncertain, never as all year). NULL = all year. It replaced
                   -- `windows`, which was filled from a field the catalogue does not have and
                   -- shipped empty on every rule — every seasonal closure read as all year.
                   when_ TEXT,
                   -- `while` (JSON list of acts): the rule binds only WHILE doing these. It
                   -- decides an outcome — take 0 on every game fish WHILE spear fishing is not
                   -- "No fishing" — so it is a column, not buried in `conditions`. NULL = any.
                   while_ TEXT,
                   -- `standing` = 1: the rule holds everywhere at places no dataset can draw
                   -- ("within 23 m downstream of any fishway"). Shown on every water; it never
                   -- decides a water's outcome and never takes part in the override contest.
                   standing INTEGER NOT NULL DEFAULT 0,
                   species TEXT, species_except TEXT,
                   -- `exempts` (JSON): what this rule LIFTS, resolved at build time to exact
                   -- rules — [{"entry_id", "rule_id", …}], one item per lifted rule
                   -- (rules.LIFT_KEYS): `species` / `when_targeting` / `while` / `when` when it
                   -- lifts only in part (and `origin` / `lengths` on a derived lift for some
                   -- fish), `basis: names_the_fish` when the book prints no exemption and the
                   -- water row NAMES a fish its region closes (rules._named_lifts), `equivalent`
                   -- when it is another region's closure of the same kind as the one the row
                   -- names, reached because the row's water lies there (rules._equivalent_closures).
                   -- Where this rule is in force on a section, a rule it lifts does not count
                   -- (the export's `guide.exempts`). NULL = lifts nothing. Never itself.
                   exempts TEXT,
                   take INTEGER, may_target INTEGER,        -- see above; both may be NULL
                   conditions TEXT,           -- the rest of the rule's set fields, as JSON
                   -- a rule nobody could place must never vote on an outcome; it can only
                   -- ever raise "unknown" (the reader: app/packages/core/src/regulations.ts)
                   uncertain INTEGER NOT NULL DEFAULT 0,
                   -- WHY it could not be placed: the reach builder's "reason: detail", as the
                   -- licensing tables' `unresolved` column has it. NULL = placed.
                   unresolved TEXT,
                   verbatim TEXT,             -- the sentence, quoted from regs_verbatim
                   extent_text TEXT,          -- the reach in the page's words, when unbound
                   -- `undrawn_part`: the rule holds only in THIS part (the book's words) of the
                   -- sections it binds, and nothing draws the part. The rule is SHOWN on those
                   -- sections as a note ("in <part>") and never decides their colour or
                   -- outcome — like `standing`, a column because the client decides from it.
                   -- NULL = the rule holds on every section it binds.
                   undrawn_part TEXT,
                   -- THE ONE CLOSURE PREDICATE, STORED (DATAFLOW P2): `rules.closure_grade` of the
                   -- rule, written once by `derived.write` — 'full' (an unconditional "no
                   -- fishing"), 'partial' (a closure with a condition, or held as a note), NULL
                   -- (not a closure). Nothing downstream re-reads `take`/`may_target` for it.
                   closure_grade TEXT CHECK (closure_grade IN ('full', 'partial')),
                   CHECK (may_target IS NULL OR may_target IN (0, 1)),
                   -- "may not fish for it" is a closure, which keeps nothing
                   CHECK (may_target IS NULL OR may_target = 1 OR take = 0),
                   CHECK (closure_grade IS NULL
                          OR (type = 'retention_limit' AND take = 0 AND may_target = 0)),
                   PRIMARY KEY (entry_id, rule_id)) WITHOUT ROWID;

-- (T679 #12, owner 2026-11-27 "derive from data but in 0.10") A RULE'S OWN TRIBUTARY SCOPE, as the catalogue states it:
-- one row per rule that states any of it, none for a rule that says nothing. `includes_tributaries` is THREE-VALUED
-- (AGENTS 9): 1 / 0 the rule's own flag, NULL inherits its row's (`entry.includes_tributaries`). `rule.conditions`
-- cannot say it: it drops every false flag, so an explicit "not its tributaries" (Pitt River r2 under a ✱ row) read
-- there as the row's yes. `tributaries_only` 1 walks the tributaries without the named water. `tributary_excludes`
-- (JSON list of extents, NULL = none) the waters the walk must not enter, each `walk_past: true` when the walk goes
-- on above it (the Squamish's excepted rivers, RULINGS T5). The reach builder has already applied all three; they
-- are here so the export can say what they mean (`export.closures.tributary_scope_sets`) without an id list in code.
-- No reader of the answer reads this table, and nothing in it leaves the pipeline.
CREATE TABLE rule_tributary (entry_id TEXT NOT NULL, rule_id TEXT NOT NULL,
                             includes_tributaries INTEGER CHECK (includes_tributaries IN (0, 1)),
                             tributaries_only INTEGER NOT NULL DEFAULT 0 CHECK (tributaries_only IN (0, 1)),
                             tributary_excludes TEXT,
                             CHECK (includes_tributaries IS NOT NULL OR tributaries_only = 1
                                    OR tributary_excludes IS NOT NULL),
                             PRIMARY KEY (entry_id, rule_id),
                             FOREIGN KEY (entry_id, rule_id) REFERENCES rule (entry_id, rule_id)) WITHOUT ROWID;

-- THE RULE ORDER EVERY STAGE USES (DATAFLOW P2): a rule's index in the sorted
-- `entry_id::rule_id` list — the export's `rules` array and every `RuleIx` of the verdicts and
-- the answers. Written once (`derived.write`); `meta.rule_ids_sha256` names the order.
CREATE TABLE rule_ix (ix INTEGER PRIMARY KEY CHECK (ix >= 0),
                      entry_id TEXT NOT NULL, rule_id TEXT NOT NULL,
                      UNIQUE (entry_id, rule_id));

-- THE READER'S THREE INPUTS FOR A SECTION (DATAFLOW P2, the "rule key"): its rule set, whether a
-- rainbow over 50 cm is a steelhead there, whether the steelhead rules apply there. Every
-- section with one key gets one answer from `read.effective_rules_bound`, so the verdicts are
-- worked out per key. Numbered in (set, steelhead_water, steelhead_rules) order. `kind` THE WATER
-- KIND OF EVERY SECTION carrying the key: the named water's (`rules.write`), and for a key only
-- unnamed sections carry, their part's (`unnamed_part.kind`, filled by `derived.write`, S1) — one
-- per key, or the build stops; NULL only in a hand-built bundle with no places. `rep_sid` the
-- lowest section (a HANDLE: never leaves the bundle).
CREATE TABLE rule_key (key_ix          INTEGER PRIMARY KEY CHECK (key_ix >= 0),
                       set_id          INTEGER NOT NULL,
                       steelhead_water INTEGER NOT NULL CHECK (steelhead_water IN (0, 1)),
                       steelhead_rules INTEGER NOT NULL CHECK (steelhead_rules IN (0, 1)),
                       kind            TEXT CHECK (kind IN ('lake', 'stream', 'wetland')),
                       sections        INTEGER NOT NULL CHECK (sections > 0),
                       rep_sid         INTEGER NOT NULL,
                       UNIQUE (set_id, steelhead_water, steelhead_rules),
                       CHECK (steelhead_water <= steelhead_rules));

-- SAY IT ONCE AND POINT AT IT. The rules covering a section, as a SET the section names.
--
-- The obvious table is one row per (section, rule). Built from the real corpus that is
-- 1,720,243 rows and 69.6 MB — on a bundle of 51.8 MB, and against a data contract that
-- budgets about 10 MB for all regulation data. A 7x blow-out of the whole artifact.
--
-- It is also 1,720,243 rows carrying nowhere near that many FACTS. A regulation applies to
-- a stretch of river and a stretch of river is many sections, so a river with one closure
-- repeats that closure down every section of its length. Counted: 583,654 sections carry a
-- rule and between them they have 1,905 distinct sets. One set is shared by 104,185
-- sections. Interning them costs 12.1 MB for both tables — 83% smaller — and READS FASTER,
-- because there is less of it: 0.25 ms for a 300-section viewport against 1.0 ms.
--
-- WHY NOT STORE THE SCOPE AND WALK ON THE CLIENT. Because the walk is not a prefix match.
-- Tributary scope is relative to the RULE'S EXTENT, not to the named river: "no fishing
-- between A and B, including tributaries" means the streams joining THAT STRETCH. The
-- watershed-code shortcut gets it wrong in the expensive direction — on the Kootenay it
-- adds 3,205 km of water joining BELOW the regulated reach, which is the app announcing a
-- closure that does not exist. The membership is a graph-walk result and has to be stored.
--
-- NOTHING ABOUT THIS TOUCHES THE TILE. `mus` and `areas` ride on tile features because
-- administrative geography exists whether or not anything is regulated; a rule-derived set
-- does not, and the map is not where regulation knowledge lives.
--
-- `key_ix` IS THE SECTION'S RULE KEY (decision U2): computed once where the steelhead facts are
-- born (`rules.write`, `derived.rule_keys`), read by the verdicts, the status index and the app.
-- `up` IS THE UNNAMED PART of a section no named water owns (S1, `unnamed_part` below), NULL on
-- every named section: written by `derived.write`, which proves (up IS NULL) = (sid is named).
-- `place` / `mus` WHERE THE SECTION IS (S1b, every section in B.C., named or not): its region set
-- (`region_place`) and its MU set (`mu_set`); NULL only in a hand-built bundle with no places.
CREATE TABLE section_ruleset (sid INTEGER PRIMARY KEY,
                              set_id INTEGER NOT NULL,
                              key_ix INTEGER NOT NULL REFERENCES rule_key(key_ix),
                              up     INTEGER REFERENCES unnamed_part(up),
                              place  INTEGER REFERENCES region_place(place),
                              mus    INTEGER REFERENCES mu_set(mus));

-- THE PARTS OF EVERY NAMED WATER, decided once (DATAFLOW P2, Q16): every CONNECTED RUN of one water's
-- sections carrying the same rule set, licensing set, province exceptions, steelhead water and steelhead
-- presence (T517, `derived.part_rows`). `part_ix` IS the export's `waters[item].parts` index, in RIVER
-- ORDER from the mouth (km; then the parts with no km: lakes, side channels only). Two parts of one water
-- may share a rule set; two of them never touch. Read by the export and the answers; nothing else groups
-- sections into parts.
--   set_id / key_ix   NULL together: every section is outside B.C.
--   licensing_set     NULL: no placed licensing record binds it (a real answer)
--   province_except   '' or a sorted, comma-joined subset of the families a province-wide
--                     requirement stops at (`types.ProvinceExceptKind`)
--   steelhead         section_steelhead's code: 1 known, 2 possible; NULL neither
--   home_regions      '' or the sorted, comma-joined regions its straddling sections take
--   rep_sid           the lowest section: a HANDLE, never leaves the bundle
--   no_access         1: every section is MOSTLY inside no-access land (`access.mostly_inside`, the app's fourth
--                     colour), 0: none is. A HARD BREAK (T226, owner 2026-10-28: "no access should not allow
--                     adjacent sections to merge"): the Coquitlam above the watershed boundary is its own part.
--                     Last in the order key (outside first): only a split water's part indexes move.
--   chain             (T517) the DFO salmon chain every section shares (`salmon_section`; 0 none) — in the key, so a
--                     part is uniform for the salmon paint too
--   grp / run         (T517) the chain-free rule-set group (picker, full label, closed-merge) and which of its connected
--                     runs this part lies in: parts sharing (grp, run) are one run cut where the salmon chain changes
CREATE TABLE part (ord             INTEGER NOT NULL REFERENCES item(ord),
                   part_ix         INTEGER NOT NULL CHECK (part_ix >= 0),
                   set_id          INTEGER,
                   key_ix          INTEGER REFERENCES rule_key(key_ix),
                   licensing_set   INTEGER,
                   province_except TEXT NOT NULL CHECK (province_except IN
                                     ('', 'national_parks', 'tidal', 'national_parks,tidal')),
                   steelhead_water INTEGER NOT NULL CHECK (steelhead_water IN (0, 1)),
                   steelhead       INTEGER CHECK (steelhead IN (1, 2)),
                   steelhead_rules INTEGER NOT NULL CHECK (steelhead_rules IN (0, 1)),
                   home_regions    TEXT NOT NULL,
                   tidal           INTEGER NOT NULL CHECK (tidal IN (0, 1)),
                   sections        INTEGER NOT NULL CHECK (sections > 0),
                   rep_sid         INTEGER NOT NULL,
                   no_access       INTEGER NOT NULL DEFAULT 0 CHECK (no_access IN (0, 1)),
                   grp             INTEGER NOT NULL DEFAULT 0 CHECK (grp >= 0),
                   run             INTEGER NOT NULL DEFAULT 0 CHECK (run >= 0),
                   chain           INTEGER NOT NULL DEFAULT 0,
                   PRIMARY KEY (ord, part_ix),
                   -- (T517, owner 2026-11-08 "one part per connected adjacent stretch") a part is a RUN, so one
                   -- rule set may hold several parts of a water; a part is keyed by its POSITION, its lowest section
                   UNIQUE (ord, rep_sid),
                   CHECK ((set_id IS NULL) = (key_ix IS NULL)),
                   CHECK (steelhead_water <= steelhead_rules)) WITHOUT ROWID;
CREATE TABLE part_section (ord     INTEGER NOT NULL,
                           sid     INTEGER NOT NULL,
                           part_ix INTEGER NOT NULL,
                           -- (T387) the section's length along the water, metres (`section_length`); NULL: unmeasured
                           m       INTEGER,
                           PRIMARY KEY (ord, sid),
                           FOREIGN KEY (ord, part_ix) REFERENCES part(ord, part_ix)) WITHOUT ROWID;

-- PART TOPOLOGY AND CAMERA HINTS (P09, `topology.py`): the map navigation's data, NO geometry (the tiles draw it).
-- (T517: part_ix IS river order, mouth first) the bbox in lon/lat; `mid_sid` + point where "Conditions here" opens.
-- `part_mark`: where two parts meet (the split's name, or NULL), the down part and the up parts (a JSON list);
-- `confidence` the named split's when it is `medium` / `low` (T207), NULL for high or no split.
-- `water_exit`: the water this one flows into and the part it enters. All keyed by `ord`: never across bundles.
CREATE TABLE part_geo  (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL,
                        mid_sid INTEGER NOT NULL, mid_lon REAL NOT NULL, mid_lat REAL NOT NULL,
                        w REAL, s REAL, e REAL, n REAL,
                        PRIMARY KEY (ord, part_ix),
                        FOREIGN KEY (ord, part_ix) REFERENCES part(ord, part_ix)) WITHOUT ROWID;
-- T204: a mark per meeting PLACE (T517: and across a lake between two pieces of one run).
CREATE TABLE part_mark (ord INTEGER NOT NULL, mark_ix INTEGER NOT NULL, lon REAL NOT NULL, lat REAL NOT NULL,
                        label TEXT, down_part INTEGER NOT NULL, up_parts TEXT NOT NULL, confidence TEXT,
                        -- (T517) the other names of the place (a JSON list: a gauge cut's own name where a regulation's
                        -- boundary stands, said `label`), for search and the alias list; NULL: one name
                        alt TEXT,
                        -- (T517 review finding 2) the end token the mark stands at (`topology.mark_words`); the release
                        -- ships it where the parts' own ends say nothing there (`release.build.mark_token`)
                        token TEXT,
                        PRIMARY KEY (ord, mark_ix)) WITHOUT ROWID;
-- (T985) `lon` / `lat`: THE MOUTH'S PLACE, where this water's mouth part comes nearest the receiving part (its main stem
-- where that reaches it; `topology.mouth_place`): where the map labels "Flows into <water>"
CREATE TABLE water_exit (ord INTEGER PRIMARY KEY, down_ord INTEGER NOT NULL, down_part INTEGER, label TEXT,
                         lon REAL NOT NULL, lat REAL NOT NULL);
-- (T517) the nearest named feature to a gauge cut a part ends at (`topology.gauge_near`): the end token its words come
-- from (a tributary's `confluence:<item>`, or a named cut of the water) and how far it stands, metres
CREATE TABLE split_near (split_id TEXT PRIMARY KEY, token TEXT NOT NULL, m REAL NOT NULL) WITHOUT ROWID;
-- (T517, owner 2026-11-09) what stands at each crossing of a named stream's main stem (`topology.crossing_near`): the
-- crossing's token and km from the mouth, the end token naming the nearest named water feature within 2 km (else, at
-- the B.C. border, `place:<B.C. town>` within 10 km) and how far — what a crossing two parts would share is said near
-- (T517, owner 2026-11-09) where a part with NO main stem lies, for a water with several such parts
-- (`topology.part_near`): the nearest other named water (`water:<item>`) within 2 km, else a B.C. town within 10 km
CREATE TABLE part_near (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL, near TEXT NOT NULL, m REAL NOT NULL,
                        PRIMARY KEY (ord, part_ix)) WITHOUT ROWID;
CREATE TABLE crossing_near (ord INTEGER NOT NULL, token TEXT NOT NULL, km REAL NOT NULL, near TEXT NOT NULL,
                            m REAL NOT NULL, PRIMARY KEY (ord, token, km)) WITHOUT ROWID;
-- (T369, owner 2026-11-03) WHERE EVERY STREAM SECTION LIES ON ITS OWN BLUE LINE: one row per STREAM handle (every one
-- in B.C., named or not; a lake or wetland has no line and no row). `blk` the FWA stream key, `from_m` the section id's
-- measure (`{blk}:{int(down_m)}`), `to_m` = int(the node's down_m + length_m) — cut to whole metres like the start, so a
-- piece ends exactly where the next one on the line starts. Written by `pipeline/deliver/bundle/section_measure.py` while the
-- graph is loaded; the release packs it into the `lines` file (`release/lines.py`): a link carries a PLACE
-- (stream key + measure, AGENTS rule 5), and the app resolves it to the section of the release it holds. The graph is
-- an atlas artifact and the release reads nothing past the bundle (audit F07).
CREATE TABLE section_measure (sid INTEGER PRIMARY KEY, blk INTEGER NOT NULL, from_m INTEGER NOT NULL,
                              to_m INTEGER NOT NULL CHECK (to_m >= from_m)) WITHOUT ROWID;
-- T228 DIAGNOSTIC (owner 2026-10-28: every boundary is a named split): a salmon chain change inside a part where no
-- named split stands — a DFO place's edge not placed as a split. Not cut (the pieces stay one); one row per (water, the
-- two chains), at the first place they touch (`down_sid` the lower section). The review's DFO queue reads it
-- (`pipeline.regs.dfo_salmon.edge_gaps`). Never shipped.
CREATE TABLE salmon_edge_gap (ord INTEGER NOT NULL, down_sid INTEGER NOT NULL, up_sid INTEGER NOT NULL,
                              lon REAL NOT NULL, lat REAL NOT NULL, down_chain INTEGER NOT NULL,
                              up_chain INTEGER NOT NULL, PRIMARY KEY (ord, down_chain, up_chain)) WITHOUT ROWID;

-- EVERY SECTION HAS AN ANSWER (S1, user ruling 2026-10-10: "unnamed or named but unregulated
-- waters should always show base regs/zone and any area they are in, tiered properly"). A section
-- inside B.C. that no named water owns (1.89 M of 1.96 M) is answered like a part: its rule set
-- already holds the zone base and every area row it lies in, so what it lacks is a KEY and a NAME.
--
-- WHERE EVERY SECTION IN B.C. IS (S1b, user 2026-10-10: "for labels … mus just stored in a separate
-- spot, just show regions the section is in"), decided by the atlas and read here once
-- (`build._water_places`, handed to `derived.write`), on `section_ruleset.place` / `.mus`:
--   region_place  the REGION SET: the regions whose zone tables the section takes, sorted,
--                 comma-joined (`types.Region`): the registry's `area:region:*` membership through
--                 `registry.regions.in_region` (a stream piece straddling a line is its home
--                 region's, a lake is in both) — never empty. The name of an unnamed answer is its
--                 water kind and this ("Unnamed stream · Region 5", `answers.display.place_label`).
--   mu_set        the wildlife management units the section touches (the atlas graph's `mus`),
--                 sorted, comma-joined; '' only where the graph names none. Stored, never part of a
--                 name or a key (an exception to "mus ride on the tile", top of this file: the app
--                 may read it per section without the tile).
--
-- `unnamed_part` IS THE PART OF THE UNNAMED WATER: every unnamed section in B.C. carrying the same
-- facts a named part is keyed by (rule set, licensing set, province exceptions, steelhead water and
-- presence — whence the steelhead rules and the rule key —, home region, tidal water) AND the same
-- WATER KIND (`kind`: `reach.water_kind.kind_of` — the graph node's, stream | lake | wetland: "we
-- definitely know this from the build", user 2026-10-10). That is exactly an answers key's content,
-- so the answers give each row the key of that content — a named part's where one holds it (S1b,
-- `common.unnamed_keys`). Where it lies is NOT a part fact (`section_ruleset.place`). Numbered in
-- that order (null licensing set last, no steelhead code last). `rep_sid` the lowest section (a
-- HANDLE: never leaves the bundle). Grouped HERE and nowhere else (`test_dataflow_gates` gate 3),
-- proved by `derived.prove`.
CREATE TABLE region_place (place    INTEGER PRIMARY KEY CHECK (place >= 0),
                           regions  TEXT NOT NULL UNIQUE CHECK (regions <> ''),
                           sections INTEGER NOT NULL CHECK (sections > 0));
CREATE TABLE mu_set (mus      INTEGER PRIMARY KEY CHECK (mus >= 0),
                     codes    TEXT NOT NULL UNIQUE,
                     sections INTEGER NOT NULL CHECK (sections > 0));
CREATE TABLE unnamed_part (up              INTEGER PRIMARY KEY CHECK (up >= 0),
                           set_id          INTEGER NOT NULL,
                           key_ix          INTEGER NOT NULL REFERENCES rule_key(key_ix),
                           licensing_set   INTEGER,
                           province_except TEXT NOT NULL CHECK (province_except IN
                                             ('', 'national_parks', 'tidal', 'national_parks,tidal')),
                           steelhead_water INTEGER NOT NULL CHECK (steelhead_water IN (0, 1)),
                           steelhead       INTEGER CHECK (steelhead IN (1, 2)),
                           steelhead_rules INTEGER NOT NULL CHECK (steelhead_rules IN (0, 1)),
                           home_regions    TEXT NOT NULL,
                           tidal           INTEGER NOT NULL CHECK (tidal IN (0, 1)),
                           kind            TEXT NOT NULL CHECK (kind IN ('lake', 'stream', 'wetland')),
                           sections        INTEGER NOT NULL CHECK (sections > 0),
                           rep_sid         INTEGER NOT NULL,
                           UNIQUE (set_id, licensing_set, province_except, steelhead_water,
                                   steelhead, home_regions, tidal, kind),
                           CHECK (steelhead_water <= steelhead_rules));

-- WATER B.C. DOES NOT GOVERN. Every section outside the province — past the border (the atlas's
-- `out_of_bc`) or in no region polygon (border slivers) — by handle. The reach builder subtracts
-- them from every rule and licensing binding (`pipeline/atlas/reach/outside.py`), and the build
-- REFUSES a bundle in which any of them carries a rule set or a licensing set. A reader shows
-- such a section as outside B.C. — no B.C. regulation applies — never as "open under the
-- general rules", which is what a section with no rule set would otherwise read as.
CREATE TABLE outside_bc (sid INTEGER PRIMARY KEY) WITHOUT ROWID;

-- WATER THE BOOK CALLS TIDAL. "Nitinat Lake is tidal water; tidal regulations apply and a (federal)
-- Tidal Waters Sport Fishing Licence is required" (p.17): the sections of the matched waters of
-- every row marked `tidal` (`CatalogueEntry.tidal`), with that row. No provincial rule holds there —
-- not the zone's base, not a park closure, not a licence: the reach builder takes them out of
-- every other row's binding (`pipeline/atlas/reach/outside.py`, `tidal_owner`), writes the set
-- with its run (`tidal.jsonl`), and this table is read from that file; the build
-- REFUSES a bundle in which one carries a rule of any other row or a licensing set. Province-wide
-- licensing requirements stop here too (`province_except`, kind `tidal`). A reader shows such a
-- section as tidal water under the federal regulations, with the row's own note — never as "open
-- under the general rules".
CREATE TABLE tidal (sid INTEGER PRIMARY KEY, entry_id TEXT NOT NULL) WITHOUT ROWID;

-- A RULE WHOSE CUT MATCHED SEVERAL PLACES ON ITS LINE (owner 2026-10-22). One split id can land at two
-- route measures on one blue line — a lake the river runs through is met at its outlet and its inlet
-- ("Harrison River … Harrison Lake": km 20 and km 84). The reach builder takes the candidate nearest
-- the rule's OTHER end (`extent.AMBIGUOUS_CUT_NEAREST_THE_OTHER_END`: `toward` is 'mouth' for
-- downstream_of, 'source' for upstream_of, or the split id at the stretch's other end for between;
-- 'curated' when a curated `cut_pick` on the extent named the crossing, which outranks that rule),
-- so the stretch stays on the river and never spans the lake. Deterministic; listed here — read from
-- the run's `rule_diagnostic.jsonl` — so a reader can say where the choice was made. `candidates` is
-- a JSON array of every measure (metres along the line), `used` the one taken. `extent` is the
-- rule's extent index.
CREATE TABLE rule_ambiguous_cut (entry_id   TEXT NOT NULL,
                                 rule_id    TEXT NOT NULL,
                                 extent     INTEGER NOT NULL,
                                 split_id   TEXT NOT NULL,
                                 used       REAL NOT NULL,
                                 candidates TEXT NOT NULL,
                                 toward     TEXT NOT NULL,
                                 PRIMARY KEY (entry_id, rule_id, extent, split_id)) WITHOUT ROWID;

-- THE SAME CHOICE FOR A LICENSING RECORD: the reach builder places licensing with the same resolver
-- (Thompson "downstream of Kamloops Lake", Dean "between Anahim Lake and Iltasyuko"), so its cuts
-- follow the same ruling. Read from the run's `licensing_diagnostic.jsonl`; columns as
-- `rule_ambiguous_cut`, keyed by the record (`licensing_set.record_id`).
CREATE TABLE licensing_ambiguous_cut (entry_id   TEXT NOT NULL,
                                      record_id  TEXT NOT NULL,
                                      extent     INTEGER NOT NULL,
                                      split_id   TEXT NOT NULL,
                                      used       REAL NOT NULL,
                                      candidates TEXT NOT NULL,
                                      toward     TEXT NOT NULL,
                                      PRIMARY KEY (entry_id, record_id, extent, split_id)) WITHOUT ROWID;

-- HOW SURE WE ARE THAT STEELHEAD ARE HERE (user rulings 2026-10-01/02; `pipeline.atlas.reach.steelhead`).
-- A PRESENCE INDICATOR for display. Read it through the view `section_steelhead (sid, code)`:
--   code 1  KNOWN     the book names steelhead here — a STEELHEAD ROW's own water, or a rule of one
--                     binds it (a water row
--                     naming steelhead, flagged `anadromous_rainbow`, or printing the Steelhead
--                     Stamp in any wording: Tenas, Khartoum and Lois lakes too) — or the curated known-steelhead list
--                     names the water (`data/curated/regulations/steelhead_waters.json`). The list
--                     changes this code, and `steelhead_water` where steelhead rules already apply
--                     (below) — no rule, no stamp.
--   code 2  POSSIBLE  any other stream the provincial steelhead rules bind: "steelhead rules apply;
--                     steelhead may not be present in this water".
--   absent            neither.
-- STORED COMPACTLY, because the app downloads this file: 750,000 sections carry a code, and one
-- row each cost 6.5-12 MB. `steelhead_known` lists the known STREAMS, every section where a rainbow
-- over 50 cm is a steelhead (`anadromous` = 1, below), and any other known section its rule set
-- cannot carry; every other section's code is a fact of its RULE SET (`steelhead_set`: the sets
-- whose remaining sections are all possible — those carrying the provincial steelhead quota — or
-- all known — Khartoum's and Lois's). The bundler proves the derivation reproduces the reach run's
-- code on every section, or stops.
-- `rules` on both: WHETHER STEELHEAD RULES APPLY there — the section carries every rule of the
-- provincial steelhead set (`reach.steelhead.Presence.rules_apply`, by rule id, base or twin). The
-- run's answer, stored per known section and per set exactly as the code is, and proved to
-- reproduce the run (`section_steelhead_rules`). A known water with `rules` = 0 is one where no
-- steelhead rule applies (the Okanagan River, the Fraser in 7A): a rainbow of any size is a
-- rainbow there. The export's `steelhead_rules: false` is read from here, never re-derived.
CREATE TABLE steelhead_known (sid INTEGER PRIMARY KEY,
                              anadromous INTEGER NOT NULL CHECK (anadromous IN (0, 1)),
                              rules INTEGER NOT NULL CHECK (rules IN (0, 1)))
                              WITHOUT ROWID;
CREATE TABLE steelhead_set (set_id INTEGER PRIMARY KEY,
                            code INTEGER NOT NULL CHECK (code IN (1, 2)),
                            rules INTEGER NOT NULL CHECK (rules IN (0, 1))) WITHOUT ROWID;
-- WHY A WATER'S STEELHEAD IS KNOWN, per named water (`item.ord`): each steelhead row whose rules
-- bind its known sections, `curated list` where the list names it, and `Pacific stream` where a stream of
-- the steelhead regions reaches the Pacific (RULINGS S14). Per water, not per section.
CREATE TABLE steelhead_source (ord INTEGER NOT NULL, entry_id TEXT NOT NULL,
                               PRIMARY KEY (ord, entry_id)) WITHOUT ROWID;
CREATE VIEW section_steelhead (sid, code) AS
    SELECT sid, 1 FROM steelhead_known
    UNION ALL
    SELECT sr.sid, ss.code FROM section_ruleset sr JOIN steelhead_set ss ON ss.set_id = sr.set_id
    WHERE NOT EXISTS (SELECT 1 FROM steelhead_known k WHERE k.sid = sr.sid);

-- WHERE A RAINBOW OVER 50 CM IS A STEELHEAD. The book's definition (p.80: "steelhead: a rainbow
-- trout longer than 50 cm in waters where anadromous rainbow trout are found") holds on every KNOWN
-- STREAM section WHERE STEELHEAD RULES APPLY (it carries the provincial steelhead set): known by a
-- steelhead row, by the curated list (the Cowichan River) or as a Pacific stream of the steelhead
-- regions (S14); a stream by `water_kind` (a slough or
-- canal is one — the Vedder Canal). Never a lake (Khartoum, Lois, Tenas are known and not
-- steelhead water), never a possible stream, never a known water no steelhead rule binds (the
-- Okanagan River: "if no steelhead rules exist, rainbow rules still apply to a steelhead", user
-- ruling 2026-10-03). There a rainbow over 50 cm is asked about as a steelhead, and a rainbow rule
-- speaks only for rainbow of 50 cm or less (`read.effective_rules`).
CREATE VIEW steelhead_water (sid) AS SELECT sid FROM steelhead_known WHERE anadromous = 1;
-- WHERE STEELHEAD RULES APPLY: every section carrying the provincial steelhead set (the run's
-- `rules`, through the same stored form as the code). `steelhead_water` is a subset of this.
CREATE VIEW section_steelhead_rules (sid) AS
    SELECT sid FROM steelhead_known WHERE rules = 1
    UNION ALL
    SELECT sr.sid FROM section_ruleset sr JOIN steelhead_set ss ON ss.set_id = sr.set_id
    WHERE ss.rules = 1 AND NOT EXISTS (SELECT 1 FROM steelhead_known k WHERE k.sid = sr.sid);

-- THE HOME REGION OF A STRADDLING SECTION (`pipeline.atlas.registry.regions`): the region holding
-- most of it (a stream piece by length, a lake by area). A FACT FOR DISPLAY ONLY since T183 (owner
-- 2026-10-24): a straddler, stream piece or lake, takes BOTH regions' rules and the most strict wins
-- per fish; the home filters nothing. Only straddling sections are listed (~218 on the promoted
-- atlas); every other section lies in one region. The atlas measured it once (`region_home.json`).
CREATE TABLE section_home (sid INTEGER PRIMARY KEY, region TEXT NOT NULL) WITHOUT ROWID;

-- WHERE A PROVINCE-WIDE REQUIREMENT DOES NOT HOLD. A `province` requirement ships no section rows;
-- one whose extent carries `outside_area_kind` (its `record`) holds everywhere EXCEPT the
-- sections listed here under that kind. "Basic and supplementary licences and stamps are not
-- valid in National Parks": the basic licence, the stamps and the licence duties are placed
-- `province` minus `national_parks` — the park is Parks Canada's, and its own permit (a
-- superior requirement, placed on the parks) is what an angler there needs. Only the kinds some
-- record subtracts are listed; the build refuses a kind with no sections. ONE KIND NO RECORD NAMES:
-- `tidal` — the `tidal` table's sections, where EVERY `province` requirement stops (tidal water
-- is federal; the Tidal Waters Sport Fishing Licence applies there, not the basic licence).
CREATE TABLE province_except (area_kind TEXT NOT NULL, sid INTEGER NOT NULL,
                              PRIMARY KEY (area_kind, sid)) WITHOUT ROWID;

-- The sets themselves: 1,905 of them across 6,622 rows.
--
-- `via` is WHY this rule reaches this section — `reach` if the rule names this water,
-- `trib` if it arrived by the tributary walk. Not decoration: 98.6% of all bindings are
-- tributary (1,696,351 against 23,892), so the sweep IS the corpus, and it is the part that
-- can be wrong over thousands of kilometres at once. A row that cannot say how it got here
-- cannot be audited. Carrying it costs 249 extra sets and 0.3 MB.
CREATE TABLE ruleset (set_id INTEGER NOT NULL, entry_id TEXT NOT NULL, rule_id TEXT NOT NULL,
                      via TEXT NOT NULL,          -- reach | trib
                      PRIMARY KEY (set_id, entry_id, rule_id)) WITHOUT ROWID;

-- WHICH ✱ ROW IS NEARER A TRIBUTARY (owner ruling 2026-10-16, RULINGS T14; `bundle/nearer.py`).
-- `item_down`: each named water's outlets followed down the atlas flow graph (mainstem first) to the
-- first OTHER named water each meets. `trib_nearer`: (near, far) water-row entries whose rules reach a
-- section together by the tributary walk, near's own water draining into far's (and never the
-- reverse) — on such a section near is the nearer row, and its rule beats far's (`read` step 4,
-- `NEARER_ROW_BEATS_FARTHER`): the Duncan River's tributaries take the Duncan's bull trout 2 over
-- Kootenay Lake's tributaries' release. Rows whose waters do not nest are absent (not ordered).
CREATE TABLE item_down (ord INTEGER NOT NULL, down_ord INTEGER NOT NULL,
                        PRIMARY KEY (ord, down_ord)) WITHOUT ROWID;
-- (T679 D3, owner 2026-11-12: "ignore the loops") `item_exit_down`: `item_down` less every receiver that itself flows
-- back into the water (`topology.exit_receivers`: a braid's other channel, a lake the creek runs out of) — where each
-- water may EXIT. `trib_nearer` is computed from it, so two waters that nest both ways through a loop are ordered by
-- where each really goes.
CREATE TABLE item_exit_down (ord INTEGER NOT NULL, down_ord INTEGER NOT NULL,
                             PRIMARY KEY (ord, down_ord)) WITHOUT ROWID;
-- WHICH STREAM GOES ON AS ANOTHER (owner 2026-10-21: "navigate up if one stream comes directly from another, like
-- vedder from chilliwack"): water `ord` CONTINUES AS `next_ord` — the same watercourse under another name; `part` is
-- the part of `ord` at its mouth, `next_part` the part of `next_ord` at its top. The rule is
-- `pipeline.deliver.bundle.continuation` (read from the atlas graph while the build holds it). Keyed both ways: a water
-- continues as at most one and is continued by at most one. The release copies it into its water file as is.
CREATE TABLE water_continue (ord       INTEGER PRIMARY KEY,
                             part      INTEGER NOT NULL,
                             next_ord  INTEGER NOT NULL UNIQUE,
                             next_part INTEGER NOT NULL);
CREATE TABLE trib_nearer (near TEXT NOT NULL, far TEXT NOT NULL,
                          PRIMARY KEY (near, far)) WITHOUT ROWID;
-- (T1251, owner 2026-11-27 "The most upstream row, in 0.10.0") `trib_upstream`: the (near, far) pairs that NAME a
-- closure when two inherited closures close one day — `trib_nearer`'s, plus water rows whose tributary walks nest
-- (near's walk inside far's: Lower Campbell Lake's inside John Hart Lake's). Read only for the citation
-- (`answers.rows.evaluate`), never for what speaks (`nearer.WALKS_THAT_NEST_ORDER_THE_ROWS`).
CREATE TABLE trib_upstream (near TEXT NOT NULL, far TEXT NOT NULL,
                            PRIMARY KEY (near, far)) WITHOUT ROWID;
-- (T1251, owner 2026-11-27 "(a) Own row first, then most upstream") `set_own`: per rule set where two or more water rows
-- print rules by their own extents, the rows whose matched water holds every section of the set (the water's own row,
-- named first: `nearer.compute_set_own`, `answers.rows.evaluate.OWN_ROW_FIRST`).
CREATE TABLE set_own (set_id INTEGER NOT NULL, entry_id TEXT NOT NULL,
                      PRIMARY KEY (set_id, entry_id)) WITHOUT ROWID;

-- licensing -----------------------------------------------------------------------
-- WHAT YOU MUST HOLD, and which waters are Classified. Not rules: licensing never competes and
-- never votes on open/closed — whatever reads the rules for a water's status must never read
-- these tables. The per-angler sentence ("as a non-resident on Skeena River 2 today you need …")
-- belongs in core (app/packages/core/src/regulations.ts), where a test can pin the whole string;
-- these tables ship the records it is composed from. See pipeline/deliver/bundle/licensing.py.
--
-- EVERY RECORD TABLE ends in the same four columns:
--   label          GENERATED from the structure (catalogue.licensing_label) — never authored
--   verbatim       the sentence, quoted from the entry's passage
--   review_reason  what a curator still has to settle about this record, or NULL
--   record         the whole record as JSON (by alias, terse) — the structured source of truth;
--                  the scalar columns beside it are there to be queried on, not to be a copy
-- Records are keyed (entry_id, <id>): an id is unique only within its entry (AGENTS 8).
--
-- `placement` says where a PLACED record (designation, not_classified, requirement,
-- alternative) ended up: `sections` (rows in section_licensing), `province` (everywhere — no
-- rows), `on_designation` (wherever a designation is in force — no rows), or `unresolved`
-- (`uncertain` = 1 and `unresolved` says why). For licensing the unsafe direction is
-- UNDER-requiring, so an unresolved record must render as "check", never as "none needed".

-- The document register, emitted from `catalogue.Document`. `provincial` = sold under the
-- Wildlife Act to an angler (what "any type of fishing licence or stamp" means).
CREATE TABLE licence (doc_id TEXT PRIMARY KEY, name TEXT NOT NULL,
                      provincial INTEGER NOT NULL) WITHOUT ROWID;

-- Class I / II waters. `unit` is the licence unit a non-resident's day licence names; two
-- designations with one unit are one licence (Alexander and Michel Creek: `michel_creek`).
CREATE TABLE designation (entry_id TEXT NOT NULL, designation_id TEXT NOT NULL,
                          classified TEXT NOT NULL,      -- I | II
                          unit TEXT NOT NULL, unit_name TEXT NOT NULL,
                          placement TEXT NOT NULL, uncertain INTEGER NOT NULL DEFAULT 0,
                          unresolved TEXT,
                          label TEXT NOT NULL, parts TEXT NOT NULL, verbatim TEXT NOT NULL, review_reason TEXT,
                          record TEXT NOT NULL,
                          PRIMARY KEY (entry_id, designation_id)) WITHOUT ROWID;
-- "Part described is NOT a Classified Water" — an asserted absence. The build refuses a section
-- a designation also binds, unless that pair is acknowledged, and then the designation's
-- binding there is `contested`.
CREATE TABLE not_classified (entry_id TEXT NOT NULL, not_classified_id TEXT NOT NULL,
                             placement TEXT NOT NULL, uncertain INTEGER NOT NULL DEFAULT 0,
                             unresolved TEXT,
                             label TEXT NOT NULL, parts TEXT NOT NULL, verbatim TEXT NOT NULL, review_reason TEXT,
                             record TEXT NOT NULL,
                             PRIMARY KEY (entry_id, not_classified_id)) WITHOUT ROWID;
-- An obligation, stated once. `on_designation` (classified_period | steelhead_period) means it
-- holds wherever a designation is in force; with `placement = sections` it holds only where
-- BOTH are true. `authority = superior` (a National Park) displaces every provincial one.
-- `record.waived_where = "steelhead_stamp_waived"` (the provincial stamp to fish for steelhead): it
-- does NOT hold on a section, on a day, where a designation bound there is in force and waives the
-- Steelhead Stamp outright, "(Steelhead Stamp not required)" (user ruling 2026-10-02;
-- `read.requirements_in_force`).
CREATE TABLE requirement (entry_id TEXT NOT NULL, req_id TEXT NOT NULL,
                          on_designation TEXT, authority TEXT, water TEXT,
                          placement TEXT NOT NULL, uncertain INTEGER NOT NULL DEFAULT 0,
                          unresolved TEXT,
                          label TEXT NOT NULL, parts TEXT NOT NULL, verbatim TEXT NOT NULL, review_reason TEXT,
                          record TEXT NOT NULL,
                          PRIMARY KEY (entry_id, req_id)) WITHOUT ROWID;
-- How a document is sold. NEVER bound to a section: the reader attaches terms to the obligation
-- they go with, by document, who, unit and class. Bound, the Dean's non-guided-alien draw sat on
-- the whole river, the Class II upper section included.
-- (T973, owner 2026-11-20 12:10/12:11) A CLASSIFIED WATERS UNIT CARRIED THROUGH A ROWED NO-UNIT WATER, as a "may
-- need": a section LI-2 leaves unclassified (the walk down first meets a water whose own row prints no unit: the Endako
-- under the Stellako, Gosnell Creek under the Morice) keeps the designation of the nearest classified water below it
-- (RU-13: the first one the walk meets), with the rowed no-unit waters passed on the way up (`through`, JSON
-- [[item_id, name], …], from the classified water up). The reach run's `licensing_carried.jsonl`, as it is. NEVER a
-- licensing binding: no `licensing_set` row, no answer; the release ships it as the optional file `cw-through` and app
-- 0.8.4 draws a "may need" note from it. One row per section; none where a designation binds the section.
CREATE TABLE designation_carried (sid INTEGER PRIMARY KEY,
                                  entry_id TEXT NOT NULL, designation_id TEXT NOT NULL,
                                  through TEXT NOT NULL) WITHOUT ROWID;
-- (T1876, owner 2026-12-24) THE SECTIONS CLASSIFIED BY THE LAW'S WORDS, not their own row's (B.C. Reg. 125/90, Schedule A:
-- "includes unspecified tributaries"): the designation that holds the section, and the waters whose own row prints no
-- class passed on the way up from it (`through`, JSON [[item_id, name], …]; [] where the designation itself is wider by
-- the law: the Thompson's tributaries, McKinley Creek). Says where the class comes from; changes no answer. One row per
-- section, each bound by its designation. The reach run's `licensing_by_law.jsonl`.
CREATE TABLE designation_by_law (sid INTEGER PRIMARY KEY,
                                 entry_id TEXT NOT NULL, designation_id TEXT NOT NULL,
                                 through TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE licence_terms (entry_id TEXT NOT NULL, terms_id TEXT NOT NULL,
                            document TEXT NOT NULL, classified TEXT,
                            units TEXT,                  -- JSON list; [] = every unit
                            label TEXT NOT NULL, parts TEXT NOT NULL, verbatim TEXT NOT NULL, review_reason TEXT,
                            record TEXT NOT NULL,
                            PRIMARY KEY (entry_id, terms_id)) WITHOUT ROWID;
-- Who is released from which documents. Never placed.
CREATE TABLE exemption (entry_id TEXT NOT NULL, exemption_id TEXT NOT NULL,
                        documents TEXT NOT NULL,         -- JSON list of licence.doc_id
                        label TEXT NOT NULL, parts TEXT NOT NULL, verbatim TEXT NOT NULL, review_reason TEXT,
                        record TEXT NOT NULL,
                        PRIMARY KEY (entry_id, exemption_id)) WITHOUT ROWID;
-- A place where another document ALSO satisfies a requirement. It only ever adds a path.
CREATE TABLE alternative (entry_id TEXT NOT NULL, alternative_id TEXT NOT NULL,
                          alternative_to_entry TEXT NOT NULL, alternative_to_id TEXT NOT NULL,
                          placement TEXT NOT NULL, uncertain INTEGER NOT NULL DEFAULT 0,
                          unresolved TEXT,
                          label TEXT NOT NULL, parts TEXT NOT NULL, verbatim TEXT NOT NULL, review_reason TEXT,
                          record TEXT NOT NULL,
                          PRIMARY KEY (entry_id, alternative_id)) WITHOUT ROWID;

-- WHERE THE PLACED ONES ARE, interned exactly like section_ruleset / ruleset and for the same
-- reason: a designation "including tributaries" is thousands of sections carrying one fact.
-- `via`: reach | trib | trib_pending (a tributary walk not done — never complete) | contested
-- (a designation on a section a not_classified record also binds; the reader says "check").
CREATE TABLE section_licensing (sid INTEGER PRIMARY KEY, set_id INTEGER NOT NULL);
CREATE TABLE licensing_set (set_id INTEGER NOT NULL,
                            kind TEXT NOT NULL,     -- designation | not_classified | requirement | alternative
                            entry_id TEXT NOT NULL, record_id TEXT NOT NULL,
                            via TEXT NOT NULL,
                            PRIMARY KEY (set_id, kind, entry_id, record_id)) WITHOUT ROWID;
-- One kind at a time, by name. Views, so the sets are stored once.
CREATE VIEW designation_section AS
  SELECT sl.sid, ls.entry_id, ls.record_id AS designation_id, ls.via
    FROM section_licensing sl JOIN licensing_set ls ON ls.set_id = sl.set_id
   WHERE ls.kind = 'designation';
CREATE VIEW not_classified_section AS
  SELECT sl.sid, ls.entry_id, ls.record_id AS not_classified_id, ls.via
    FROM section_licensing sl JOIN licensing_set ls ON ls.set_id = sl.set_id
   WHERE ls.kind = 'not_classified';
CREATE VIEW requirement_section AS
  SELECT sl.sid, ls.entry_id, ls.record_id AS req_id, ls.via
    FROM section_licensing sl JOIN licensing_set ls ON ls.set_id = sl.set_id
   WHERE ls.kind = 'requirement';
CREATE VIEW alternative_section AS
  SELECT sl.sid, ls.entry_id, ls.record_id AS alternative_id, ls.via
    FROM section_licensing sl JOIN licensing_set ls ON ls.set_id = sl.set_id
   WHERE ls.kind = 'alternative';

-- conditions ----------------------------------------------------------------------
-- trust is the representativeness class, not a hint: `none` means the station drains far
-- too much to describe this water and the app must say nothing rather than give a number.
-- The gauges themselves. Without this a client holds a station id and can say nothing:
-- not its name, not where it is, not whether it still reports.
--
-- `realtime` and `active` are SEPARATE and both are kept. `active` is ECCC's own status;
-- `realtime` is whether the station appeared in today's transmitting roster. A station can
-- be flagged active in the metadata and have stopped talking years ago, and only the second
-- flag may be used to offer a live reading. A discontinued gauge is still worth a row — it
-- anchors a climatology, and a river that has been gauged since 1913 should not be
-- described as ungauged.
--
-- `mag` is the gauge node's stream magnitude: the denominator behind every `trust` band in
-- section_gauge, stored so the client can explain a band rather than just assert it.
-- `matched_by` and `match_m` are the MATCH's own provenance: how this station found its
-- node and how far off it landed. Kept because the match is the fragile part -- v1's own
-- notes record that the last four points of match rate came from hand-written aliases, and
-- without a record of which rows lean on that mechanism there is no telling a link that is
-- holding from one about to break. `matched_by` is null when nothing resolved.
-- `tidal` (T78, owner 2026-10-22): 1 where the tide or a tidal river's backwater moves this
-- station's level — HYDAT's own tidal remarks joined with data/curated/gauges/tidal.json
-- (pipeline/gauges/consume/tidal.py). The app says so in the Level view. Added LAST with a
-- default, so the release stays conditions/1 and a reader of an older one sees 0.
-- `backwater` (T160, Q49): 1 where a LAKE below the station backs water up onto it, standing
-- (08HB074, Cruickshank River: "variable backwater from Comox Lake") — the authored
-- data/curated/gauges/backwater.json, each row checked against the station's own HYDAT remark
-- (pipeline/gauges/consume/tidal.py). Never 1 beside `tidal`. Its own Level sentence in the app.
-- Added LAST with a default, as `tidal` was: still conditions/1.
-- `diversion` (T696, RULINGS P54): 1 where the station stands on a DIVERSION canal and speaks for the river above its
-- intake (data/curated/gauges/diversion_stations.json, checked against HYDAT; 08GC005 on the Theodosia). Its `sid` is
-- the river section at the intake, where it reads the river (pipeline/gauges/consume/diversion.py); the app says
-- "measures a diversion". Added LAST with a default: still conditions/1.
CREATE TABLE gauge (station TEXT PRIMARY KEY, name TEXT NOT NULL,
                    item_id TEXT, sid INTEGER,
                    lon REAL, lat REAL, area_km2 REAL, mag INTEGER,
                    matched_by TEXT, match_m REAL,
                    tidal INTEGER NOT NULL DEFAULT 0,
                    backwater INTEGER NOT NULL DEFAULT 0,
                    diversion INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;

-- ONE station per reach: the one that most nearly IS that water.
--
-- A second gauge on the same reach drains more country than the first, or less, so it can
-- only be a worse answer to the same question -- not a second opinion, a diluted one. The
-- variety that matters lives at RIVER level, where different reaches legitimately have
-- different best gauges: measured, the Stellako sees 3 distinct stations along its length,
-- the Chilliwack 6, the Thompson 7.
--
-- STREAM STATIONS ONLY. A lake station reports a level in metres, not a discharge in m3/s,
-- and a trust ratio between the two is arithmetic on different quantities. They live in
-- `lake_gauge`. See pipeline/hydro/shed.py::is_lake_station for what this cost before it
-- was separated: 11,049 stream sections were being told a reservoir's level.
--
-- `mag` is THIS section's stream magnitude, against `gauge.mag` for the station's. The
-- band alone cannot rank two gauges: 'good' spans a tenth of a watershed to all of it, so
-- ordering on it picked a 13 km2 creek station over the Cowichan's own river gauge.
--
-- `rel` / `dist_b` (T93): WHERE THE GAUGE STANDS, seen from this section, and roughly how far along the channel —
-- ENCODED to fit the conditions file's gate (shed.py `GAUGE_RELS` / `DIST_STEP`, emitted to the app):
-- `rel` the index into GAUGE_RELS ('on', 'down' / 'up' on this same watercourse, 'down_trunk' downstream on the river
-- this reach's water flows into, ...); `dist_b` a distance bucket from the near end of this section to the station
-- (0 < 500 m, 1 < 1 km, b >= 2 about 1 km x 1.5^(b-2); a station stands at the downstream end of its own section).
-- The app says it ("the gauge is about 11 km downstream"). Which relationships may speak is the build's POLICY
-- (`pipeline/gauges/consume/shed.py` POLICIES / GAUGE_POLICY, default 'drainage_continued', Q31); every candidate,
-- admitted or not, is in `gauge_relation` below. ADDED LAST, nullable: still conditions/1, an older release has none.
CREATE TABLE section_gauge (sid INTEGER PRIMARY KEY, station TEXT NOT NULL,
                            trust TEXT NOT NULL, mag INTEGER, rel INTEGER, dist_b INTEGER);

-- EVERY (section, gauge) CANDIDATE the shed walk reached (T93), with the facts a policy chooses over: `rel` as TEXT
-- (the GAUGE_RELS words, including 'up_branch' — the gauge is on a TRIBUTARY of this water, Slesse Creek's gauge seen
-- from the Chilliwack — and 'apart' / 'unknown', where the codes cannot say); `dist_m` exact metres to 100 m; `hops`
-- along the walk; `ratio` the symmetric magnitude ratio behind `trust`; `joined` 1 where the section's water and the
-- gauge's are different waters of one `water_continue` system (the Vedder and the Chilliwack: the default policy,
-- Q31, admits 'up_branch' there and nowhere else). BUILD-SIDE ONLY: no release file carries it (the release contract
-- lists the tables each file ships). Changing the policy is a bundle rebuild, never a re-match or an atlas rebuild.
CREATE TABLE gauge_relation (sid INTEGER NOT NULL, station TEXT NOT NULL, rel TEXT NOT NULL,
                             dist_m INTEGER NOT NULL, hops INTEGER NOT NULL, ratio REAL NOT NULL,
                             trust TEXT NOT NULL, joined INTEGER NOT NULL DEFAULT 0,
                             PRIMARY KEY (sid, station)) WITHOUT ROWID;

-- THE DONOR PANEL ------------------------------------------------------------------
--
-- `section_gauge` above answers "which ONE station speaks for this reach". These two answer
-- "which stations speak for it, and how loudly" -- the same question asked of a province
-- whose gauge network is far sparser than its stream network.
--
-- THE DICTIONARY STORES THE DONOR SET AND NOTHING DERIVED FROM IT, which is the decision
-- that makes it small. A weight depends on the TARGET's catchment as well as the donor's,
-- so baking weights into the panel gives adjacent reaches on one river slightly different
-- panels and the dictionary stops collapsing. Measured over the province:
--
--     weights baked in    16,127 panels    34,984 member rows    11.8x
--     donor set only       1,898 panels     4,337 member rows   100.6x
--
-- Eight times smaller, and the weights come out EXACT rather than rounded to whatever the
-- interning key kept. It also means the weighting formula and the error calibration can be
-- changed in a release rather than a rebuild.
--
-- `area_km2` ON THE SECTION is what makes that work: the target's own drainage, so a client
-- has both halves of every ratio. It is the value at the section's OUTLET; a tap partway up
-- is refined by `section_profile` (the staircase), which is why this is stored per section
-- rather than folded into the panel.
CREATE TABLE section_panel (sid INTEGER PRIMARY KEY,
                            panel_id INTEGER NOT NULL,
                            area_km2 REAL);

-- One row per donor in a panel.
--
-- `ord` IS A STABLE MEMBER INDEX AND NOT A RANKING. It cannot be a ranking here: the order
-- depends on weights, and weights depend on the target, so two sections sharing a panel can
-- legitimately rank the same donors differently. The client sorts by the weight it computes
-- -- which is also the order it must display, so the number and the table beneath it still
-- come from one calculation.
--
-- `role` is TEXT because the table is small and 'up' read in a query beats 0 looked up in a
-- comment. Exactly two values today; a NEIGHBOUR donor -- one that shares weather rather
-- than water -- would be a third and is deliberately not built (see panel.py).
--
-- `area_km2` and the `*_years` ARE THE DONOR'S OWN FACTS, and everything a screen shows is
-- derived from them at read time: the share is min/max against the section's area, the
-- weight follows from the share and the role and the record, and the trust class and its
-- error bars come from the ratio through one ladder mirrored into the app and pinned by a
-- test. Storing any of those instead would freeze a calibration into the bundle -- and the
-- calibration is a measurement over 9,495 gauge pairs that will be redone.
--
-- `regulated` IS NOT DERIVED AND CANNOT BE. It comes from HYDAT's STN_REGULATION, which the
-- client does not ship, and it changes what the number MEANS rather than how much it is
-- worth: a percentile at a dammed station is a percentile of somebody's dispatch decision.
-- Such a donor is admitted only for water that is all but its own (REGULATED_MAX_RATIO in
-- panel.py), where that schedule is what this water is actually doing — and the screen still
-- has to say so, or the app presents a release schedule as a description of the weather.
-- (T679 #8, owner 2026-11-20 09:59: "Ranking's rule, list first") WHICH OF A SECTION'S PANEL MEMBERS STAND ON ITS OWN
-- WATER: bit i of `bits` = panel_member `ord` i, by the ranking's rule (`panels.own_distances`: along the water, across
-- a `water_continue`, a lake on the way ends it). The app's "ON THIS WATER" heading reads it (release `flow-own`) instead
-- of deciding again. A section with none has no row.
CREATE TABLE section_own (sid INTEGER PRIMARY KEY,
                          bits INTEGER NOT NULL CHECK (bits > 0));

-- (T2143, owner q-donors-1 "Wide") THE GAUGES NEARBY, for a stream section no gauge of its own panel fits (pipeline/gauges/consume/nearby.py):
-- its flow today is the mean of the best of them that report. Panel 0 has no gauge: a river below a big dam. `alone`: no gauge stands on the
-- water at all, so the app may say "This river has no gauge". A section may be in `section_panel` too: that panel then answers Level only.
CREATE TABLE near_panel (sid INTEGER PRIMARY KEY,
                         panel_id INTEGER NOT NULL,
                         area_km2 REAL NOT NULL,
                         alone INTEGER NOT NULL CHECK (alone IN (0, 1)));
CREATE TABLE near_member (panel_id INTEGER NOT NULL,
                          ord INTEGER NOT NULL,
                          station TEXT NOT NULL,
                          same_river INTEGER NOT NULL CHECK (same_river IN (0, 1)),
                          share INTEGER NOT NULL CHECK (share > 0),  -- of `nearby.STEPS`, the best in its list
                          PRIMARY KEY (panel_id, ord));
-- the facts of every gauge `near_member` names: its land as published, else as modelled, its record of flow, and what HYDAT calls it
CREATE TABLE near_gauge (station TEXT PRIMARY KEY,
                         area_km2 REAL NOT NULL,
                         years INTEGER NOT NULL,
                         regulated INTEGER NOT NULL);  -- as HYDAT says; it speaks for its own river only

CREATE TABLE panel_member (panel_id INTEGER NOT NULL,
                           ord INTEGER NOT NULL,
                           station TEXT NOT NULL,
                           role TEXT NOT NULL,        -- up | down
                           area_km2 REAL NOT NULL,    -- the DONOR's catchment
                           -- ITS RECORD, PER QUANTITY (T110; `record_years` in
                           -- pipeline/gauges/feed/record.py), 0 where it has none. A Flow
                           -- answer weighs the discharge record, a Level answer the level
                           -- record: 07ED001 has 59 years of one and 4 of the other, and the
                           -- single `years` column it replaced carried 59 into Level.
                           discharge_years INTEGER NOT NULL,
                           level_years INTEGER NOT NULL,
                           regulated INTEGER NOT NULL DEFAULT 0,   -- a dam governs it
                           -- ON THE SAME BLUE LINE as the section it speaks for.
                           --
                           -- Two donors of identical catchment size can be two entirely
                           -- different relationships: one where the water flows past both
                           -- points, one where they share a rain shadow and nothing else.
                           -- The area ratio cannot tell them apart, and the Skeena showed
                           -- what that costs — two gauges on the Skeena at the 77th and
                           -- 78th percentile, weighted equally with the Babine at the 24th,
                           -- disagreeing past what the interval can express, so the app
                           -- refused and drew "no baseline" over a river with two of its
                           -- own gauges reporting.
                           same_river INTEGER NOT NULL DEFAULT 1,
                           -- THE SECTION'S OWN GAUGE, and it may LEAD the answer: 1 the first
                           -- choice (nearest along the water), 2 the next; 0 not (owner
                           -- 2026-10-22, "a water's own gauge comes first"). A leading gauge
                           -- carries at least OWN_LEAD_SHARE of the answer, the others split
                           -- the rest. Decided at build time because only the pipeline has the
                           -- water, the along-water distance and both catchments (panel.py
                           -- `may_lead`); the client applies it (trust.ts `leaderOf`,
                           -- `leadShares`). It depends on the target, and is interned with the
                           -- set anyway: it changes only where a river passes from near its
                           -- gauge to far.
                           lead INTEGER NOT NULL DEFAULT 0,
                           -- (T296, owner 2026-10-29) THIS DONOR'S ROUTE TO THE SECTION CROSSES A LAKE (1; 0 not):
                           -- the route the app draws, over `section_down` and its `lake` rows
                           -- (`panels.through_lake_panels`). A through-lake donor counts for little while one with
                           -- no lake between reports (trust.ts `lakeDamped`) — on the map, the sheet and a saved
                           -- spot alike. Target-dependent like `lead`, interned with the set.
                           lake INTEGER NOT NULL DEFAULT 0,
                           PRIMARY KEY (panel_id, ord)) WITHOUT ROWID;

-- WHICH STATION SPEAKS FOR EACH CATCHMENT, for the zoomed-out field.
--
-- The tile carries a `basin_id` and no reading — a reading changes every half hour and a
-- tile changes once a build — so this is the join, and it lives here because it changes
-- with the GAUGE NETWORK: a station opens, a station is retired, and the same geometry
-- answers to somebody else. Two clocks, two artifacts.
--
-- `levels_up` IS NOT DECORATION. Only 4.5% of the province has a gauge in its own
-- catchment; 48% inherits from the catchment it drains into and 27% from a grandparent.
-- That is a real hydrological claim — the water here drains into the water measured there —
-- and a weaker one the further it travels. A field drawn without it would be the most
-- confident-looking thing in the app and the least directly measured, so the number rides
-- along and the screen is obliged to be able to say it.
--
-- A basin nothing upstream measures gets NO ROW, and is drawn as unmeasured. 13% of the
-- province, and silence is the honest answer there.
-- EVERY gauge standing in a watershed group, not the biggest one.
--
-- This was one row per group, holding whichever station had the largest catchment. Two ways
-- that went blank on a group that is plainly gauged:
--
--   · the chosen station had no climatology, so it could never produce a percentile -- not
--     today, ever. 13 groups elected one, the Skeena among them (KISP chose SKEENA RIVER AT
--     HAZELTON), while other gauges in the same group had a full record sitting unused.
--   · the chosen station was simply not transmitting this hour. Chilliwack went grey with
--     six gauges in the group, five of them reporting, because the one row named 08MH047.
--
-- Both are the same mistake: electing a single representative makes the group's answer
-- hostage to that one station. So the group carries its whole roster and the client
-- combines them -- see `useBasinStandings`, which weights by `area_km2` (how much of the
-- group a station actually observes) and its record in the quantity shown (how well its own baseline is known), and
-- averages in probit space using the SAME transform the reach panels use.
--
-- Only stations with a baseline are written. Liveness is the feed's business and changes
-- every half hour; having a record to rank against is static, known here, and disqualifying.
CREATE TABLE basin_member (basin_id TEXT NOT NULL,
                           station TEXT NOT NULL,
                           area_km2 REAL,          -- the station's catchment
                           -- its record per quantity (T110, `record_years`): the Flow
                           -- field weighs discharge, the Level field level. One `years`
                           -- column held whichever gauge_stats row came last (level).
                           discharge_years INTEGER NOT NULL,
                           level_years INTEGER NOT NULL,
                           regulated INTEGER NOT NULL,   -- a dam governs it (HYDAT), as panel_member's
                           inside_km2 REAL NOT NULL,     -- its land that lies in this group (T1857, `land_inside`)
                           PRIMARY KEY (basin_id, station)) WITHOUT ROWID;

-- (T376) THE WATERSHED GROUPS BY NAME AND BY PLACE (pipeline/deliver/bundle/basin_grid.py): every group's
-- name as sourced (WATERSHED_GROUP_NAME), and a grid that says which group a point is in -- the
-- Conditions map's centre, a water's own place. Copied whole into the release's `conditions`.
CREATE TABLE basin (ix INTEGER PRIMARY KEY,
                    basin_id TEXT NOT NULL UNIQUE,   -- the tiles' basin_id (WATERSHED_GROUP_CODE)
                    name TEXT NOT NULL);             -- WATERSHED_GROUP_NAME, as sourced
CREATE TABLE basin_frame (w REAL NOT NULL, s REAL NOT NULL, dlon REAL NOT NULL, dlat REAL NOT NULL,
                          cols INTEGER NOT NULL, rows INTEGER NOT NULL);
-- one row per grid row, south to north: LEB128 (run length, basin.ix) pairs west to east; ix 0 = no group
CREATE TABLE basin_grid (row INTEGER PRIMARY KEY, b BLOB NOT NULL);

-- A station on a lake, linked to the lake. No trust band: there is no fraction of a level,
-- so the gauge is either on this water or it is not.
CREATE TABLE lake_gauge (item_id TEXT NOT NULL, station TEXT NOT NULL,
                         PRIMARY KEY (item_id, station)) WITHOUT ROWID;

-- Only for sections inside some gauge's shed. The contract cuts the rest: the sole use is
-- tracing a tap down to its gauge, and 2.02M pointers become ~119k.
--
-- `down_id` MAY NAME A SECTION WITH NO ROW OF ITS OWN — measured, 33,454 of 119,271 do.
-- This comment used to claim otherwise ("every reach on that path is in the same shed by
-- definition"), which is true walking UPSTREAM-to-gauge and false in general: a shed also
-- runs downstream of its gauge, and the last member's neighbour is outside it. A trace that
-- runs out of pointers has reached the edge of what any gauge speaks for; that is the
-- answer, not missing data, and the client must render it as the end of the chain.
--
-- (T252) CLOSED DOWNSTREAM: a pointer's target has a pointer of its own, to the sea or the edge of the atlas — seeded
-- with shed members only, the walk used to end at the first section that was not one, a LAKE above all (Pitt Lake: the
-- upper Pitt never reached the Alouette's gauge). `len`: the reach's length along the flow path in units of
-- `shed.DOWN_LEN_UNIT_M` (a lake: its through-line's measure window, else inflow-to-outlet straight line), summed by the
-- app for "about N km along the river". ADDED LAST, nullable: still down/1, an older release has none.
-- (T296) `lake`: 1 where the reach is a LAKE (`shed.lake_reaches`: a lake polygon not a stream water's), NULL otherwise —
-- a gauge whose route crosses one is reached through standing water and the app weighs it so (`lakeDamped`). ADDED
-- LAST, nullable: still down/1; an older release has none and the app reads a route's lake from its water's kind.
CREATE TABLE section_down (sid INTEGER PRIMARY KEY, down_sid INTEGER NOT NULL, len INTEGER, lake INTEGER);

-- Pentad-sampled percentiles. p0 and p100 are absent on purpose: they do not interpolate
-- (82% error, measured), and a wrong extreme is worse than no extreme.
-- The envelope: what this station's flow USUALLY does, by time of year.
--
-- WHY IT IS HERE WHEN THE FEED INDEX ALREADY SHIPS A PERCENTILE. They answer different
-- questions. The index says "this dot is at the 4th percentile today", which is a NUMBER,
-- computed once by the publisher so every client agrees and the map can paint from a 35 KB
-- file without opening SQLite. This is a SHAPE: it draws the seasonal band behind a
-- hydrograph, and it lets a spot saved last October still say where that day sat -- offline,
-- with no feed, forever.
--
-- Both copies come from ONE producer, `pipeline.gauges.feed.climatology` (the `clim` build stage, per HYDAT
-- release): its clim.json goes to R2 (feeds/live/clim.json), where the feeds Worker ranks every reading against it
-- for the index, and the build snapshots it into here. The Worker never reads the bundle -- the arrows only
-- point one way, which is what keeps the two from drifting.
-- Keyed by PARAMETER as well as station: 440 BC stations publish both a discharge and a
-- level envelope, and they answer different questions. "Is the river low" and "is the river
-- deep" are not the same query, and their units are not comparable, so they are never
-- folded into one distribution.
-- ONE ROW PER ENVELOPE, NOT PER PENTAD, because the envelope is what is always read: the
-- only query is "every pentad for this station and quantity", and `bandAt` wants the whole
-- array. 152,276 rows become 2,398 blobs. Measured:
--
--     73 rows of 5 REAL, WITHOUT ROWID      10.08 MB    26.5 us
--     this                                   4.06 MB    10.1 us
--
-- NOTE THE ROWID. The same blob in a WITHOUT ROWID table came to 9.01 MB, not 4.06: an
-- index b-tree keeps only ~1000 bytes of payload local, so every 1.3 KB envelope spilled
-- and burned a whole 4096-byte overflow page — 3.25 MB of data in 8.98 MB of pages. A rowid
-- table keeps ~4061 local, so the blob stays inline. The UNIQUE index in indexes.sql is what
-- (station, parameter) is looked up by.
--
-- THIS IS THE OPPOSITE CHOICE TO place_water, ON PURPOSE. There the query is "the nearest N",
-- so a blob would have to be fully read to answer it and SQL does the job better. Here the
-- query IS the whole group, so the blob is the answer already decoded. Access pattern
-- decides, not size.
--
-- `bands` is, per pentad, ordered by pentad, little-endian:
--     uint8 pentad, then float32 p10, p25, p50, p75, p90     (21 bytes)
--
-- FLOAT32 IS NOT A ROUNDING. Worst relative error over all 761,380 values is 5.9e-08 —
-- 0.0000009 m3/s on a 15.80 m3/s reading, against a transfer error of +/-11.7 PERCENTILE
-- POINTS. The precision that matters was never in the eighth digit.
CREATE TABLE gauge_clim (station TEXT NOT NULL, parameter TEXT NOT NULL,
                         bands BLOB NOT NULL);

-- What the envelope above is BUILT FROM, so a reader can weigh it.
--
-- "Below normal for the date" means something different backed by 97 years than by 11, and
-- a percentile with no stated record is a number pretending to more authority than it has.
-- These are the facts worth putting on screen next to it: how long the record runs, how
-- many years actually contributed, and how complete they were.
--
-- The floor for publishing an envelope is THREE years, so `years` here is genuinely small
-- for some stations and the reader must be able to see it. Three years supports "low for
-- the date"; it does not support "fourth percentile", and only this row tells them apart.
CREATE TABLE gauge_stats (station TEXT NOT NULL,
                          parameter TEXT NOT NULL,   -- discharge | level
                          from_year INTEGER, to_year INTEGER,
                          years INTEGER,          -- years with any observation
                          days INTEGER,           -- daily observations pooled
                          PRIMARY KEY (station, parameter)) WITHOUT ROWID;

-- stocking ------------------------------------------------------------------------
--
-- THE LINK, AND ONLY THE LINK. `waterbody_id` is FIDQ's own stable TEXT key, so the feed is
-- addressed by it and nothing here has to change when a release is added. What was stocked,
-- when, how many and how big is feed data on a weekly clock:
--
--     stocking/index.json           {waterbody_id: last release date}  -- map recency
--     stocking/{waterbody_id}.json  every release ever for that water  -- one fetch, on tap
--
-- `matched_by` carries the same provenance discipline as `gauge`: FIDQ names a water the
-- way an angler does and the FWA names it the way a surveyor does, so some of these will
-- always lean on a curated alias, and a link leaning on one should be visible as such.
CREATE TABLE stock_water (waterbody_id TEXT PRIMARY KEY, item_id TEXT,
                          name TEXT NOT NULL, lon REAL, lat REAL,
                          matched_by TEXT, match_m REAL) WITHOUT ROWID;

-- Species and life stage as integers against a dictionary, because "Rainbow Trout" written
-- out 200,000 times is 3.4 MB of one string. The feed carries the codes; this decodes them.
CREATE TABLE stock_code (kind TEXT NOT NULL, code INTEGER NOT NULL, label TEXT NOT NULL,
                         PRIMARY KEY (kind, code)) WITHOUT ROWID;   -- kind: species | stage

-- lakes ---------------------------------------------------------------------------
CREATE TABLE chart (item_id TEXT, name TEXT, chart_id TEXT, title TEXT, kind TEXT,
                    drafted TEXT, scale INTEGER, area_km2 REAL, pdf TEXT);
-- RETIRED, kept until the FIDQ fetch lands so nothing silently loses a table. It is keyed
-- on a NAME, which is exactly the join that cannot be trusted: two lakes share a name and
-- neither gets the right fish. `stock_water` + the stocking feed replace it.
CREATE TABLE release (name TEXT NOT NULL, date TEXT, species TEXT, count INTEGER, stage TEXT);

-- precomputes ---------------------------------------------------------------------
-- place_id is NOT the name. 373 names repeat in the gazetteer, so keying on it made
-- INSERT OR REPLACE last-write-wins and destroyed 532 places — and because the fetch sorts
-- least-important-last, the survivor was the wrong one: "Hope" resolved to a hamlet in
-- Idaho instead of the BC town, and "Richmond" to a Calgary suburb.
-- An INTEGER key, because place_water carries it 350,000 times. `osm` is the stable
-- natural key (name@lat,lon) so a rebuild maps back to the same place.
CREATE TABLE place (place_id INTEGER PRIMARY KEY, osm TEXT NOT NULL, name TEXT, kind TEXT,
                    pop INTEGER, lat REAL, lon REAL);

-- Measured to every named WATERBODY, not to every section. That is what makes the full
-- matrix cheap enough to just compute rather than approximate. (T1839) Tidal sections are not measured to, so a
-- water that is all tidal is in no town's list; a lake with no line is measured to its outline.
--
-- NEVER KEYED ON THE DISPLAY NAME: joining a precompute back to a water by its NAME is the
-- classic silent mismatch. It is keyed on `item.ord`, which resolves to item_id in the same
-- join that fetches the name — and item_id is the id that survives a rebuild (99.88%, AGENTS
-- rule 5), which ord deliberately is not. No name column either: it is `item.name`, and
-- duplicating it across 379,673 rows cost more than the whole rest of the bundle.
--
-- THREE INTEGERS, AND THE TABLE IS ITS OWN INDEX. This was (place_id, item_id TEXT, km REAL)
-- with a separate `water_by_place(place_id, km)` index, and the pair cost 20.9 MB — a third
-- of the entire bundle. Measured, on the real 379,673 rows:
--
--     today (TEXT id + REAL km + index)        20.88 MB     21 us
--     WITHOUT ROWID, same columns              12.17 MB     18 us
--     this                                      4.94 MB     14 us
--     one packed blob per place                 2.33 MB     25 us
--
-- Smaller AND faster, which is not a trade: the win is fewer pages, and on the web every
-- statement is an HTTP range request. The blob was smaller still and was rejected — it buys
-- 2.6 MB by making the rows unreadable to the sqlite CLI, to a test, and to any question we
-- have not thought of yet, such as "which places are near this water".
--
-- `ckm` IS CENTIKM AND IS LOSSLESS. Every distance was already rounded to two decimals and
-- capped at 25.00 km, so 0..2500 is the same number in 2 bytes rather than 8 — not a coarser
-- one. `ord` is item.ord, a storage handle; the caller joins for the id and the name.
CREATE TABLE place_water (place_id INTEGER NOT NULL,
                          ckm INTEGER NOT NULL,     -- hundredths of a km, 0..2500
                          ord INTEGER NOT NULL,     -- item.ord, NOT an item_id
                          PRIMARY KEY (place_id, ckm, ord)) WITHOUT ROWID;

-- ACCESS (T54) — the land a section runs through that the public may not enter (tier 'no_access': the
-- `no_access` tile layer's kind 'closed', e.g. the Coquitlam, Seymour and Capilano watersheds), or may
-- enter only with leave ('permit': that layer's kind 'permit'; 'reserve': `indigenous_land`; 'private':
-- the dissolved `parcel` polygon). NOT REGULATION: no status reads it. Measured by
-- pipeline/deliver/bundle/access.py against the TILES' OWN polygons and section geometry (one vintage),
-- as the share of the section inside (length for a line, area for a polygon) — a section partly inside
-- is marked with its share, never cut. `name` drops the OSM id suffix; '' is a nameless polygon (the
-- private one is always ''). The app decides "mostly inside" (@app/core access.ts).
CREATE TABLE access_area (ix      INTEGER PRIMARY KEY,
                          tier    TEXT NOT NULL CHECK (tier IN ('no_access', 'permit', 'reserve', 'private')),
                          area_id TEXT NOT NULL,
                          name    TEXT NOT NULL);
CREATE TABLE section_access (sid      INTEGER NOT NULL,
                             area     INTEGER NOT NULL REFERENCES access_area (ix),
                             permille INTEGER NOT NULL CHECK (permille BETWEEN 1 AND 1000),
                             PRIMARY KEY (sid, area)) WITHOUT ROWID;
-- (T387) each NAMED section's length along the water, whole metres, from the same tile geometry (access.py: a line's
-- length; a section drawn only as polygons, half its perimeter). What a part's access share weighs its sections by;
-- copied into `part_section.m` by the derived step.
CREATE TABLE section_length (sid INTEGER PRIMARY KEY,
                             m   INTEGER NOT NULL CHECK (m >= 0)) WITHOUT ROWID;
-- (T561) the share of each section inside the UNION of the no-access polygons (they nest: summing the per-area rows
-- counted an overlap twice and read up to 2000 permille). What `access.mostly_inside` (the fourth colour, the part
-- grouping) decides from; `section_access` keeps the per-area rows for naming.
CREATE TABLE section_no_access (sid      INTEGER PRIMARY KEY,
                                permille INTEGER NOT NULL CHECK (permille BETWEEN 1 AND 1000)) WITHOUT ROWID;
-- (T1357) the UNION share of every tier, ROUNDED DOWN (never below 1): the reserve layer holds a reserve and its
-- nation's land over it, so the per-area rows overlap; and the tags say "All" at 99.5%, which a share rounded up from
-- 99.45% would claim. What the access tags (pipeline/deliver/answers/access/) pool; `section_no_access` stays rounded
-- for the map colour.
CREATE TABLE section_land (sid      INTEGER NOT NULL,
                           tier     TEXT NOT NULL CHECK (tier IN ('no_access', 'permit', 'reserve', 'private')),
                           permille INTEGER NOT NULL CHECK (permille BETWEEN 1 AND 1000),
                           PRIMARY KEY (sid, tier)) WITHOUT ROWID;

-- THE BOOK'S OWN WORDS the glossary quotes (plan 2.14, audit F29): the p.80 definitions, the p.4 legend and each
-- region's title, copied from the curated transcription (`CURATED.regulations.reference`) by
-- pipeline/deliver/bundle/glossary_source.py, so the answers quote the book this bundle was built from and open no
-- curated file at run time. kind: definition | legend | region; term: the term lower case, or the region code.
CREATE TABLE glossary_source (kind TEXT NOT NULL CHECK (kind IN ('definition', 'legend', 'region')),
                              term TEXT NOT NULL,
                              text TEXT NOT NULL,
                              PRIMARY KEY (kind, term)) WITHOUT ROWID;

-- THE DFO SALMON (T211): the federal salmon rules, read once by pipeline/deliver/salmon.py — `salmon_doc` 'payload' is
-- the release file's JSON half (chains of DFO locations, narrowest first, each with its per-species verdicts, gear lines
-- and map status per day of the year; the locations with no extent under their water's items), `salmon_section` each
-- placed section's chain. Not provincial regulation: no status reads it; the Salmon card and colouring do.
CREATE TABLE salmon_doc (k TEXT PRIMARY KEY, j TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE salmon_section (sid INTEGER PRIMARY KEY, chain INTEGER NOT NULL) WITHOUT ROWID;
-- (T1140, owner 2026-11-25) a part with NO main stem measured against one area of the atlas's catalogue
-- (`side_channels.inside_rows`: its lines by length, its polygons by area, every section measured). `how` 'inside': at
-- least 95 % of every shape in it ("<water> inside <area>"); 'at': at least 95 % of its lines in it while a polygon section
-- straddles its edge ("<water> at <area>"). `share`: the lines' share. A part neither has no row. (T1172) `cut`: 1 for an
-- area the atlas cuts streams at, 0 for a membership-only park, WMA, ecological reserve or national park; every such
-- area is measured, reviewed or not (the answers step: the subtitle says it always, the name for a reviewed pair).
-- (T1199 PR 2) THE CUT AREAS WHOSE RULE A PART CARRIES: its area's registry item holds every section of it
-- (`side_channels.area_held_rows`; every cut area a part's ends can name, a region aside). Read by the answers step: a
-- stretch between two crossings of an area's edge is said "Within <area>" only then, else "Outside <area> (between its
-- boundaries)" (RULINGS E36).
CREATE TABLE part_area_held (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL, area TEXT NOT NULL,
                             PRIMARY KEY (ord, part_ix, area)) WITHOUT ROWID;
-- (T1199 PR 2, review) every cut area a part's end can name (a region aside), holding water or not: the vocabulary the
-- answers step checks each `area:<name>` end token of a stretch between two crossings against (`part.area_key`)
CREATE TABLE cut_area (area TEXT PRIMARY KEY) WITHOUT ROWID;
-- (T1191) THE CATALOGUE'S PLACES, as the place facts name them (`side_channels.area_place_rows`): every area of
-- `area_catalog.gpkg` that is a place: one the atlas cuts at (not a region, MU group or sign zone), or a
-- membership-only park, WMA, ecological reserve or national park (`MEMBERSHIP_PLACES`). `area_id` the catalogue's own
-- key (`area:<kind>:<slug>`, the one a rule's extent names), `name` its catalogue name (the one `part_area_held`,
-- `part_inside` and the `area:<name>` end tokens carry), `kind` the catalogue kind, `cut` 1 where the atlas cuts at it.
CREATE TABLE area_place (area_id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
                         cut INTEGER NOT NULL CHECK (cut IN (0, 1))) WITHOUT ROWID;
-- (T1191) THE SHARE OF A PART IN AN AREA, measured on its shapes (`side_channels.part_area_rows`): every listed part
-- against every membership-only place of `area_place`, and a part of a water that is not a stream (a lake is never
-- cut) against the cut places too; a stream's cut areas are binary, said by `part_area_held` (T1199: the cut decides).
-- `share`: its lines' length share, or (no lines) its polygons' area share; a row only from `PART_AREA_MIN` up.
CREATE TABLE part_area (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL, area_id TEXT NOT NULL, share REAL NOT NULL,
                        PRIMARY KEY (ord, part_ix, area_id)) WITHOUT ROWID;
CREATE TABLE part_inside (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL, area TEXT NOT NULL, share REAL NOT NULL,
                          how TEXT NOT NULL CHECK (how IN ('inside', 'at')), cut INTEGER NOT NULL CHECK (cut IN (0, 1)),
                          PRIMARY KEY (ord, part_ix)) WITHOUT ROWID;
-- (T1140) WHERE A SIDE CHANNEL JOINS ITS RIVER, measured on the shapes where the flow does not say it
-- (`side_channels.write`): `m` the main stem's measure from the mouth (both ends of the section, as `section_span` holds a
-- side channel's), `lo` a named lake its lower end flows into (`lake_inlet:<item>`). Read by the export's runs only
-- (`export.read.with_joins`); `section_span` keeps the flow's own measures, which number the parts in river order.
-- `how` 'join' where the channel's end meets the main line (within the snap limit, or touching a water body of the river);
-- 'nearest' (coordinator's proposal 2026-11-25) for one that meets neither: the main line's nearest point. Every label says
-- "N km from the mouth", no verb (T1172). NULL for a lake end alone.
CREATE TABLE section_join (sid INTEGER PRIMARY KEY, m INTEGER, lo TEXT, how TEXT) WITHOUT ROWID;
-- (T1140 proposal, coordinator 2026-11-25, under the owner's "do whatever makes our current state decent until this is
-- fixed in hardening") a part made ONLY of added-stream lines (negative blk, `section_measure`) that carry their OWN name,
-- one name, not the water's: that name (the atlas graph's name tuple for the blk) and the municipality its source
-- names (from the water's `name_source.label` for it; column `label`). `answers.display` names it "<water>: <name>
-- (<municipality>)": Noons Creek's part that is Port Moody's Turner Creek, filed with it until the refile.
CREATE TABLE part_own_name (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL, name TEXT NOT NULL, label TEXT NOT NULL,
                            PRIMARY KEY (ord, part_ix)) WITHOUT ROWID;
