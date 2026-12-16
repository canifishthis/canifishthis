# Where things stand

**Start the review app yourself:** `bash tools/curation-review/run.sh`, then open http://127.0.0.1:5173. It's local only and
spends no credits; Ctrl-C stops it. If Claude's copy is still running on port 8787, either use Claude's copy at
http://127.0.0.1:5183, or run your own beside it with `PORT=8788 CURATION_VITE_PORT=5174 bash tools/curation-review/run.sh`.

Plain summary for the owner, updated as work lands. Newest at the top. Ticket numbers are in brackets for lookup only.

---


## 2026-12-16 (morning): 1.0.0 is ready for production; the production steps are yours
- 1.0.0 is rc.6 with only the version changed. It uses the same data, r-b533cb47afd5. Build 60 is on Play internal
  and TestFlight internal. The final tag v1.0.0 is on it.
- Every production step was rehearsed, and each rehearsal passed. Nothing went to production.
- Order: the website first, then the data. The production website is app 0.11.0, and this data needs 0.12.0 or newer,
  so the data step refuses until the new website is up. Then the feeds worker, the data worker, Play and the App Store.
- One question first (T1605): the full test run found three problems. They are in rc.6 too, not new in 1.0.0. Ship
  1.0.0 anyway and fix them in 1.0.1, or wait?
- The store pictures: 10 are taken. The last set waits for your answer on one retired picture (T1603).

## 2026-12-01: 0.11.0 is on staging (data); the app build is next
- The 0.11.0 data is on the staging server. The test checks passed. Production still has 0.10.0. Only you can move
  production.
- It brings the facts for the Info tab, the new depth charts and the access tags.
- Depth charts: 0.10.0 had 491 lakes. 0.11.0 has 521 lakes. The colours start further out on the map. Very shallow
  lakes change colour every 0.5 m.
- Rules: only 11 small streams changed. They are next to the seven lakes that got names, and they now get the normal
  rules for their area. A second agent checked every change, and you said yes. One older question about the Williston
  rules is saved for after 0.11.0 (T1359).
- The app changes for the next phone build are ready: the grey Conditions tab and the access tags. The "What's new"
  words are written.
- Later the same evening: the staging website is up on the 0.11.0 data (its test checks passed, 19 of 19). As you
  asked, the phone build for Play internal testing waits for the new forecast arrows (T1299), which join 0.11.0. A new
  chat does that build and the phone checks after T1299 is merged.

## 2026-11-30 (night): the Info screen is built, not yet visible
- The new Info tab is merged (T1332 stage C, PR #487): answer tiles, fish seen, the runs table, river map cards, and
  access marks on lake maps. Anglers see none of it yet: it needs the water-facts file, which ships with the 0.11.0
  staging release (T1351), together with the new depth data.
- Next: pictures of every part of the Info page for you to look at, then the phone checks after that release.

## 2026-11-30: the water facts are in (data only, no new screen yet)
- Every per-water fact from the research (fish seen, falls and dams, how far salmon reach, lake surveys, public
  launches and docks, stream size and modelled summer temperature) is now fetched, built and shipped as one release
  file the app can read (T1332, PR #467). Nothing shows on screen yet: the Info screen work is next (stage C).
- The app is numbered 0.11.0 for this, as you chose.
