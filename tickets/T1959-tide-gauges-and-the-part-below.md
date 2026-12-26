# T1959 — Three more tide gauges, and "Flows into" opens the part below the creek

Status: IN PROGRESS — built; comes with the next data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1959 | Three tide gauges; "Flows into" opens the part below | IN PROGRESS | — | the Mac's data build |

Release: this release
Affects: data

Source: bug hunt, refs `r66-tides-1` and `r75-walk-1`.

**The tide (`r66-tides-1`).** The Courtenay's level went from 2.66 m to 3.88 m in one morning, and the app called it "low" and "high" for
the time of year. Three gauges join `data/curated/gauges/tidal_stations.json`, each with its reason: 08HB083 Courtenay River at 5th Street
Bridge, 08HB087 Comox Harbour at Goose Spit, 08HD022 Campbell River at Campbell River Lodge. (Argonaut Wharf, T1686, was the fourth.) The Level
view says its tide sentence there, and the rank and the alerts go by a whole tide (T1827, T1850).

The check that finds a missing one: `.venv/bin/python -m pipeline.tools.audit.tide_check`. It fits the wave of 12.42 hours to each live
gauge's last two days. On staging's 421 gauges (2026-12-25) it named 08MH024 and 08MH126 only: HYDAT calls those two tidal, and the feed's own
list, which carries them, is not published yet. No flood and no dam's river was named.

**The part below (`r75-walk-1`).** Laib Creek's mouth is where two parts of Cultus Creek meet. "Flows into Cultus Creek" opened the upper part, open
for fishing, while the lower one is closed all year. Both parts touch the mouth, and the nearer one won by a rounding. Now a mouth
that stands at a mark (within 1 m, `AT_CUT_M`) enters the part below it (`topology.below_the_mark`). The build stops, with the names, when an exit
still opens the upper one.

## What moves (worked out on staging's release r-82fc4a03690c, 17,917 links)
| the creek | flows into |
|---|---|
| Laib Creek | Cultus Creek (below: closed all year) |
| Salamander Creek | Brunette River (below: closed all year) |
| Woden Creek; Iltasyuko River; Boulder Creek | Burton Creek; Dean River; Nanaimo River (below: closed a part of the year) |
| Spuzzum Creek | Fraser River (below: 2 trout, not 4, on some dates) |
| Cheslatta River; Banon Creek; White River; Meziadin River; Davie River; Van Creek | Nechako; Chemainus; Kootenay; Nass; Nimpkish; Bull River |
| Babine River; Old Kootenay River Channel; Mutton Creek; Liddell Creek | Skeena; Kootenay; Lussier River; Summit Creek |
| not on the card, the same case | Dragon Creek into the Quesnel River (a bridge 0.2 m from the mouth), Sootheran Creek into the Wolverine River (1 m) |

Contact Creek (Liard River) and Gilnockie Creek (Yahk River) stand 1.0 and 1.1 m from a mark: they may go either way. No other link may
change for this reason, no lake's link does, and no rule changes.

## Owner
- [x] 2026-12-25 — Is it a bug that the tide makes the level "high" or "low" on the Courtenay River and the app does not say so? → yes (findings page,
  `isbug-r66-tides-1`), whose card said "Put three gauges on the list of tide gauges" and "A small check can find a gauge that is missing."
- [x] 2026-12-25 — Is it a bug that "Flows into" on 16 creeks opens the wrong part of the river? → yes (findings page, `isbug-r75-walk-1`), whose
  card said "the link opens the lower part. The build stops when a link opens the upper one."
