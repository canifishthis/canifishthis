// owner 2026-11-09: a refused save kept in one browser outlived the owner's later saves from another (Little Qualicum,
// refused 11-02 with P y + a fix; saved since 11-02 unsure and 11-03 wrong). `supersededBy` says so; it never drops it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { supersededBy, type Refusal } from "../src/refusals.ts";

const LQ = "1:little-qualicum-river:from-the-falls-in-little-qualicum";
const refused: Refusal = {
  key: `dfo|${LQ}|`, at: "2026-11-02T12:00:00", scope: "dfo", target: LQ,
  reasons: ["A proposed extent fix says the extent is wrong: answer P n (or ?) to record it."],
  mark: { scope: "dfo", target: LQ, answers: { T: "y", R: "y", P: "y" }, reviewer: "Dawson" },
};

test("a refusal whose item was saved on a later day reads superseded by that mark", () => {
  assert.deepEqual(supersededBy(refused, [{ scope: "dfo", rule_id: null, date: "2026-11-03", verdict: "wrong" }]),
                   { date: "2026-11-03", verdict: "wrong", sameDay: false });
});

test("a mark of the same day is said, with the doubt (a mark holds only its date)", () => {
  assert.deepEqual(supersededBy(refused, [{ scope: "dfo", rule_id: null, date: "2026-11-02", verdict: "unsure" }]),
                   { date: "2026-11-02", verdict: "unsure", sameDay: true });
});

test("an older mark, another scope or another rule supersedes nothing", () => {
  assert.equal(supersededBy(refused, [{ scope: "dfo", rule_id: null, date: "2026-11-01", verdict: "verified" }]), null);
  assert.equal(supersededBy(refused, [{ scope: "entry", rule_id: null, date: "2026-11-03", verdict: "verified" }]), null);
  assert.equal(supersededBy(refused, [{ scope: "dfo", rule_id: "r1", date: "2026-11-03", verdict: "verified" }]), null);
  assert.equal(supersededBy(refused, []), null);
});

/** the module as one browser tab holds it, over the storage every tab shares */
const stored = new Map<string, string>();
const storage = { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => { stored.set(k, v); } };
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
const tab = (n: number): Promise<typeof import("../src/refusals.ts")> => import(`../src/refusals.ts?tab=${n}`);
const mark = (target: string, targets?: string[]) =>
  ({ scope: "slough" as never, target, answers: {}, reviewer: "tester", ...(targets ? { targets } : {}) });

test("a refusal in one tab is not erased by the next one in another tab", async () => {
  stored.clear();
  const [one, two] = [await tab(1), await tab(2)];
  one.addRefusal(mark("a"), ["down"]);
  two.addRefusal(mark("b"), ["down"]);
  assert.deepEqual(one.refusals().map((r) => r.target), ["a", "b"]);
  two.resolve(mark("a"));
  assert.deepEqual(one.refusals().map((r) => r.target), ["b"], "saved in the other tab: resolved for both");
});

test("a refused batch stays until that batch is saved, and names its items", async () => {
  stored.clear();
  const t = await tab(3);
  t.addRefusal(mark("", ["s2", "s1"]), ["down"]);
  t.addRefusal(mark("", ["s3"]), ["down"]);
  t.resolve(mark("", ["s90"]));
  assert.deepEqual(t.current().map((r) => t.itemsOf(r)), ["2 items: s2, s1", "1 item: s3"]);
  t.resolve(mark("", ["s1", "s2"]));
  assert.deepEqual(t.current().map((r) => t.itemsOf(r)), ["1 item: s3"]);
  // one stored before a batch had its own key resolves too
  stored.set("review-refused-saves", JSON.stringify([{ ...t.current()[0], key: "slough||" }]));
  t.resolve(mark("", ["s3"]));
  assert.deepEqual(t.current(), []);
});

test("a window that stores nothing keeps its own list", async () => {
  stored.clear();
  const real = storage.setItem;
  storage.setItem = () => { throw new Error("quota"); };
  try {
    const t = await tab(4);
    t.addRefusal(mark("a"), ["down"]);
    t.addRefusal(mark("b"), ["down"]);
    assert.deepEqual(t.current().map((r) => r.target), ["a", "b"]);
  } finally { storage.setItem = real; }
});
