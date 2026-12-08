# T1111 — The More page refreshes by pulling down, like the other pages

Status: PARTIAL — 0.12.0 (T1411 step 5: behaviour built). left (Claude): a pull by hand on the iPhone simulator

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1111 | The More page refreshes by pulling down, like the other pages | PARTIAL — 0.12.0 | 1d38a0e6d (#689) | a pull by hand on the iPhone simulator |

Source: owner 2026-11-25 ~00:55 (planning chat), verbatim: "more page should have refresh by swipping down standard."

## Work
1. Pull-to-refresh on the More page with the same control and the same action as the other pages (check for a
   newer data release and the feeds; one refresh path, `one-load-path-per-screen`), with the same shown result
   ("Up to date" / what was updated / the failure, reported).
2. List every other scrolling page that lacks it and add it or say why not (a page with nothing to refresh).
3. Component test for the gesture's action on More; emulator check.

## Acceptance
Pulling down on More runs the same refresh as elsewhere and shows its result; the list of pages is in the PR.

Severity: low. Release: 0.9.2 (the planning chat's proposal). Model: Sonnet. Size: S. Owner: no.

## Findings (T1411 step 5, behaviour lane)
Item 2 (the list): NO page in the app has a pull-to-refresh today; the phrase "like the other pages" has nothing behind it.
Spots has a refresh button (`onRefreshSpots`), the map and More's Data block have the sync button. Scrolling pages: More,
Spots, spot and visit pages, water pages, Help, glossary, Offline, Notifications, Settings, Sources. Only More is asked for.
Built: More's scroll view carries the system's `RefreshControl`, which runs the sync button's own action (`onSync`, one
path) and spins while `sync.kind === "checking"`; the Data block says the result as it does for a tap. The control is phone-only (`menu/pullRefresh.native.tsx`; the web file returns none, since react-native-web wraps a scroll view that has a refresh control in a View that stops it scrolling) and uses the system's default look (owner: standard). No new words. Tests `menu/MoreRefresh.native.test.tsx`, `MoreRefresh.web.test.tsx`.
Left: emulator/iPhone check that the pull reaches the refresh and the result shows. Owner may want the other pages (a choice).

## Phone proof (2026-12-07, main chat, #689 build installed over on the kept devices)
- n1_pixel_mapbox: pulling down the More page refreshes, and the Refresh data row shows its check mark. Passes.
- n1_iphone_mapbox: NOT proven. Maestro's scripted pull showed no change, which may be Maestro's swipe on a
  ScrollView rather than the app. Left: one pull by hand on the simulator (Simulator's mouse drag), on heavy-job-2.lock.
