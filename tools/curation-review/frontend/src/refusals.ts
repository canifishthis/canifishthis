/* REFUSED SAVES (owner 2026-10-28): a save the server refuses — or that never reaches it — must be
   impossible to miss. Every failed `api.postMark` lands here (with its payload, so it can be
   retried) and stays, across reloads (localStorage, per viewer), until a save of the same item
   succeeds or the reviewer drops it. The server also logs each refusal to
   data/generated/review/refused-saves.jsonl. */
import type { MarkPost, MarkView } from "./types";

export interface Refusal {
  key: string;          // scope|target|rule_id, and the items of a batch
  at: string;
  scope: string;
  target: string;
  reasons: string[];
  mark: MarkPost;
}

const KEY = "review-refused-saves";
let memory: Refusal[] = [];
let memoryOnly = false;               // a private window keeps nothing: this tab's own list is all there is
const listeners = new Set<(r: Refusal[]) => void>();

type Item = Pick<MarkPost, "scope" | "target" | "rule_id" | "targets">;

/** the item a save is of; a batch (`targets`, no `target`) is the SET of its items, so another batch never clears it */
export function keyOf(m: Item): string {
  const key = `${m.scope}|${m.target}|${m.rule_id ?? ""}`;
  return m.targets?.length ? `${key}|${[...m.targets].sort().join(",")}` : key;
}
/** what a refused save was of, in words: its target, or the items of its batch */
export function itemsOf(r: Refusal): string {
  const all = r.mark.targets ?? [];
  if (!all.length) return r.target;
  return `${all.length} item${all.length === 1 ? "" : "s"}: ${all.slice(0, 5).join(", ")}${all.length > 5 ? " …" : ""}`;
}

export function refusals(): Refusal[] {
  if (memoryOnly) return memory;
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Refusal[]; } catch { return memory; }
}

/** every change starts from the STORED list: another tab may have added to it since this one last read it */
function save(change: (now: Refusal[]) => Refusal[]) {
  const list = change(refusals());
  try { localStorage.setItem(KEY, JSON.stringify(list)); memoryOnly = false; } catch { memoryOnly = true; }
  memory = list;
  listeners.forEach((f) => f(list));
}

memory = refusals();
export function current(): Refusal[] { return memory; }

export function addRefusal(mark: MarkPost, reasons: string[]) {
  const key = keyOf(mark);
  save((now) => [...now.filter((r) => r.key !== key),
    { key, at: new Date().toISOString(), scope: mark.scope, target: mark.target, reasons, mark }]);
}

export function resolve(mark: Item) {
  const key = keyOf(mark);
  // by what each refusal is OF, not its stored key: one stored before batches had their own key resolves too
  const other = (r: Refusal) => keyOf(r.mark) !== key;
  if (![...memory, ...refusals()].every(other)) save((now) => now.filter(other));
}

/** THE SAVE THAT TOOK A REFUSAL'S PLACE (owner 2026-11-09: a refusal kept in one browser outlived the owner's later
 *  saves from another): the mark in force on the refused item (`marks` from GET /api/marks on its target), when it
 *  was saved on or after the refusal's day — `sameDay` when on that very day (a mark holds only its date, so which
 *  came first cannot be told). Only SAID: the refusal stays listed until the reviewer drops it. */
export function supersededBy(r: Refusal, marks: Pick<MarkView, "scope" | "rule_id" | "date" | "verdict">[]):
    { date: string; verdict: string; sameDay: boolean } | null {
  const day = new Date(r.at).toLocaleDateString("en-CA");          // the refusal's own day, YYYY-MM-DD
  const m = marks.find((x) => x.scope === r.scope && (x.rule_id ?? null) === (r.mark.rule_id ?? null));
  return m && m.date >= day ? { date: m.date, verdict: m.verdict, sameDay: m.date === day } : null;
}

export function drop(key: string) { save((now) => now.filter((r) => r.key !== key)); }

export function subscribe(f: (r: Refusal[]) => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
