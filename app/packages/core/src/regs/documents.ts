/**
 * (T1672) A page for an angler who needs fewer documents than a 16+ one: the stored rows name the documents a 16+ angler
 * needs ("You need Steelhead Conservation Surcharge Stamp › only if you fish for steelhead"), and a B.C. child needs none.
 */
import type { Stamp } from "../answers.generated";
import type { RegsInputs } from "./inputs";
import { cap } from "./names";

/** A stored licence line ("Licence: 10 a year · record each on your licence right away · Steelhead Conservation Surcharge
 *  Stamp, only if you fish for steelhead.") without the documents it names; null: it said nothing else. */
export function licenceLineWithout(t: string, documents: readonly string[]): string | null {
  const m = /^Licence: (.+)\.$/s.exec(t);
  if (!m) return t;
  const parts = m[1]!.split(" · "), left = parts.filter((p) => !documents.some((d) => p === d || p.startsWith(`${d}, `)));
  return left.length === parts.length ? t : left.length ? `Licence: ${left.join(" · ")}.` : null;
}

const HELD = new WeakMap<RegsInputs, Map<string, RegsInputs>>();
/**
 * The inputs with only the licence documents this angler can need (`only`, `licence.ts` `onlyDocuments`): the others are gone
 * from the rows' `stamps`, the Salmon head's `salmon_stamps` and a trout row's own licence line, because "You need the
 * Steelhead Stamp" is a 16+ angler's line. The rules and every other word are untouched. Held per inputs, as the card's rows are.
 */
export function withDocuments(inp: RegsInputs, only: ReadonlySet<string>): RegsInputs {
  const key = [...only].sort().join(), memo = HELD.get(inp) ?? new Map<string, RegsInputs>(), held = memo.get(key);
  if (held) return held;
  const names = Object.entries((inp.statics.exportLicences ?? {}) as Record<string, { name?: string }>)
    .flatMap(([doc, d]) => d.name && !only.has(doc) ? [d.name, cap(d.name)] : []);
  const done = new Map<object, unknown>();
  const keep = <T,>(x: T): T => {
    if (x === null || typeof x !== "object") return x;
    const was = done.get(x);
    if (was) return was as T;
    if (Array.isArray(x)) {
      const list: unknown[] = [];
      done.set(x, list);
      for (const v of x as readonly unknown[]) {
        const y = keep(v) as { t?: unknown } | null;
        if (y?.t !== null || (v as { t?: unknown }).t === null) list.push(y);     // a licence line left with nothing goes
      }
      return list as T;
    }
    const out: Record<string, unknown> = {};
    done.set(x, out);
    for (const [k, v] of Object.entries(x)) out[k] = k === "t" && typeof v === "string" ? licenceLineWithout(v, names)
      : (k === "stamps" || k === "salmon_stamps") && v ? (v as readonly Stamp[]).filter((d) => only.has(d.doc)) : keep(v);
    return out as T;
  };
  const y = inp.year, f = inp.frames;
  const out: RegsInputs = { ...inp,
    year: y && { ...y, rowsBySeg: keep(y.rowsBySeg), displayBySeg: keep(y.displayBySeg), displayByDay: keep(y.displayByDay) },
    frames: f && { ...f, rows: keep(f.rows), display: keep(f.display) },
    ...(inp.trout === undefined ? {} : { trout: keep(inp.trout) }) };
  HELD.set(inp, memo.set(key, out));
  return out;
}
