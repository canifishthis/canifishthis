/**
 * (T1493 step 1) THE VITEST QUARANTINE: `quarantined(import.meta.url, "Tnnn")("name", fn, timeout?)` is an `it` that still
 * runs, but a failure is reported (`[quarantined Tnnn]`, the error) and the test is marked skipped instead of failing the
 * run. The file fails to load when the test is on guard 14's list or the ticket is not open (`tools/quarantine.mjs`, which
 * also opens the ticket).
 */
import { fileURLToPath } from "node:url";
import { it } from "vitest";
import { quarantineProblem } from "./quarantine.mjs";

type Body = () => unknown | Promise<unknown>;

/** `root` is the repository (tests pass a scratch one) */
export function quarantined(fileUrl: string, ticket: string, root?: string) {
  const why = quarantineProblem(fileURLToPath(fileUrl), ticket, root);
  if (why) throw new Error(`(T1493) quarantine refused: ${why}`);
  return (name: string, fn: Body, timeout?: number) =>
    it(`[quarantined ${ticket}] ${name}`, async (ctx) => {
      try {
        await fn();
      } catch (e) {
        console.warn(`[quarantined ${ticket}] "${name}" failed (non-blocking): ${e instanceof Error ? e.message : String(e)}`);
        ctx.skip(`quarantined ${ticket}: failed`);
      }
    }, timeout);
}
