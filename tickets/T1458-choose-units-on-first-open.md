# T1458 — Choose units on first open; change them later in Settings

Status: OPEN — pictures first (a new look)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1458 | Choose units on first open; change them later in Settings | OPEN | — | web pictures, owner pick, then build on both engines |

Source: owner, 2026-12-07, answering T1403 item 4 (depth lines): "a chosen unit but maybe we should add a set up
settings on first load to have user select units for app then in settings they could change it later".

## Work
1. List every unit the app shows (depth, length and size limits, distance, temperature, flow) and which setting, if
   any, drives each today (Depth units exists; T1403 item 4 makes the depth lines follow it).
2. Pictures, web first (owner 12-05): where the first-open choice sits (its own step at first open, or a line on the
   first map view), its words (plain for ESL), and the Settings row that changes it later. Options A-D, recommended
   first. Nothing is built before the owner picks.
3. Build after the pick: one stored choice, read by every unit on both maps and every page; the default for a reader
   who skips it named in the ticket.

## Acceptance
On first open the reader picks metric or imperial (or skips, getting the named default); every unit follows it; Settings
changes it later; web and both phones (Mapbox).

Severity: low. Depends: T1403 item 4. Size: M. Owner: the look (pictures first).
