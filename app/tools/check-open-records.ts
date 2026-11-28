/**
 * (T1270) The open-records check, as a command (the list and its rule are `open-records.ts`):
 *
 *   pnpm -C app records             lists every open record, loudly, and exits 0 (it runs in `check:fast`, so it is seen)
 *   pnpm -C app records --release   exits 1 while any record is open: run it before `release --final`
 */
import { openRecords, report } from "./open-records";

const open = openRecords();
console.log(report(open));
if (process.argv.includes("--release") && open.length) {
  console.error("records --release: refused. Fill the records above in before the final tag.");
  process.exit(1);
}
