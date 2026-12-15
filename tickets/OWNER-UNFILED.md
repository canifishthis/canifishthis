# Owner asks with no ticket yet (T1081)

Things only the owner can do that belong to no open ticket. One `## <title>` section each, owner lines as in README.md
("Owner blocks"). The planning chat numbers a ticket for a section, moves its lines into that ticket's `## Owner`
block and deletes the section here. `node app/tools/ledger.mjs` lists the open lines in `views/OWNER.md`.

## T1146 follow-ups (side channels)
- [x] 2026-11-25 — T1146 group D: Strathcona Park is membership-only (`cut: false`), so ~365 straddling sections carry the park rule up to ~478 km outside the park (Rees Creek on 9.6 km from a 31 m overlap). Cut the park at its boundary (curated + atlas rebuild; Burman, Bedwell, Rees and probably Comox channels then merge) or keep it as is? Default: keep as is. → the cut, in the 0.10.0 re-cut: "Hold the re-cut for all of them" (2026-11-26; T1240 class 2, T1149)
- [x] 2026-11-25 — T1146: is Strathcona-Westmin Park part of "Strathcona Park waters"? Thelwood Creek's channels lie in it, outside Strathcona Park. Default: no (as bound today). → "Yes, treat it as Strathcona Park (Recommended)" (2026-11-27, T1240)
- [x] 2026-11-25 — T1146: look at the MacMillan Creek channel draining into Diana Lake (360244113:889, 815 m): it now carries the Skeena bait ban because FWA and the registry call it MacMillan Creek; say if it should not. → "how does it flow out? need map etc to know how to handle" (2026-11-27); with the map: "not into skeena also i dont know how the side channel happened but why does it not have the same regs as the rest of the creek?" (2026-11-27); with the rules compared: "so we jsut decided that macmillan doesnt get skeena riles so this is mute but why did tribugtary not go to that part? seems weird. it should have been same before" (2026-11-27); asked once more: "i thought we went over this??" (2026-11-28). Decision: the channel is not Skeena water and does not take the Skeena River's own row. Reading: nothing changes for the angler (the Skeena-Nass bait ban binds it by its code; salmon reads DFO's Kloiya place); built after 0.10.0 with the outflow guard (T1164 item 2) unless he pulls it in; it reverses T1146 for this one channel. His "why": before T1146 the walk climbed only upstream, so a channel that leaves and never rejoins was not reached.

## Remove the machine-wide Gradle Metaspace workaround (T1058 follow-up)
- [ ] 2026-11-24 — T1058 follow-up: open `~/.gradle/gradle.properties` and delete the Metaspace line you added for the hang (the repo sets the same value now, PR #155; `build-apk.sh` prints a note while it is there). Nothing breaks if you leave it.

## Turn off the Copilot coding agent
- [ ] 2026-11-21 — Repo Settings > Copilot: turn off the Copilot coding agent (its environment is already deleted).

## Cloudflare Bots / JavaScript Detections (optional)
- [ ] 2026-11-22 — The Chrome "StorageType.persistent" warning on the site comes from Cloudflare's injected bot script: turn off Cloudflare Bots / JavaScript Detections to silence it.

## Re-issue the feeds worker's GitHub token before it expires (2027-11-25)
- [ ] 2026-11-25 — The worker's GitHub token on the new org expires 2027-11-25 (your words: "365 days away is expiry"). Two weeks before: re-issue it on the org, `wrangler secret put` on staging and production, run check-github on each.

## Forecast days with only CLEVER (from T1278, closed 2026-12-03)
- [x] 2026-11-28 — For a LATER release (not built now): the genuine upstream pulses, 12 stations on days 4-10 where the Centre's CLEVER model is the only one and starts 6-8 times below the observed flow. Options: (A, recommended to decide after seeing the 12) mark such days low-confidence in the feed and the app; (B) scale CLEVER onto the gauge like COFFEE, so the day reads on the observed level; (C) leave as is (the day is the model's honest word, however odd). → "Mark low-confidence (Recommended)" (2026-12-03)

## Treble and barbed hooks: the words (T1051, closed 2026-12-15)
- [ ] 2026-11-24 — The two partial wordings: "Treble hooks allowed" (barbless required, Quesnel Lake) and "Barbed hooks allowed" (single hook required, 37 lakes). Built as written. Default: as built. (from T1051)
- [ ] 2026-11-24 — The info sheet "Treble and barbed hooks": its title and plain words. Built as shown. Default: as built. (from T1051)
- [ ] 2026-11-24 — The lakes where one part holds a single barbless hook (Francois, Upper Arrow, Pitt; Mahood Jul-Dec): A) "Treble and barbed hooks allowed, except in some spots (see above)"; B) "Treble and barbed hooks allowed in most of the lake; a single barbless hook in some spots (see above)"; C) no line (as now). Default: C. (from T1051)

## Send the letter to Mapbox (T1155, closed 2026-12-15)
- [ ] 2026-11-25 — T1155 Work 4: the written confirmation from Mapbox (offline tile regions are covered under the monthly-user plan; "no redistribution" read for an open-source app) is yours to send to Mapbox support. The draft is in git history: `git show aa07a5250:tickets/T1155-files/merged.md`, section "Moved from this page: the letter to Mapbox". Default: send it before any production Mapbox use grows past the free tier. (from T1155)

## Config clean-up: review-tool tunables, and finds left (T1192, closed 2026-12-15)
- [ ] 2026-11-27 — The review tool's tunables (backups kept 500 / 60 days / 120 s burst, debounces): a `review_app:` block in config.yaml, or code constants (the table in tools/curation-review/API.md)? Default: kept as code constants. (from T1192)
- [ ] 2026-12-15 — T1192 left finds that are work, not questions (full text: `tickets/archive/closed-2026.tar.gz`: T1192-config-clean-up.md, the lines marked `[ ]`): writers still undeclared (`build-manifest.json`, `build-logs/`, `deliver-cache/`, generated `release/`); retire `project_config.py`; each file's `kind` as schema data on `At`; `closed_areas.json` absent reads as none; a stage-key pin test. Say if the config work should go on; then Claude files one ticket. Default: no. (from T1192)

## Size limits: "(20 in)" from the book or the exact "(19.7 in)" (T1458, closed 2026-12-15)
- [ ] 2026-12-08 — The regulations data already prints rounded inches ("50 cm (20 in) or less", Vedder River), under Metric too. Keep the data's "(20 in)" as it is (built), rewrite it to the exact "(19.7 in)", or hide inches under Metric? Both of the last two change data words. Default: keep. (from T1458; his 2026-12-08 pick "A: keep printed" covers the book's own words; this asks about the choice for the whole data.) Also open as work, not a question: flow, level and search distances do not follow the Units setting.

## Trout table loose ends: two rule questions (T810, closed 2026-12-15)
- [ ] 2026-11-18 — Kaslo / Keen: does the T3a rule (Lardeau, Duncan lift) stand? The follow-up was asked and never closed. Default: it stands as built. (from T810)
- [ ] 2026-11-18 — Madden Creek's DV clause: does the DV 2 sit outside the general 2 (two separate limits), or inside it? Default: as built. (from T810)
