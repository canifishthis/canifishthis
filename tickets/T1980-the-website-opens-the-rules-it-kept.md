# T1980 — On a slow line the website opens the rules it kept, and says how old they are

Status: IN PROGRESS — built, in its pull request; the words wait for the owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1980 | On a slow line the website opens the rules it kept | IN PROGRESS | — | his yes to the words, the pull request |

Release: this release
Affects: web app

Source: card q-words-118 of the All findings page.

## Owner
- [x] 2026-12-25 — picked a on q-words-118: "Yes, and say how old they are" ("The person can read the rules at the river, and sees how old they
  are.")
- [x] 2026-12-25 — he chose "Use them all" on the card "Use these new words for a weak signal on the website?": "Rules saved on Dec 20, 5 days ago. The app looks for newer rules." (also "saved today", "saved yesterday")

## What it does
- Each time the website opens, the browser keeps which release it opened and the day (`boot.ts` `kept-manifest.json`, in the same browser store as
  the rules' files).
- The server does not say in 5 seconds (`KEPT_AFTER_MS`) which rules are the newest, or the answer fails: the kept ones open, when this app reads
  them and the map's first files are still in the browser. If not, the start waits as before.
- A bar over the app says how old they are (`KeptRulesBar.tsx`). It cannot be closed.
- The question to the server goes on. Same rules: the bar goes. Newer ones: they are downloaded and kept in place of the
  older ones, and the bar says "New data has been downloaded." with "Apply now", the words of the app's own popup. The page does not load itself again: on a weak signal that could leave the
  person with an empty page at the river.
- A page that has a water's rules built into it is left out: they are on screen already, and it says "Could not check for updates" (T1928).

## Limits
- The browser keeps only what was opened before. A river in a region never opened still needs the signal.
- With no signal at all the browser does not open the website. The phone app does.
