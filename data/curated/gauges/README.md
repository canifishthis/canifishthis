# `gauges/` — where BC's gauges are, and what the owner decided about them

| file | kind | written by | read by |
|---|---|---|---|
| `matches.json` | promoted | `pipeline.gauges.generate.promote` only (one station at a time, `--only`) | atlas, bundle |
| `match_calls.json` | authored | hand (the owner's calls on matches; an INPUT to matching) | `pipeline.gauges.generate.match` |
| `tidal_stations.json` | authored | hand | bundle (`gauge.tidal`) |
| `backwater_stations.json` | authored | hand | bundle (`gauge.backwater`) |
| `own_level_parts.json` | authored | hand | bundle (`lake_gauge`) |
| `diversion_stations.json` | authored | hand | bundle (`gauge.diversion`, the intake placement; T696) |
| `datum_change_stations.json` | proposed / authored | `pipeline.common.curated_write` only (rows enter `proposed`; the owner accepts) | `pipeline.gauges.feed.datum` → climatology (only `accepted` rows move a level record onto today's zero; T1047) |

The review QUEUE (matches promote did not promote) is machine output: `data/generated/gauges/candidates.json`
(committed, so `check_curated --ci` sees it in CI). The datum / relocation remarks HYDAT holds for the roster, parsed
(`python -m pipeline.tools.audit.datum_remarks`), are machine PROPOSALS too: `data/generated/gauges/datum_proposals.json`. Never regenerate `matches.json` to "check something":
`python -m pipeline.tools.audit.check_curated` says whether it is stale and prints the command.

The datum changes the owner accepted, one section per station (Environment Canada's note verbatim, the date and offset,
what the app showed before and after, pictures, the one-command undo): `pipeline/docs/GAUGE-DATUM-CHANGES.md`.
Set a row: `python -m pipeline.gauges.feed.datum --set <station> <status> ...` (through `curated_write`).
