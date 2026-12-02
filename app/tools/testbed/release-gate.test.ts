/** (T1367 part 2) The release gate's verdict: each way a build must be stopped is stopped, and a clean run passes. */
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs script (it runs under node), imported for its functions
import { GATE_SCENARIOS, gateProblems } from "./release-gate.mjs";

const pass = (id: string) => ({ id, result: "pass", steps: [{ title: "s", result: "pass" }], findings: [] });
const clean = () => ({ report: { scenarios: GATE_SCENARIOS.map(pass) }, deviceLog: "I ActivityManager: Start proc ca.canifishthis.app\n", appLogs: { "saved-spots": "ok" } });
const FATAL = "E AndroidRuntime: FATAL EXCEPTION: main\nE AndroidRuntime: Process: ca.canifishthis.app, PID: 1\nE AndroidRuntime: java.lang.IllegalArgumentException: Invalid accessibility role value: listitem";

describe("release gate verdict", () => {
  it("passes a clean run", () => expect(gateProblems(clean())).toEqual([]));
  it("stops on the T1361 crash in the device log", () => {
    const r = clean(); r.deviceLog += FATAL;
    expect(gateProblems(r).join()).toMatch(/FATAL EXCEPTION.*Invalid accessibility role value: listitem/);
  });
  it("does not stop on another app's FATAL EXCEPTION", () => {
    const r = clean(); r.deviceLog += "E AndroidRuntime: FATAL EXCEPTION: main\nE AndroidRuntime: Process: com.other.app, PID: 2\n";
    expect(gateProblems(r)).toEqual([]);
  });
  it("stops on an ANR of the app", () => {
    const r = clean(); r.deviceLog += "E ActivityManager: ANR in ca.canifishthis.app (ca.canifishthis.app/.MainActivity)\n";
    expect(gateProblems(r).join()).toMatch(/ANR/);
  });
  it("stops on the app's exit-record line naming a CRASH or ANR in a scenario's app log, but not in the crash scenario's own", () => {
    const line = (reasons: string) => `[crash-reports] sent 1 exit record(s); 1 new in the system's record (${reasons}), 0 bad`;
    const r = clean(); r.appLogs = { spots: line("USER_REQUESTED,CRASH"), crash: line("CRASH"), "saved-spots": line("USER_REQUESTED,EXIT_SELF") };
    expect(gateProblems(r)).toEqual(["NativeExit: the system recorded an app death (USER_REQUESTED,CRASH) in the app log of spots"]);
  });
  it("stops on a failed or missing scenario and on a crash the runner caught", () => {
    const r = clean();
    r.report.scenarios = r.report.scenarios.filter((s: { id: string }) => s.id !== "spots");
    r.report.scenarios[0] = { ...r.report.scenarios[0], result: "fail", findings: ["crash in add"], steps: [{ title: "add", result: "fail", error: "APP CRASHED: FATAL EXCEPTION: main" }] };
    const p = gateProblems(r).join("\n");
    expect(p).toMatch(/scenario spots did not run/);
    expect(p).toMatch(/scenario saved-spots: fail/);
    expect(p).toMatch(/APP CRASHED/);
  });
});
