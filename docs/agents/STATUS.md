# Where things stand

**Start the review app yourself:** `bash tools/curation-review/run.sh`, then open http://127.0.0.1:5173. It's local only and
spends no credits; Ctrl-C stops it. If Claude's copy is still running on port 8787, either use Claude's copy at
http://127.0.0.1:5183, or run your own beside it with `PORT=8788 CURATION_VITE_PORT=5174 bash tools/curation-review/run.sh`.

Plain summary for the owner, updated as work lands. Newest at the top. Ticket numbers are in brackets for lookup only.

---


## 2026-12-01: 0.11.0 is on staging (data); the batch APK is next
- The 0.11.0 data is on staging (r-cb33c6f1a341, tag v0.11.0-rc.1; smoke 18 pass, 0 fail). Production stays on 0.10.0
  until you run it. It brings the water facts the Info tab shows, the new depth charts and the access tags.
- Depth charts: 483 charts on 491 lakes in 0.10.0, now 498 charts plus 13 hand-digitised, 521 lakes; drawn from zoom 8;
  very shallow lakes step every 0.5 m (T1296).
- Rules: the only change is the 11 small streams by J's seven named lakes getting their zone's rules (a second agent
  checked the full diff; you accepted). The Williston zone A question is T1359, after 0.11.0.
- On the release branch for the batch APK: the grey Conditions tab (T1342) and the access tags drawn as chips (T1358);
  "What's new" written. Next: the batch APK to Play internal, then the phone checks (T1351 step 5).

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
