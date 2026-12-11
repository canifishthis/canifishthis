# T1495 — The Salmon / Game fish switch on the Rules map shows no spinner while the map loads

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1495 | no spinner in the Salmon / Game fish switch while the Rules map loads: its shape never changes | OPEN | — | all |

Source: owner 2026-12-09, verbatim: "when the map is loading on rules tabe we shouldn't have a spinner on the button
for toggling between salmon and game fish. It causes it to be a little jerky changing shape. This is all for 0.12.1".

What to do:
1. Find where the switch draws a spinner while the map loads (start: `app/apps/mobile/src/App.tsx` and the switch's
   component; T856's shell test covers the switch) and remove it. The switch keeps one size and shape in every state.
2. Loading stays visible somewhere that does not move the switch (the map's own loading state), never a silent wait
   (AGENTS W46: no silent fallbacks).
3. A test that the switch's size is the same while the map loads and after; a before / after picture for the owner.
   Both engines (web and phone).
