// T558 item 7, T609 W10 / W18: the Reports tab's two lists (the live app's, staging's). Every report here is made up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { failedLine, keptReport, leftOut, listNotes, mergeReports, sourceName, SOURCES, syncedLine } from "../src/reportSources.ts";
import type { Report, ReportList, ReportSource } from "../src/types.ts";

const report = (id: string, received: string, source: ReportSource): Report => ({
  source, id, created: received, received, reason: "rule", text: `made up ${id}`, email: null, context: {}, item: null, section: null,
});
const answer = (source: ReportSource, ids: [string, string][], over: Partial<ReportList> = {}): ReportList => ({
  source, since: "2026-06-25", truncated: false, skipped: 0,
  reports: ids.map(([id, at]) => { const { source: _s, ...r } = report(id, at, source); return r; }), ...over,
});
const ids = (rs: Report[]) => rs.map((r) => `${r.source}:${r.id}`);
const whole = { at: "2026-12-22T09:10:30.000Z", truncated: false, skipped: 0 };

test("the live app comes first, then staging", () => {
  assert.deepEqual(SOURCES.map((s) => [s.id, s.name]), [["production", "Live app"], ["staging", "Staging"]]);
  assert.equal(sourceName("staging"), "Staging");
});

test("a whole list says nothing; a cut or partly unread one says so in full", () => {
  assert.deepEqual(listNotes(undefined, "reports"), []);
  assert.deepEqual(listNotes(whole, "reports"), []);
  assert.deepEqual(listNotes({ ...whole, truncated: true }, "reports"),
    ["This list is cut. The server has more reports than it sent."]);
  assert.deepEqual(listNotes({ ...whole, truncated: true, skipped: 1 }, "crash kinds"),
    ["This list is cut. The server has more crash kinds than it sent.",
      "The server could not read 1 of its crash kinds. It is missing here."]);
  assert.deepEqual(listNotes({ ...whole, skipped: 3 }, "reports"),
    ["The server could not read 3 of its reports. They are missing here."]);
  assert.deepEqual(listNotes({ ...whole, truncated: null, skipped: null }, "reports"),
    ["It is not known if this list is complete."]);
});

test("a failed worker says why, and what the rows below it are", () => {
  assert.equal(failedLine("no production run token", whole, "reports"),
    "Could not load: no production run token. The reports below are from the last sync.");
  assert.equal(failedLine("offline.", undefined, "crash kinds"),
    "Could not load: offline. No crash kinds from here have been loaded yet.");
  assert.equal(syncedLine(whole), "synced 2026-12-22 09:10 UTC");
  assert.equal(syncedLine(undefined), "not synced yet");
});

test("the crashes list says what it leaves out, also when the server counted nothing", () => {
  assert.equal(leftOut({ defect: 2, network: 5, expected: 1, crawler: 0 }),
    "Not listed: 5 network, 1 expected, background closes and test crashes, if any.");
  assert.equal(leftOut(undefined), "Not listed: background closes and test crashes, if any.");
});

test("a report kept before there were two lists is staging's; one that names its source keeps it", () => {
  const { source: _s, ...old } = report("a", "2026-11-01T00:00:00Z", "staging");
  assert.equal(keptReport(old).source, "staging");
  assert.equal(keptReport(report("b", "2026-11-01T00:00:00Z", "production")).source, "production");
});

test("one worker's answer never touches the other's reports", () => {
  const kept = [report("s1", "2026-12-01T00:00:00Z", "staging"), report("p1", "2026-11-30T00:00:00Z", "production")];
  assert.deepEqual(ids(mergeReports(kept, answer("production", [["p2", "2026-12-02T00:00:00Z"]]))),
    ["production:p2", "staging:s1"]);                       // p1 was deleted there: the list is whole and leaves it out
});

test("a list that is not whole deletes nothing kept: it leaves out reports that still exist", () => {
  const kept = [report("p1", "2026-11-30T00:00:00Z", "production")];
  const got: [string, string][] = [["p2", "2026-12-02T00:00:00Z"]];
  for (const over of [{ truncated: true }, { skipped: 1 }, { truncated: null, skipped: null }]) {
    assert.deepEqual(ids(mergeReports(kept, answer("production", got, over))), ["production:p2", "production:p1"]);
  }
});

test("a report older than the asked days stays, and a listed one is updated, not doubled", () => {
  const kept = [report("old", "2026-01-05T00:00:00Z", "production"), report("p1", "2026-11-30T00:00:00Z", "production")];
  const next = mergeReports(kept, answer("production", [["p1", "2026-11-30T00:00:00Z"]]));
  assert.deepEqual(ids(next), ["production:p1", "production:old"]);
});
