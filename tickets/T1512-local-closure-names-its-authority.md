# T1512 — A water closed by a local authority says who closed it (Lost Lagoon: the Vancouver Park Board, not the Synopsis)

Status: IN REVIEW — owner: see ## Owner (check the local-closure page on rc.3); merged #803 #815

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1512 | a local closure's page names its authority and quote; never "B.C. SYNOPSIS" or "The B.C. Synopsis row ... reads" | IN REVIEW | b91433dc5, 744bfe20e, 520dda72b | owner: check the local-closure page on rc.3 |

Source: owner 2026-12-09, phone screenshot of Lost Lagoon → Rules (0.12.0 Play internal, versionCode 52), verbatim:
"Wasn't synopsis it is the municipal that has it closed."

What the screenshot shows (Android): "Closed all year"; the block "SALMON AND GAME FISH" tagged "B.C. SYNOPSIS";
"Closed to all fishing all year, salmon included"; then "The B.C. Synopsis row for Lost Lagoon reads "No Fishing"."
tagged "Federal / parks"; Source StanleyParkVan.com, Who says so.

What the data says (right): Lost Lagoon is `data/curated/regulations/local_closures/region-2.json` (T981, owner
2026-11-21 "Lost Lagoon only for now"): authority body "Vancouver Board of Parks and Recreation", instrument "Stanley
Park rules, as StanleyParkVan.com gives them", quote "Boating, swimming, and fishing are prohibited in Lost Lagoon."
Its `regs_verbatim` "No Fishing" is ours, not a Synopsis row.

Why the page is wrong: the closed banner uses one sentence for every closure, `BOOK_ROW_READS` in
`app/packages/core/src/regs/words.ts:92` ("The ${RULE_BOOK} row for ${row} reads ..."), and the block's source tag
says B.C. SYNOPSIS; the level word comes from words.ts:316 ("-1": "Federal / parks").

What to do:
1. A local-closure entry is told as itself: its tag names the local authority (e.g. "LOCAL" or "Vancouver Park
   Board"), and its line quotes the authority: e.g. "The Vancouver Park Board closes Lost Lagoon: "Boating, swimming,
   and fishing are prohibited in Lost Lagoon."" The owner picks the words (options A-D; plain words, ESL readers).
2. The sentence and tag come from the entry's source (synopsis / local closure / DFO), one function (W46); a test that
   a local closure never prints "Synopsis" and quotes its authority. Check every other local closure the same way
   (today only Lost Lagoon) and the web page (the SEO water page) too.
3. "Federal / parks" for a municipal park: check the level word for a local closure and fix it if wrong.

## Owner
- [x] 2026-12-10 — Lost Lagoon (Q28: A name the board, quote it / B board in the tag / C local rule, no name) → "A: name the board, quote it (Recommended)". A: tag "LOCAL RULE", level "City park"; the pipeline adds the authority's short name to `cited`.
- [ ] 2026-12-11 — Check the built pick on the 0.12.1 internal rc (pictures in the PR); merge follows a second-agent review.

## Built (2026-12-11, lane L1 of the 0.12.1 sweep)
- built (A): tag "Local rule", level "City park", line "The Vancouver Park Board closes Lost Lagoon: “…”"; the curated entry gets `short`, the pipeline ships it as `cited.body`. Shows after a data rebuild (answers step on); before it the line is today's, reported.
