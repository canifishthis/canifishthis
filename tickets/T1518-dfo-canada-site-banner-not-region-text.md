# T1518 — the Canada.ca site banner is not a DFO region's header text

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1518 | DFO feed: a Canada.ca site-wide banner stays out of every region's header and the angler card; one quiet worker line instead | OPEN | — | find the banner's container, build, tests (Opus lane) |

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
