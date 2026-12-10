/**
 * (T1493 B2) The one rerun (`tools/vitest-rpc-rerun.mjs`) is for the worker RPC timeout with every test passed, and for
 * nothing else: a failed test, a failed file, another error beside the timeout, or no report never qualify.
 */
import { describe, expect, it } from "vitest";
import { onlyRpcTimeout } from "./vitest-rpc-rerun.mjs";

const passed = { numFailedTests: 0, numFailedTestSuites: 0, testResults: [{ status: "passed" }] };
const timeout = '⎯⎯ Unhandled Errors ⎯⎯\nError: [vitest-worker]: Timeout calling "onTaskUpdate"\n';
const summary = (n: number) => ` Test Files  1065 passed (1090)\n      Tests  10906 passed\n     Errors  ${n} error${n > 1 ? "s" : ""}\n`;

describe("the one rerun (T1493 step 1)", () => {
  it("qualifies: every test passed, and every counted error is the worker RPC timeout", () => {
    expect(onlyRpcTimeout(passed, timeout + summary(1))).toBe(true);
    expect(onlyRpcTimeout(passed, timeout + timeout.replace("onTaskUpdate", "onCollected") + summary(2))).toBe(true);
  });
  it("never for a failed test or file, another error beside it, or a run with no report", () => {
    expect(onlyRpcTimeout({ ...passed, numFailedTests: 1 }, timeout + summary(1))).toBe(false);
    expect(onlyRpcTimeout({ ...passed, numFailedTestSuites: 1 }, timeout + summary(1))).toBe(false);
    expect(onlyRpcTimeout({ ...passed, testResults: [{ status: "failed" }] }, timeout + summary(1))).toBe(false);
    expect(onlyRpcTimeout(passed, timeout + "Error: something else\n" + summary(2))).toBe(false);
    expect(onlyRpcTimeout(passed, summary(1))).toBe(false);
    expect(onlyRpcTimeout(passed, timeout)).toBe(false);                 // no summary line: nothing proves it was the only one
    expect(onlyRpcTimeout(null, timeout + summary(1))).toBe(false);
  });
});
