# T1553 — The Runs key's "Passing through" row shows the dash the map draws

Status: IN REVIEW — owner: see ## Owner (look at the dashed 'Passing through' key swatch on rc.3); merged #867 #876

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1553 | Runs key: the "Passing through" swatch is a dashed line like the stream on the map, not a plain colour | IN REVIEW | feat/T1553-T1556-T1548-map d5950e792 (PR below) | owner: look at the dashed 'Passing through' key swatch on rc.3 |

Source: owner 2026-12-13 ~03:10 UTC (rc.2, internal), verbatim: "also for the runs key passing through just shows color not that it
is dotted line instead."

What is wrong: on the Runs map a stream with a run passing through is drawn DASHED in `color.run.pass` (T261:
`layers.source.json`, "the streams take over at the handover with the dash"). The key (`core/src/mapKey.ts` `runs.rows`, state
`pass`) draws a plain colour swatch, so the key does not say the line is dashed (rule: every key whole and true to the mark).
Below the handover the watershed fill has no dash (a polygon cannot carry one): the row's swatch should show both, or the key
should follow the zoom; default: the dashed line swatch (the shared `LegendRow` / `Swatch` line-with-dash form, as other dashed
key rows draw it), and say in the proof which the field shows.

Proof: web 1280 and phone 360, Runs tab above and below the handover, light / dark / cvd; `tools/system-text-labels.test.ts`.

Built: `InfoKey.tsx` draws the "Passing through" row with `DottedSwatch` (the same dash form as the depth key's "past shore" row); the
other three rows stay solid. The key is one row for every zoom: below the handover the watershed fill has no dash (a polygon cannot
carry one), the key row still shows the line's dash, which is what the stream wears at and above the handover.

## Owner

- [ ] 2026-12-13 — Look at the Runs key pictures: is the dashed "Passing through" swatch what you wanted? (web 1280, phone 360; the watershed fill below the handover has no dash, the key row keeps it).
