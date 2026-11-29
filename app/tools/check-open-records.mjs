#!/usr/bin/env node
/**
 * (T1270) THE OPEN RECORDS: things the app states that rest on a record the owner has not yet cited. One today: where the
 * permission for the Province's vector lake depth maps is written (`packages/core/src/menu/depthPermission.json`, read in
 * the app by `readPermission`, @app/core licences.ts: the same rules, held equal by tools/check-open-records.test.ts).
 *
 *   node tools/check-open-records.mjs             lists every open record, loudly; exit 0 (it runs in `check:fast`)
 *   node tools/check-open-records.mjs --release   exit 1 while a record is `not-recorded` or an interim one without the
 *                                                 owner's ship ruling: `pipeline/release.py --final` runs this
 *   --file PATH                                   read this record file instead (the tests)
 *
 * Exit codes: 0 fine; 1 refused (--release: a `not-recorded` OR an `owner-accepted-interim` record, the letter's date and
 * sender not filled in); 2 the record file is missing or malformed (never a pass).
 * A `recorded` record (kind, from, date: all required) passes --release. So does an `owner-accepted-interim` record that holds
 * `shipRuling` { words, date } equal EXACTLY to the owner's 2026-11-28 sentence ("We want to let it ship then will put info
 * in later.") and day: it passes, PRINTING the open item (the letter's date and sender are still owed). Any other sentence,
 * day, or none: refused.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const RECORD_FILE = "app/packages/core/src/menu/depthPermission.json";
const DEFAULT = fileURLToPath(new URL("../packages/core/src/menu/depthPermission.json", import.meta.url));

/** A REAL day: the shape, and the parts round-trip (Date.parse alone rolls "2026-02-30" over to March 2). */
export const realDay = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const back = new Date(Date.UTC(y, m - 1, d));
  return back.getUTCFullYear() === y && back.getUTCMonth() === m - 1 && back.getUTCDate() === d;
};

/** (T1270) THE SHIP RULING: the only thing that lets the final release pass an interim record. The owner's sentence, VERBATIM,
 * and the day he said it. Compared exactly (no trim, no case folding): one changed character refuses. */
export const SHIP_RULING = Object.freeze({
  words: "We want to let it ship then will put info in later.",
  date: "2026-11-28",
});

const nonEmpty = (o, k) => {
  if (typeof o[k] !== "string" || !o[k].trim()) throw new Error(`"${k}" is required: a non-empty string`);
  return o[k];
};

/** The record's open item, or null when it is cited. Throws, naming what is wrong, on a record the app would refuse. */
export function openRecord(raw) {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new Error("must be an object");
  const allowed = { "not-recorded": [], "owner-accepted-interim": ["owner", "date", "shipRuling"], recorded: ["kind", "from", "date"] }[raw.state];
  if (!allowed) throw new Error(`"state" must be not-recorded, owner-accepted-interim or recorded, not ${String(raw.state)}`);
  const extra = Object.keys(raw).filter((k) => k !== "state" && !allowed.includes(k));
  if (extra.length) throw new Error(`unknown field(s) ${extra.join(", ")} for state ${raw.state}`);
  const id = "depth-permission", what = "the permission for the Province's vector lake depth maps";
  if (raw.state === "not-recorded")
    return { id, blocking: true, say: `${what} is NOT RECORDED: who gave it and when are not written down (the credit says "used with the Province's written permission" on the owner's word)`,
             fix: 'set the file to { "state": "recorded", "kind": "email" or "letter", "from": <who gave it>, "date": "YYYY-MM-DD" }: the owner supplies the sender and the date; never guess them' };
  if (raw.state === "owner-accepted-interim") {
    nonEmpty(raw, "owner");
    const d = nonEmpty(raw, "date");
    if (!realDay(d)) throw new Error('"date" must be a real day, YYYY-MM-DD');
    let ruled = false;
    if (raw.shipRuling !== undefined) {
      const sr = raw.shipRuling;
      if (typeof sr !== "object" || sr === null || Array.isArray(sr)) throw new Error('"shipRuling" must be an object { words, date }');
      const bad = Object.keys(sr).filter((k) => k !== "words" && k !== "date");
      if (bad.length) throw new Error(`unknown field(s) ${bad.join(", ")} in "shipRuling"`);
      nonEmpty(sr, "words");
      if (!realDay(nonEmpty(sr, "date"))) throw new Error('"shipRuling.date" must be a real day, YYYY-MM-DD');
      ruled = sr.words === SHIP_RULING.words && sr.date === SHIP_RULING.date;
    }
    if (ruled)
      return { id, blocking: false, shipRuled: true,
               say: `${what} ships on the owner's ruling of ${SHIP_RULING.date}: "${SHIP_RULING.words}". STILL OWED: the permission letter's DATE and who it is FROM (the owner puts them in later)`,
               fix: 'when the owner gives them: set the file to { "state": "recorded", "kind": "email" or "letter", "from": <who it is from>, "date": <the letter\'s date, YYYY-MM-DD> }; never guess them' };
    return { id, blocking: true, finalOnly: true,
             say: `${what} runs on the owner's interim word (${raw.date}: "${raw.owner}"): the letter's DATE and who it is FROM are not filled in`,
             fix: 'to finish: set the file to { "state": "recorded", "kind": "email" or "letter", "from": <who it is from>, "date": <the letter\'s date, YYYY-MM-DD> }: both facts are the owner\'s to give; never guess them' };
  }
  if (raw.kind !== "email" && raw.kind !== "letter") throw new Error('"kind" is required: "email" or "letter"');
  nonEmpty(raw, "from");
  const date = nonEmpty(raw, "date");
  if (!realDay(date)) throw new Error('"date" must be a real day, YYYY-MM-DD');
  return null;
}

export function report(open) {
  if (!open.length) return "records: none open";
  const bar = "=".repeat(78);
  return [bar, `OPEN RECORDS (${open.length}): the app says something its record does not yet back`, bar,
    ...open.map((r) => `  - ${r.id}${r.shipRuled ? " [OPEN ITEM, ship ruled: the final release passes]" : r.finalOnly ? " [interim: only the FINAL release is refused]" : r.blocking ? " [BLOCKS a final release]" : ""}: ${r.say}\n      file: ${RECORD_FILE}\n      fix: ${r.fix}`), bar].join("\n");
}

/** The verdict for a record file: { code, text }. */
export function check(file, release) {
  let open;
  try {
    const r = openRecord(JSON.parse(readFileSync(file, "utf8")));
    open = r ? [r] : [];
  } catch (e) {
    return { code: 2, text: `records: ${RECORD_FILE} is unreadable (${e.message}): fix it; this is never a pass` };
  }
  const blocking = open.filter((r) => r.blocking);
  if (release && blocking.length)
    return { code: 1, text: `${report(open)}\nrecords --release: refused: ${blocking.map((r) => r.id).join(", ")} open. Fill ${RECORD_FILE} in before the final tag.` };
  return { code: 0, text: report(open) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const at = process.argv.indexOf("--file");
  const { code, text } = check(at > 0 ? process.argv[at + 1] : DEFAULT, process.argv.includes("--release"));
  (code ? console.error : console.log)(text);
  process.exit(code);
}
