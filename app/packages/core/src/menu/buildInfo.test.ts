import { describe, expect, it } from "vitest";
import { resolveAppVersion } from "../appVersion";
import { aboutVM } from "./about";
import { resolveBuildInfoLook, type BuildInfoLook } from "./buildInfo";

const rc = resolveAppVersion({ version: "0.12.0", build: "53", sha: "a1b2c3d4e5f6", date: "2026-12-10", rc: "v0.12.0-rc.3",
                               dataRid: "r-4a2b3c4d5e6f" });
const staging = { env: "staging", built: "staging", origin: "https://s.example", switchable: true, pending: null } as const;
const prod = { ...staging, env: "production", built: "production", switchable: false } as const;
const about = (look: BuildInfoLook, release: string | null, dataEnv: typeof staging | typeof prod = staging) =>
  aboutVM({ appBuild: "0.12.0 (build 53, a1b2c3d, 2026-12-10)", release, tiles: "t.1", edition: "2025-2027 Synopsis", dataEnv,
            build: { version: rc, look } }, "u");
const shown = (vm: ReturnType<typeof aboutVM>) => vm.versions.map((r) => (r.note ? `${r.label}: ${r.value} / ${r.note}` : `${r.label}: ${r.value}`));

describe("About's versions in the build looks (T1493 lane M)", () => {
  it("A: folded into the rows; the data moved after install, so the live one leads and the build's own is under it", () => {
    const vm = about("A", "r-5fdc1a49235d");
    expect(shown(vm)).toEqual(["Version: 0.12.0 (build 53) rc.3", "Code: a1b2c3d",
      "Data release: r-5fdc1a49235d / Came with r-4a2b3c4d5e6f", "Map tiles: t.1", "Regulations: 2025-2027 Synopsis"]);
    expect(vm.copy).toBeNull();
  });

  it("A: the data it came with still in use: no second line", () => {
    expect(shown(about("A", "r-4a2b3c4d5e6f"))[2]).toBe("Data release: r-4a2b3c4d5e6f");
  });

  it("B: A's rows, and the text Copy puts in a message", () => {
    expect(about("B", "r-5fdc1a49235d").copy).toEqual({ hint: "Add this to your message when you tell us about a problem.",
      text: "Version: 0.12.0 (build 53) rc.3\nCode: a1b2c3d\nData release: r-5fdc1a49235d\nCame with r-4a2b3c4d5e6f\n"
        + "Map tiles: t.1\nRegulations: 2025-2027 Synopsis" });
  });

  it("C: a staging build lists each fact on its own row; a production build keeps today's table", () => {
    expect(shown(about("C", "r-5fdc1a49235d"))).toEqual(["Version: 0.12.0", "Build: 53", "Test version: rc.3", "Code: a1b2c3d",
      "Data release: r-5fdc1a49235d", "Came with data: r-4a2b3c4d5e6f", "Map tiles: t.1", "Regulations: 2025-2027 Synopsis"]);
    expect(shown(about("C", "r-5fdc1a49235d", prod))).toEqual(["Version: 0.12.0 (build 53, a1b2c3d, 2026-12-10)",
      "Data release: r-5fdc1a49235d", "Map tiles: t.1", "Regulations: 2025-2027 Synopsis"]);
  });

  it("a build that states only its version, on the development bundle: nothing invented", () => {
    const vm = aboutVM({ appBuild: null, release: null, tiles: null, edition: null,
                         build: { version: resolveAppVersion({ version: "0.12.0" }), look: "A" } }, "u");
    expect(shown(vm).slice(0, 2)).toEqual(["Version: 0.12.0", "Data release: Development bundle"]);
  });

  it("the look switch: unset is A, today is none, anything else refused", () => {
    expect([resolveBuildInfoLook(undefined), resolveBuildInfoLook("C"), resolveBuildInfoLook("today")]).toEqual(["A", "C", null]);
    expect(() => resolveBuildInfoLook("D")).toThrow('build info look "D" is not one of today, A, B, C');
  });
});
