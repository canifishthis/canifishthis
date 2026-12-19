# T1318 — A better best-day prediction for a spot, from conditions and the angler's ratings
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1318 | A better best-day prediction for a spot, from conditions and the angler's ratings | OPEN | — | after 0.10.0: research note and options to the owner before any code |

Release: future
Affects: mobile app

Owner 2026-11-29: "We will also want to use fish prediction basic ideas with pressure etc to be able to better predict best day based on the previous conditions. This model will need a lot of thought I think and looking at research papers." And, on ratings (T1317 F): "Then we could try to predict the clarity from that."
Today: "The next few days" scores each day by how alike it is to the angler's rated visits (flow and three-day rain first, then cloud and pressure, then air temperature and wind).
Work: 1. a research note first: what the published work supports for river and lake fishing (pressure and its trend, flow and its change, water temperature, turbidity after rain, light, season, run timing), each with its source and how strong the evidence is; what is folklore is said so. 2. options to the owner: keep likeness-to-your-visits and add a general prior for anglers with few visits; a clarity estimate from rain, flow change and the angler's clarity stars; how each is explained in plain words on the page. 3. honesty rules: never a promise of fish, the uncertainty is shown, nothing leaves the phone that does not today, and with too little data the page says so.
Acceptance: the note with sources; the owner's pick; then a model whose every input and weight is listed on the page's "how this is worked out" fold and pinned by tests on made-up visits.
Depends: T1317 (the two ratings; clarity is 5 drops with words, owner 2026-11-30). Size: L. Owner: picks the model. Default: n/a.
