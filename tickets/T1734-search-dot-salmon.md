# T1734 — Search dots answer for salmon while the map does

Status: PARTIAL — built, in its pull request; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1734 | Search dots answer for salmon while the map does | PARTIAL | — | owner: see ## Owner |

Release: next release
Affects: both apps

Source: r8-stories-3 of the bug hunt of 2026-12-22. Dawson said yes on the All findings page (2026-12-22, no note). A yes is "it is a bug",
not an agreement to a look.

- The bug: with the map set to Salmon, the dots in search kept the Game fish colours. Orange is "Check DFO" in the Salmon key, so the
  Fraser, drawn closed, looked unsettled.
- Now a row in the Salmon view wears the map's salmon answer for that day, in the key's colours, and says it in the key's words.
- A river whose parts differ (the Chilliwack: lower half open, upper half closed) has one dot per answer. A one-bank place counts too: the map draws half the line in it.
- While the salmon file or the river's stretches are being read, the row has no dot.

## Owner
- [ ] 2026-12-22 — Pick how a river with different parts looks in the Salmon search list: A a dot for each answer (built), B no dot.
