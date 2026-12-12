import { describe, expect, it } from "vitest";
import { resolveAppVersion } from "../appVersion";
import { aboutVM } from "./about";

const rc = resolveAppVersion({ version: "0.12.0", build: "53", sha: "a1b2c3d4e5f6", date: "2026-12-10", rc: "v0.12.0-rc.3",
                               dataRid: "r-4a2b3c4d5e6f" });
const staging = { env: "staging", built: "staging", origin: "https://s.example", switchable: true, pending: null } as const;
const prod = { ...staging, env: "production", built: "production", switchable: false } as const;
const BASE = { appBuild: "0.12.0 (build 53, a1b2c3d, 2026-12-10)", tiles: "t.1", edition: "2025-2027 Synopsis" };
const shown = (vm: ReturnType<typeof aboutVM>) => vm.versions.map((r) => `${r.label}: ${r.value}`);

describe("About's versions on a test build (T1493 lane M, owner's pick C)", () => {
  it("staging, the data moved after install: one row per fact, the live data release and the one it came with", () => {
    expect(shown(aboutVM({ ...BASE, release: "r-5fdc1a49235d", dataEnv: staging, build: rc }, "u"))).toEqual([
      "Version: 0.12.0", "Build: 53", "Test version: rc.3", "Code: a1b2c3d", "Data release: r-5fdc1a49235d",
      "Came with data: r-4a2b3c4d5e6f", "Map tiles: t.1", "Regulations: 2025-2027 Synopsis"]);
  });

  it("staging, the data it came with still in use: no Came with row", () => {
    expect(shown(aboutVM({ ...BASE, release: "r-4a2b3c4d5e6f", dataEnv: staging, build: rc }, "u"))).toEqual([
      "Version: 0.12.0", "Build: 53", "Test version: rc.3", "Code: a1b2c3d", "Data release: r-4a2b3c4d5e6f",
      "Map tiles: t.1", "Regulations: 2025-2027 Synopsis"]);
  });

  it("(T1493 § 7.7) a PR build: its label short in the Test version row", () => {
    const pr = resolveAppVersion({ version: "0.12.1", build: "57", sha: "a1b2c3d", rc: "0.12.1-pr735.1" });
    expect(shown(aboutVM({ ...BASE, release: "r-5fdc1a49235d", dataEnv: staging, build: pr }, "u")).slice(0, 4)).toEqual([
      "Version: 0.12.1", "Build: 57", "Test version: pr735.1", "Code: a1b2c3d"]);
  });

  it("production: exactly today's table, whatever the build states", () => {
    const today = aboutVM({ ...BASE, release: "r-5fdc1a49235d", dataEnv: prod }, "u");
    expect(aboutVM({ ...BASE, release: "r-5fdc1a49235d", dataEnv: prod, build: rc }, "u")).toEqual(today);
    expect(shown(today)).toEqual(["Version: 0.12.0 (build 53, a1b2c3d, 2026-12-10)", "Data release: r-5fdc1a49235d",
      "Map tiles: t.1", "Regulations: 2025-2027 Synopsis"]);
  });

  it("a test build that states only its version, on the development bundle: nothing invented", () => {
    const vm = aboutVM({ appBuild: null, release: null, tiles: null, edition: null, dataEnv: staging,
                         build: resolveAppVersion({ version: "0.12.0" }) }, "u");
    expect(shown(vm).slice(0, 2)).toEqual(["Version: 0.12.0", "Data release: Development bundle"]);
  });
});
