// The save key, and a slow read of an item no longer selected (two rules every review screen shares).
import { test } from "node:test";
import assert from "node:assert/strict";
import { answered, enterSaves, seenNow, whileSelected } from "../src/keys.ts";

const on = (tag: string) => ({ closest: (q: string) => (q.split(", ").includes(tag) ? {} : null) });

test("Enter saves from the page, and never from a focused button or link, a held key or another key", () => {
  assert.equal(enterSaves({ key: "Enter", repeat: false, target: on("div") }), true);
  assert.equal(enterSaves({ key: "Enter", repeat: false, target: null }), true);
  assert.equal(enterSaves({ key: "Enter", repeat: false, target: on("button") }), false, "Discard, defer: their own click");
  assert.equal(enterSaves({ key: "Enter", repeat: false, target: on("a") }), false);
  assert.equal(enterSaves({ key: "Enter", repeat: true, target: on("div") }), false, "held down: one press, one save");
  assert.equal(enterSaves({ key: "y", repeat: false, target: on("div") }), false);
});

test("an answer button gives its focus back before it answers, so the next Enter saves", () => {
  const did: string[] = [];
  answered({ currentTarget: { blur: () => did.push("blur") } }, () => did.push("set"));
  assert.deepEqual(did, ["blur", "set"]);
});

test("a read that ends after the reviewer moved on is dropped", () => {
  const selected = { current: "B" as string | null }, shown: string[] = [];
  const b = whileSelected<string>(selected, "B", (d) => shown.push(d));
  selected.current = "C";
  whileSelected<string>(selected, "C", (d) => shown.push(d))("entry C");
  b("entry B, late");
  assert.deepEqual(shown, ["entry C"]);
});

test("a refresh under answers already given keeps the entry they were given on", () => {
  let seen = seenNow(null, "old", "[]");
  seen = seenNow(seen, "newer", "[]");
  assert.equal(seen.digest, "newer", "nothing answered yet: the entry on the screen");
  seen = seenNow(seen, "newer", "[T y]");
  seen = seenNow(seen, "rebuilt", "[T y]");
  assert.equal(seen.digest, "newer", "answered: a refresh does not re-date the answers");
  seen = seenNow({ base: "[T y]", digest: "rebuilt" }, "landed", "[T y]");
  assert.equal(seen.digest, "landed", "saved: the next mark is on the entry as it is now");
});
