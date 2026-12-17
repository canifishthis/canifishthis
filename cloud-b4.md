# cloud-b4 restart page (T1125 one-bank closures), 2026-12-17

Handed to a new thread on the CanIFishThis environment (this one ran on Default: no staging host, could not switch).

- Branch `claude/project-thread-a6qlc5`, commit fc07f2944, pushed. No PR opened (coordinator: the new thread opens it).
- Done: item 3. `reach.dfo_salmon.report_one_bank` (reach.cli calls it) writes report.json `dfo_one_bank` and returns
  the printed lines; pinned by test_t1029_one_bank_tribs.py::test_the_reach_run_prints_the_tally_and_writes_it_into_report_json.
  Ticket item 3 struck. Gate: before_push.py --no-tier passed (13 steps); test_t1029 + test_release_command 204 passed.
- Left: item 1 (Nakina bank place words). The place is DORMANT (`unmapped[].d: 1`, no rules on DFO's page), so core
  drops it from card and cue (`salmonBankLabels`, `pickSalmon`). Owner picks from 2-4 web shots on staging data (34d).
- Items 4 (device walk) and 6 (polygon stripe, only when the bundle log prints `polygon_reach`): Mac / later.
- T1614 note: the SessionStart hook did not run here (session cwd /home/user, CLAUDE_PROJECT_DIR empty): no .venv,
  no node_modules, shallow clone. Running scripts/cloud-session.sh by hand fixed it.
