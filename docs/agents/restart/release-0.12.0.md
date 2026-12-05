# Restart: the ticket tidy chat (T1409, T1410)

Owner 2026-12-04: "we should have less then 400 tickets so we want to merge combine close tickets that are stale etc
etc to get to a reasonable amount the recatalogue and triage".

- Worktree `~/dev/personal/wt-ticket-tidy`, branch `chore/ticket-tidy-2026-12-04`; its PR: `gh pr list --head
  chore/ticket-tidy-2026-12-04`. Every owner answer is in T1409's `## Owner`.
- Done: 359 ticket files down to 220 (closed, merged into survivors with every owner line moved, archived);
  leftovers of closed tickets are lines in T1410; the catalogue is `tickets/T1409-files/catalogue-1.md` … `-3.md`.
- The 0.12.0 plan the owner picked is `tickets/T1409-files/build-order.md`: the small app-only lanes, satellite on
  Mapbox (Mapbox chosen for the phone apps, recorded in T1155), the easy tooling / feeds worker / web bundles; the
  regulation fixes are a later data release.
- Done too: the owner's bulk accept of look lines on shipped work (9 lines, T1409 `## Owner`); T1373 (the 0.11.0
  phone pass) stays his.
- Open steps: (1) the 0.12.0 lanes start from build-order.md (four lanes, `ui` agent for UI, one review round each);
  when they start, this page goes and `tickets/T1409-files` leaves KEPT_ASSETS once nothing reads it; (2) the T1410
  lines as lanes pass by. T1383 closed (#547); its last step is T1333 step 6.
- Scratch (session only): the lanes' TSVs under the session scratchpad; not needed to go on.
