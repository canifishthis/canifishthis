# Where things stand

**Start the review app yourself:** `bash tools/curation-review/run.sh`, then open http://127.0.0.1:5173. It's local only and
spends no credits; Ctrl-C stops it. If Claude's copy is still running on port 8787, either use Claude's copy at
http://127.0.0.1:5183, or run your own beside it with `PORT=8788 CURATION_VITE_PORT=5174 bash tools/curation-review/run.sh`.

Plain summary for the owner, updated as work lands. Newest at the top. Ticket numbers are in brackets for lookup only.

---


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

## 2026-11-29: 0.10.0 shipped
- Production: the data (r-cdf4f2afe5fe, tag v0.10.0), the website and the feeds worker are on 0.10.0. You gave
  permission for that production run for 0.10.0 only; every later release is yours to confirm again.
- Phones: Android build 46 on Play Internal and Closed testing; iPhone 0.10.0 (47) submitted for TestFlight Beta App
  Review. The Play Production rollout, the App Store submission and the six in-season notice dates (T1325) are yours.
- Next, in your order: the pinned MapLibre on iPhone with a swappable map backend (T1326), the production-access
  record for 0.10.0, releases as a GitHub Actions workflow (T1309), then T1308.

## 2026-11-24: 0.9.0 shipped
- Production: the data (r-0aec88ed3edb, you ran it), the website and the feeds worker are on 0.9.0; the production
  smoke test passed 18 of 18.
- Phones: Android build 44 on Play Internal and Closed testing; iPhone build 45 uploaded to App Store Connect. The
  Play Production rollout and the App Store submission are yours (`views/OWNER.md`).
- Before shipping, the device pass found and fixed two defects (background checks never ran under the code shrinker;
  a crash moving a frame to another water). One known issue shipped: a cold-start tab link can land short (fixed for
  0.9.1).
- The release branch merges back into main by PR #140. Restart pages: `docs/agents/START-HERE.md`.

Older entries (the 0.9.0 batch and earlier) were cut; git history holds them.
