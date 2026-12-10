import { describe, expect, it } from "vitest";
import { resolveAppVersion } from "../appVersion";
import { buildInfoVM, resolveBuildInfoLook } from "./buildInfo";

const rc = resolveAppVersion({ version: "0.12.0", build: "53", sha: "a1b2c3d4e5f6", date: "2026-12-10", rc: "v0.12.0-rc.3",
                               dataRid: "r-4a2b3c4d5e6f" });

describe("buildInfoVM (T1493 lane M)", () => {
  it("an rc whose data moved after install: the line says the live data, the note both", () => {
    const vm = buildInfoVM({ version: rc, live: "r-5fdc1a49235d" });
    expect(vm.line).toBe("0.12.0 (build 53) rc.3 · a1b2c3d · data r-5fdc1a");
    expect(vm.moved).toBe("The app came with data r-4a2b3c. It now uses data r-5fdc1a.");
    expect(vm.text).toBe("Version: 0.12.0\nBuild: 53\nTest version: rc.3\nCode: a1b2c3d\nData now: r-5fdc1a49235d\n"
      + "Came with data: r-4a2b3c4d5e6f");
  });

  it("the data it came with still in use: one data row, no note", () => {
    const vm = buildInfoVM({ version: rc, live: "r-4a2b3c4d5e6f" });
    expect(vm.line).toBe("0.12.0 (build 53) rc.3 · a1b2c3d · data r-4a2b3c");
    expect(vm.moved).toBeNull();
    expect(vm.rows.map((r) => r.k)).toEqual(["version", "build", "rc", "sha", "data"]);
  });

  it("a build that states nothing but its version, no release open: the version alone, no rows invented", () => {
    const vm = buildInfoVM({ version: resolveAppVersion({ version: "0.12.0" }), live: null });
    expect(vm.line).toBe("0.12.0");
    expect(vm.text).toBe("Version: 0.12.0");
  });

  it("D's test badge: a staging build says STAGING; a production store build says nothing", () => {
    const env = { env: "staging", built: "staging", origin: "https://s.example", switchable: true, pending: null } as const;
    expect(buildInfoVM({ version: rc, live: null, env }).test).toBe("STAGING");
    expect(buildInfoVM({ version: rc, live: null, env: { ...env, env: "production", built: "production", switchable: false } }).test).toBeNull();
    expect(buildInfoVM({ version: rc, live: null }).test).toBeNull();
  });

  it("the look switch: unset is A, today is none, anything else refused", () => {
    expect([resolveBuildInfoLook(undefined), resolveBuildInfoLook("C"), resolveBuildInfoLook("today")]).toEqual(["A", "C", null]);
    expect(() => resolveBuildInfoLook("E")).toThrow('build info look "E" is not one of today, A, B, C, D');
  });
});
