# T1518 — the Canada.ca site banner is not a DFO region's header text

Status: IN REVIEW — owner: see ## Owner (deploy the feeds worker to prod; staging has it since 12-11); merged #764 #765

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1518 | DFO feed: a Canada.ca site-wide banner stays out of every region's header and the angler card; one quiet worker line instead | IN REVIEW | e5d81ea72 | owner: deploy the feeds worker to prod (staging has it) |

Source: owner 2026-12-10, pasting the feeds worker's warning "DFO salmon: header text changed in 7 regions — Regions 1,
3, 4, 5a, 5b, 7, 8", each "Now: Due to an increase in cyber threats, some Government of Canada websites and online
services may be temporarily unavailable. ... please try again later." and "the card shows the new words". Owner:
"we need to handle it better".

Owner pick (2026-12-10, question dialog), verbatim option: "Separate, one line": recognise the Canada.ca site banner by
its page container, keep it out of every region's header and the angler card, and raise one quiet worker line
"Canada.ca site notice on N regions (not a fishing rule)". Region header warnings fire only for DFO's own text.

What to do:
1. Fetch one live region page (`pipeline/regs/dfo_salmon/fetch.py`, read only) and find where the banner sits: the
   Canada.ca site alert container, or inside the `<h1>`..table slice that `header.py` `_items` reads.
2. Recognise it by its container (class / role), never by its words, before `_items` and the header digest; a
   region whose only header change is the banner raises no header warning.
3. The worker digest: one line naming the regions that carry a site notice; not a rule, not on the card.
4. Tests: a page fixture with the banner gives the same header notes and digest as without it; the banner alone
   raises no region warning and one site-notice line. Nothing dropped silently (AGENTS: no silent skips).

## Done (2026-12-10)

- Where it sat: live Region 1 page, `<div class="alert alert-warning">` directly under `<h1 id="wb-cont">`, inside the
  slice `_items` reads. The page's own commented-out history keeps every earlier site/service notice (SHELLI update,
  system maintenance, phone lines, licensing system) in the same container; DFO's own prose box is `alert-info`.
- `parse.py` / `parse.ts`: `_content_slice` / `contentSlice` leave every `alert-warning` div out (nested divs counted);
  `site_notices` / `siteNotices` return its words. Header notes, digest and general text are the same with it as
  without it, so no header warning and nothing on the card.
- `live.py` / `live.ts`: each region keeps `site` in the private state (`DFO_STATE_KEYS`), and the run raises one
  non-urgent `dfo-site:` line "Canada.ca site notice on N regions (not a fishing rule)", its words quoted, keyed by
  regions + words. A banner an earlier run stored as text is no text change. The email gives it its own block, with no
  review step.
- Tests: `pipeline/tests/test_dfo_site_notice_t1518.py`, `app/workers/feeds/test/dfo.site.test.ts`, the vectors'
  `site_banner` case (both languages, `dfo-text:` / `dfo-site:` notices now pinned).
- Second review (Sonnet): a container that never closes swallowed the prose to the table; now it is no notice (fixed,
  both sides, tested). Residual risk, by the owner's design: DFO fishing words put in an `alert-warning` box would
  leave the card and ride the quiet line, quoted in full; on 2026-12-10 every such box (live and commented) was a
  site notice.

## Owner

- [ ] 2026-12-13 — Deploy the feeds worker to prod when you are ready (it holds the Canada.ca banner fix; staging has had it since 2026-12-11).
