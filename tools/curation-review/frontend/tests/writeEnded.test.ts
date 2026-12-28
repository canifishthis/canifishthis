// T1712: after his own fix to one zone rule was written, the next rule's answer was refused until a reload. The open entry
// is read again when a write on it ends.
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeEnded, type CuratedOutcome } from "../src/curatedSave.ts";

const Z = "z4:daily_quotas";
const at = (state: CuratedOutcome["state"]) => ({ [`rule|${Z}|r1`]: { state } });

test("a write on a rule of the open entry that ends, saved or refused, reads the entry again", () => {
  assert.equal(writeEnded(at("saving"), at("saved"), Z), true);
  assert.equal(writeEnded(at("saving"), at("refused"), Z), true);
  assert.equal(writeEnded({ [`entry|${Z}|`]: { state: "saving" } }, { [`entry|${Z}|`]: { state: "saved" } }, Z), true);
});

test("a write still running, one that ended before, and another entry's read nothing", () => {
  assert.equal(writeEnded(at("saving"), at("saving"), Z), false);
  assert.equal(writeEnded(at("saved"), at("saved"), Z), false);
  assert.equal(writeEnded({}, at("saved"), Z), false);
  assert.equal(writeEnded(at("saving"), at("saved"), "z4:daily"), false);
});
