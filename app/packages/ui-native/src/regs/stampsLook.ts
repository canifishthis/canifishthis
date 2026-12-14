/**
 * (T1563 PROPOSAL, removed with the choice) THE LOOK OF THE STAMP LINES, one switch: A the sturgeon sub-line under each stamp
 * row (and under the Salmon head), B one line per group under the table (under the Salmon card's table), C a short tag on
 * the row, D today (nothing on the trout table and Salmon card). The phone's test bed sets it with the test-bed flags
 * (`canifishthis://testbed/flag?name=stampsA|stampsB|stampsC&on=1`, `testbedFlag.ts`); the web's pair is
 * `stampsLook.web.ts` (`?stamps=A|B|C|D`). Anywhere else: D.
 */
import { useTestbedFlag } from "../testbedFlag";

export type StampsLook = "A" | "B" | "C" | "D";

export function useStampsLook(): StampsLook {
  const a = useTestbedFlag("stampsA", false), b = useTestbedFlag("stampsB", false), c = useTestbedFlag("stampsC", false);
  return a ? "A" : b ? "B" : c ? "C" : "D";
}
