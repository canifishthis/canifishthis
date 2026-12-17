# T1465 — The web's feed gate and boot gate use the app version, and the web says "reload"

Status: OPEN — the code half is a Claude step; the web wording waits for the owner's pick Into 1.0.1 (owner 2026-12-15, T1599: small leftovers, "split").

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1465 | The web's feed gate and boot gate use the app version, and the web says "reload" | OPEN — 1.0.1 | — | 1.0.1: gate both, with tests; owner picks the web words |

Release: this release
Affects: web app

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

Done (1.0.1 lane A): both gates take the app version on the web (`App.tsx`: `createFeedGate(APP_VERSION)`, boot `appVersion`; `boot.ts` web branch refuses a release asking for a newer app with the app-too-old words). Tests: `app/tools/release-boot.test.ts` (T1465), `app/tools/web-gates-wired.test.ts`, both mutation-proved. Browser: a manifest asking 1.0.1 against app 1.0.0 shows "New data needs the latest app." / "Update the app to get new regulations"; a gauge feed asking 1.0.1 keeps the last copy and More shows "New data needs the latest app. The app shows the last copy of the data." Both gates are inert today (every `FEED_MIN_APP` is 0.0.0). Owner step left: pick the web-only wording ("Reload the page..."), AGENTS 34d.

## Owner
- [x] 2026-12-17 — picked from four built options (decision card "Which web wording should the 'too old' screen use?"): "B: line + Reload button" = "New data needs a new page. Reload this page." with a "Reload" button.
  Shipped in `WEB_RELOAD_WORDS` (core `install.ts`), shown by `App.tsx` on the web's boot screen when the release needs a newer app.
  The phone keeps its own words. Open: the same web line on the More tab's notice is not changed here.
