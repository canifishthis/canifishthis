# T1465 — The web's feed gate and boot gate use the app version, and the web says "reload"

Status: OPEN — the code half is a Claude step; the web wording waits for the owner's pick Into 0.12.1 (owner 2026-12-15, T1599: small leftovers, "split").

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1465 | The web's feed gate and boot gate use the app version, and the web says "reload" | OPEN — 0.12.1 | — | 0.12.1: gate both, with tests; owner picks the web words |

Source: the independent review of T1064 item 2 (b012/5a-followups, 2026-12-08). T1064 item 2 gave the web's
in-session release apply its app version, because a tab left open across a site deploy runs old code. Two other web
paths still pass no version:

1. `app/apps/mobile/src/App.tsx` `createFeedGate(WEB && RELEASE_GATE !== "1" ? null : APP_VERSION)`: an open old tab
   still applies a gauge, in-season or run-timing index stamped for a newer app. Check what minimum the feeds worker
   stamps first.
2. The web's boot (`appVersion` only on phones): a fresh load runs the site's newest code, so this matters only if the
   site can lag the data. Decide with that in mind; say why if it stays ungated.

Web wording: on `app-too-old` the web now shows the phone's words ("New data needs the latest app.", "Update the app
to get new regulations") with no button. The web's fix is to reload the page. A web-only line, e.g. "Reload the page to
get new regulations.", is a UI word change: propose it to the owner (web first, plain words for ESL readers).

Proof: a test per gate, mutation-proved; a picture of the web's prompt.
