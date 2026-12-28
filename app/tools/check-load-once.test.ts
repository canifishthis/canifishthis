// (T1792) tools/check-load-once.mjs: a promise kept by hand is named, in each way one is written; the app's own code passes.
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error a .mjs tool, no types
import { ALLOWED, heldByHand, problems, sources } from "./check-load-once.mjs";

const names = (text: string): string[] =>
  (heldByHand("a.tsx", text) as { name: string; line: number }[]).map((f) => `${f.line} ${f.name}`);

describe("a promise kept by hand", () => {
  it.each([
    ["a variable", "let paint: Promise<Paint> | null = null;", ["1 paint"]],
    ["a Map made with its type", "const slices = new Map<string, Promise<Shard>>();", ["1 slices"]],
    ["a Map typed at its name", "const slices: Map<string, Promise<Shard>> = new Map();", ["1 slices"]],
    ["a WeakMap", "\nconst stores = new WeakMap<Db, Promise<Db>>();", ["2 stores"]],
    ["a Map whose values carry one", "const held = new Map<string, { at: number; p: Promise<Shard> }>();", ["1 held", "1 p"]],
    ["a component's ref", "const link = useRef<Promise<string> | null>(null);", ["1 link"]],
    ["the same through React", "const link = React.useRef<Promise<string> | null>(null);", ["1 link"]],
    ["a class's field", "class A { private open: Promise<Db> | null = null; }", ["1 open"]],
    ["a type's member", "interface Entry { p: Promise<Response>; askers: number }", ["1 p"]],
    ["a Map in a class", "class A { readonly flights = new Map<string, Promise<Shard>>(); }", ["1 flights"]],
    ["a Map typed at a class's own name", "class A { readonly flights: Map<string, Promise<Shard>> = new Map(); }", ["1 flights"]],
    ["a Map that may be none", "const slices: Map<string, Promise<Shard>> | null = null;", ["1 slices"]],
    ["a Record", "const slices: Record<string, Promise<Shard>> = {};", ["1 slices"]],
    ["an Lru", "const slices = new Lru<string, Promise<Shard>>(8);", ["1 slices"]],
    ["a type written at the value", "const held = { paint: null as Promise<Paint> | null };", ["1 paint"]],
    ["a Map's type written at the value", "const slices = new Map() as Map<string, Promise<Shard>>;", ["1 slices"]],
    ["a component's state", "const [link] = useState<Promise<string> | null>(null);", ["1 [link]"]],
    ["a Map given to a call", "keep(new Map<string, Promise<Shard>>());", ["1 (no name)"]],
  ])("%s is named", (_, text, want) => { expect(names(text)).toEqual(want); });

  it.each([
    ["one read used where it is made", "const p: Promise<Paint> = read();"],
    ["a function that answers one", "let load: (() => Promise<Paint>) | null = null;"],
    ["a type's method", "interface Loader { paint(): Promise<Paint>; readonly area: () => Promise<Area> }"],
    ["a Map of functions", "const readers = new Map<string, () => Promise<Paint>>();"],
    ["a read whose type is said", "const p = read() as Promise<Paint>;"],
    ["a Map of answers", "const answers = new Map<string, Paint>();"],
    ["the helper", "const paint = loadOnce(() => read()); const by = loadOnceBy<string, Paint>();"],
    ["words that look like one", "// let paint: Promise<Paint> | null\nconst s = \"new Map<string, Promise<Paint>>()\";"],
  ])("%s is not", (_, text) => { expect(names(text)).toEqual([]); });
});

describe("the list of places allowed", () => {
  const file = ["a.ts", "let paint: Promise<Paint> | null = null;"];
  it("a place on it passes, one that is not is named", () => {
    expect(problems([file], { "a.ts: paint": "a reason" })).toEqual([]);
    expect(problems([file], {})).toEqual(["a.ts:1: paint holds a promise by hand; use loadOnce, loadOnceBy or loadOnceFor of @app/core"]);
  });
  it("a line that matches nothing is named", () => {
    expect(problems([], { "a.ts: paint": "a reason" })).toEqual(["ALLOWED names \"a.ts: paint\", which holds no promise now: take the line out"]);
  });
  it("the app's own code passes, each place allowed with its reason", () => {
    const files = sources(join(__dirname, "..")) as [string, string][];
    expect(files.length).toBeGreaterThan(900);
    expect(problems(files, ALLOWED)).toEqual([]);
    expect(Object.values(ALLOWED as Record<string, string>).filter((why) => why.length < 8)).toEqual([]);
  });
});
