/** (T1493 step 1) the quarantine: refuses guard 14's tests and a ticket that is not open; a quarantined failure skips */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { quarantineProblem, refusedBy, ticketProblem, ticketText } from "./quarantine.mjs";
import { quarantined } from "./quarantine-it";

function repo(claim: boolean, file: boolean): string {
  const root = mkdtempSync(join(tmpdir(), "quarantine-"));
  mkdirSync(join(root, "tickets", "ids"), { recursive: true });
  if (claim) writeFileSync(join(root, "tickets", "ids", "T9001"), "");
  if (file) writeFileSync(join(root, "tickets", "T9001-quarantine-x.md"), "");
  return root;
}

describe("(T1493) quarantine", () => {
  it("refuses guard 14's tests by file name: regs answers, DFO, wording, goldens, follows", () => {
    // file names only (the rule reads the name; a repo path here would read to the path scanners as a file this test reads)
    for (const f of ["test_answers_26.py", "test_dfo_wording.py", "dfo.vectors.test.ts", "golden.test.ts",
                     "QuotaWording.test.tsx", "test_release_follows.py", "startFollow.test.ts", "DfoNotice.test.tsx"])
      expect(refusedBy(f), f).not.toBeNull();
    expect(quarantineProblem("x/test_answers_26.py", "T1493")).toContain("guard 14");
    expect(refusedBy("background.test.ts")).toBeNull();
  });

  it("needs a claimed, open ticket", () => {
    expect(ticketProblem("1234", repo(true, true))).toContain("not a ticket id");
    expect(ticketProblem("T9001", repo(false, true))).toContain("no claim");
    expect(ticketProblem("T9001", repo(true, false))).toContain("not open");
    expect(ticketProblem("T9001", repo(true, true))).toBeNull();
  });

  it("writes a ticket with its ledger row under the Status line", () => {
    const t = ticketText("T9001", "app/x.test.ts", "a flaky one", "1 in 10 under load", "2026-12-10");
    expect(t).toMatch(/^# T9001 — quarantined: a flaky one\n\nStatus: OPEN\.\n\n\| id \| title \|/);
    expect(t).toContain("| T9001 | quarantined: a flaky one | OPEN | — |");
    expect(t).toBe(
      "# T9001 \u2014 quarantined: a flaky one\n" +
      "\n" +
      "Status: OPEN.\n" +
      "\n" +
      "| id | title | status | commits | what's left |\n" +
      "|---|---|---|---|---|\n" +
      "| T9001 | quarantined: a flaky one | OPEN | \u2014 | find the flake's cause, fix it, remove the quarantine marker |\n" +
      "\n" +
      "Release: this release\n" +
      "Affects: repo only\n" +
      "\n" +
      "Source: quarantine opened 2026-12-10 (T1493 step 1, `app/tools/quarantine.mjs`). Test: `app/x.test.ts` \"a flaky one\".\n" +
      "What fails: 1 in 10 under load\n" +
      "\n" +
      "## Work\n" +
      "1. Find why it fails some runs and not others; fix the cause (or the test), not the timing.\n" +
      "2. Remove the quarantine marker in the same PR.\n" +
      "\n" +
      "## Acceptance\n" +
      "The test passes without the marker in 20 runs under a gate's load; the marker is gone.\n" +
      "\n" +
      "Depends: none. Size: S. Owner: no.\n" +
      "",
    );
  });

  it("refuses to load for a guard-14 file or a closed ticket", () => {
    expect(() => quarantined("file:///r/test_answers_26.py", "T1493")).toThrow(/guard 14/);
    expect(() => quarantined(import.meta.url, "T1")).toThrow(/quarantine refused/);
  });
});

// the wrapper's run path over a scratch repo with T9001 open: a failure inside is reported and skipped, not failed
const q = quarantined(import.meta.url, "T9001", repo(true, true));
q("a failure inside a quarantine does not fail the run", () => { throw new Error("planted"); });
q("a pass inside a quarantine passes", () => { expect(1).toBe(1); });
