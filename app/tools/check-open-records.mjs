#!/usr/bin/env node
/**
 * (T1270) THE OPEN RECORDS: things the app states that rest on a record the owner has not yet cited. One today: where the
 * permission for the Province's vector lake depth maps is written (`packages/core/src/menu/depthPermission.json`, read in
 * the app by `readPermission`, @app/core licences.ts: the same rules, held equal by tools/check-open-records.test.ts).
 *
 *   node tools/check-open-records.mjs             lists every open record, loudly; exit 0 (it runs in `check:fast`)
 *   node tools/check-open-records.mjs --release   exit 1 while a record is `not-recorded`: `pipeline/release.py --final`
 *                                                 runs this, so a final release cannot ship with it open
 *   --file PATH                                   read this record file instead (the tests)
 *
 * Exit codes: 0 fine; 1 refused (--release, a blocking record); 2 the record file is missing or malformed (never a pass).
 * A record that is `owner-accepted-interim` passes --release and is still listed; `recorded` is not listed.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const RECORD_FILE = "app/packages/core/src/menu/depthPermission.json";
const DEFAULT = fileURLToPath(new URL("../packages/core/src/menu/depthPermission.json", import.meta.url));

const nonEmpty = (o, k) => {
  if (typeof o[k] !== "string" || !o[k].trim()) throw new Error(`"${k}" must be a non-empty string`);
  return o[k];
};

/** The record's open item, or null when it is cited. Throws, naming what is wrong, on a record the app would refuse. */
export function openRecord(raw) {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new Error("must be an object");
  const allowed = { "not-recorded": [], "owner-accepted-interim": ["owner", "date"], recorded: ["licence", "wording", "url"] }[raw.state];
  if (!allowed) throw new Error(`"state" must be not-recorded, owner-accepted-interim or recorded, not ${String(raw.state)}`);
  const extra = Object.keys(raw).filter((k) => k !== "state" && !allowed.includes(k));
  if (extra.length) throw new Error(`unknown field(s) ${extra.join(", ")} for state ${raw.state}`);
  const id = "depth-permission", what = "the permission for the Province's vector lake depth maps";
  if (raw.state === "not-recorded")
    return { id, blocking: true, say: `${what} is NOT RECORDED: the credit and the Sources row say "used with permission" and name no licence`,
             fix: 'set the file to { "state": "recorded", "licence": <name>, "wording": <the words it asks for>, "url": <optional https address> }, or, only on the owner\'s own words, { "state": "owner-accepted-interim", "owner": <his words verbatim>, "date": "YYYY-MM-DD" }' };
  if (raw.state === "owner-accepted-interim") {
    nonEmpty(raw, "owner");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nonEmpty(raw, "date"))) throw new Error('"date" must be YYYY-MM-DD');
    return { id, blocking: false, say: `${what} ships on interim words, accepted by the owner on ${raw.date}: "${raw.owner}"`,
             fix: 'when the permission is found, set { "state": "recorded", ... }' };
  }
  nonEmpty(raw, "licence"); nonEmpty(raw, "wording");
  if (raw.url !== undefined && !/^https:\/\/\S+$/.test(nonEmpty(raw, "url"))) throw new Error('"url", when given, must be an https address');
  return null;
}

export function report(open) {
  if (!open.length) return "records: none open";
  const bar = "=".repeat(78);
  return [bar, `OPEN RECORDS (${open.length}): the app says something its record does not yet back`, bar,
    ...open.map((r) => `  - ${r.id}${r.blocking ? " [BLOCKS a final release]" : " [accepted by the owner]"}: ${r.say}\n      file: ${RECORD_FILE}\n      fix: ${r.fix}`), bar].join("\n");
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
