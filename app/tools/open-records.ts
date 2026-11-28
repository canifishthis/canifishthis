/**
 * (T1270) THE OPEN RECORDS: things the app states that rest on a record the owner has not yet cited. One today: where the
 * permission for the Province's vector lake depth maps is written (`DEPTH_PERMISSION`, @app/core licences.ts).
 *
 * The command is `check-open-records.ts` (`pnpm -C app records`; `--release` refuses while any record is open).
 *
 * The list is the code's own (`openRecords`), so a record cannot be forgotten by editing a document.
 */
import { DEPTH_PERMISSION, type PermissionRecord } from "../packages/core/src/menu/licences";

export interface OpenRecord { readonly id: string; readonly what: string; readonly where: string; readonly fix: string }

export function openRecords(depth: PermissionRecord = DEPTH_PERMISSION): OpenRecord[] {
  const out: OpenRecord[] = [];
  if (depth.state === "not-recorded")
    out.push({ id: "depth-permission",
      what: "the permission for the Province's vector lake depth maps is not cited: the credit and the Sources row say \"used with permission\" and name no licence",
      where: "app/packages/core/src/menu/licences.ts DEPTH_PERMISSION",
      fix: "set it to { state: \"recorded\", licence, wording, url } (the licence key, the words it asks for, the address of the record)" });
  return out;
}

export function report(open: readonly OpenRecord[]): string {
  if (!open.length) return "records: none open";
  const bar = "=".repeat(78);
  return [bar, `OPEN RECORDS (${open.length}): the app says something its record does not yet back`, bar,
    ...open.map((r) => `  - ${r.id}: ${r.what}\n      in ${r.where}\n      fix: ${r.fix}`), bar].join("\n");
}
