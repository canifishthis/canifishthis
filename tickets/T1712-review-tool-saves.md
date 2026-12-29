# T1712 — The review tool never loses, misplaces or misreports a save

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1712 | The review tool never loses, misplaces or misreports a save | IN PROGRESS — merged, in v1.1.0-rc.2 | 3d70e2308 | nothing to build; closes with 1.1.0 |

Release: this release
Affects: repo only

Seventeen bugs the bug hunt found and the owner answered "Yes, a bug" to on the All findings page (2026-12-22). Proofs:
`bug-hunt/proof.md` in the project files, by ref. No mark and no curated file changed.

Owner: on r2-curate-4 the suggestion he said yes to was "Let the newer one win, and tell you when they differ."

| ref | the bug | now |
|---|---|---|
| dfo-5 | DFO rewords a line and the drawn place became a copy of the new empty one | a drawn or checked place always leads its group |
| review-2 | fixing where a rule applies dropped its other parts and limits | refused with the reason, on the screen, at the save and when it lands |
| review-3 | ticking another place a "rest of" leaves out was taken as no change | the places and the stretch count as a change |
| review-6 | "tributaries only" and the excepted ones were lost when a piece or two cuts were added | the whole call is copied |
| r2-curate-4 | an old mark was written over a later edit by hand | the later edit stands, and the mark says the two differ |
| review-5 | a mark was stamped on an entry that changed after it was opened | refused: reload it (`entry_before`) |
| review-4 | a slow answer showed another entry than the one selected (entries, sloughs, tidal, ponds) | dropped |
| review-8 | the quick page drew the map and binding of the card before | dropped |
| review-7 | Enter on "Discard" or "defer" saved an answer; holding it saved twice | Enter saves only off a button, once |
| review-9 | a "not saved" warning was erased by one in another tab | every change starts from the stored list |
| r4-tools-2 | a refused batch vanished when another batch was saved | a batch is known by its items, and the banner names them |
| r2-curate-5 | a DFO save that landed was shown as refused for a reason in another file | a refusal is said on its own kind of save |
| review-1 | a pasted line break made the marks file unreadable | written as an escape, read back as it was |
| r2-curate-3 | an old in-season match could not be cleared | it can |
| review-10 | an open tidal item did not say why it needs a follow-up | it does |
| review-11 | after a new build, "rebuild so they agree" until a restart | those two caches are dropped with the others |
| common-8 | two programs saving one curated file: the first edit was lost | the second is refused and says to run again (the review tool, the DFO places, the repair tools) |

## Found on the way
dfo-5, the other half: until the owner confirms the new wording, the live rules go to the new wording's id alone
(`live.join`). A release built before it does not know that id. So the files reach the worker with a new release, as
they do today, never ahead of it.

## Found by a second check of the open fixes (bug hunt, round 10)
- After his own fix to one zone rule was written, a wrong or put-off mark on the next rule was refused until a reload. The
  open entry is now read again when a write on it ends (`writeEnded`).
- T1711: a review naming a row its batch does not have stopped every export with a traceback. The export now stops with one
  line that names the file and says what to do.

## Not checked
The tests that serve built data (`--with-data`) and the screens in a browser: the cloud has no build. The screens' rules
are tested as functions (`frontend/tests/`), and the screens type-check.

## 2026-12-22: checked on the Mac (main at 922ef0f5f)
- The six test files with built data: api, queue, screen, vintage, writes, inseason. Two tests failed, and only in the tests:
  the new helper `entry_seen` opens the entry before the mark is sent, so "a mark on an entry that does not exist" stopped in the
  helper (`test_a_mark_is_refused_without_what_it_needs`, `test_a_refused_save_is_logged_to_a_file`). Both now name a digest
  themselves, and the tool refuses the mark as before. All pass.
- In a browser, on a copied root (`make_root`): Bull River (r4) deferred with a note, still there after a reload, then marked verified,
  still there after a reload. The store only grew by two lines; the live marks file did not change.
