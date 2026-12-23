// T1719: he can be faster than the server: a late answer never takes the place of a later choice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { landChanges, latest } from "../src/latest.ts";

test("only the answer to the last question counts, whatever order they come in", () => {
  const l = latest();
  const first = l.ask(), second = l.ask();
  assert.deepEqual([first(), second()], [false, true]);
});

test("a choice made meanwhile drops every answer still on its way, and the next question counts again", () => {
  const l = latest();
  const before = l.ask();
  l.drop();
  assert.equal(before(), false);
  assert.equal(l.ask()(), true);
});

const a = { ref: "a", at: 1 }, b = { ref: "b", at: 2 };

test("two changes checked at the same time both land", () => {
  const was = [a, b];
  const one = landChanges(was, was, [{ ref: "a", at: 10 }, b]);
  assert.deepEqual(landChanges(one, was, [a, { ref: "b", at: 20 }]), [{ ref: "a", at: 10 }, { ref: "b", at: 20 }]);
});

test("a cut removed, added or changed again while the check ran stays as he left it", () => {
  const was = [a, b], c = { ref: "c", at: 3 };
  assert.deepEqual(landChanges([b, c], was, [{ ref: "a", at: 10 }, b]), [b, c]);
  assert.deepEqual(landChanges([{ ref: "a", at: 99 }, b], was, [{ ref: "a", at: 10 }, b]), [{ ref: "a", at: 99 }, b]);
});
