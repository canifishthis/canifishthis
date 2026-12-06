/**
 * (T534) THE EMULATOR TESTS A BUILD IT CAN NAME. A kept test-bed APK carries a sidecar stamp (commit, dirty tree,
 * libmapbox-maps build id); session.sh refuses a stale / dirty / unstamped one before the heavy lock unless a reason is
 * given; (T1433) every build is Mapbox; the report header prints the stamp. Pure functions + the CLI session.sh calls + the
 * script's own order (a mutation of any line below fails here, in seconds, without an emulator).
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs, no types
import { makeStamp, readTree, staleProblem, stampLine } from "./testbed/lib/build-stamp.mjs";

const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const code = (p: string) => read(p).split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
const CLI = resolve(__dirname, "testbed/lib/build-stamp.mjs");
const HEAD = "a".repeat(40);
const clean = { commit: HEAD, dirty_files: [] as string[] };
const stamp = (tree = clean, over = {}) => ({ ...makeStamp({ tree, buildId: "9f3c11aa", version: "Maps SDK 11.33.0, @rnmapbox/maps 10.3.19" }), ...over });

describe("staleProblem", () => {
  it("a clean build of HEAD is fine", () => expect(staleProblem(stamp(), HEAD)).toBeNull());
  it("another commit is refused, naming both", () => {
    const p = staleProblem(stamp({ commit: "b".repeat(40), dirty_files: [] }), HEAD);
    expect(p).toMatch(/built from bbbbbbbbb, HEAD is aaaaaaaaa/);
  });
  it("a dirty tree is refused, naming paths", () => {
    expect(staleProblem(stamp({ commit: HEAD, dirty_files: ["app/x.ts"] }), HEAD)).toMatch(/dirty.*app\/x\.ts/);
  });
  it("no stamp is a refusal, never a pass", () => expect(staleProblem(null, HEAD)).toMatch(/no stamp/));
  it("a reason lifts it; blank does not", () => {
    expect(staleProblem(null, HEAD, "emulator-only change")).toBeNull();
    expect(staleProblem(null, HEAD, "  ")).not.toBeNull();
  });
});

describe("makeStamp / stampLine", () => {
  it("records dirtiness from the tree", () => {
    expect(stamp({ commit: HEAD, dirty_files: ["a", "b"] }).dirty).toBe(true);
    expect(stamp().dirty).toBe(false);
  });
  it("(T1155, T1433) a build names Mapbox's library: it needs its build id and version", () => {
    const mb = stamp();
    expect(mb).toMatchObject({ engine: "mapbox", mapbox_build_id: "9f3c11aa" });
    expect(mb).not.toHaveProperty("maplibre");
    expect(stampLine(mb)).toMatch(/commit aaaaaaaaa clean · MAPBOX build: libmapbox-maps build id 9f3c11aa \(Maps SDK 11\.33\.0, @rnmapbox\/maps 10\.3\.19\)/);
    expect(stampLine(mb)).not.toMatch(/libmaplibre/);
    expect(stampLine(stamp({ commit: HEAD, dirty_files: ["x"] }))).toMatch(/DIRTY \(1 path/);
    expect(stampLine(null)).toMatch(/UNSTAMPED/);
    expect(() => makeStamp({ tree: clean, buildId: "x" })).toThrow(/SDK version/);
    expect(() => makeStamp({ tree: clean, buildId: "", version: "v" })).toThrow(/libmapbox-maps build id/);
  });
  it("readTree lists the dirty paths git reports", () => {
    const git = (a: string[]) => (a[0] === "rev-parse" ? `${HEAD}\n` : " M app/a.ts\n?? app/b.ts\n");
    expect(readTree(git)).toEqual({ commit: HEAD, dirty_files: ["app/a.ts", "app/b.ts"] });
  });
});

describe("the CLI session.sh calls (kept APK check)", () => {
  const head = readTree().commit;
  const run = (stampObj: unknown, ...extra: string[]) => {
    const d = mkdtempSync(join(tmpdir(), "stamp-"));
    const apk = join(d, "a.apk");
    writeFileSync(apk, "x");
    if (stampObj) writeFileSync(`${apk}.stamp.json`, JSON.stringify(stampObj));
    return spawnSync("node", [CLI, "check", apk, ...extra], { encoding: "utf8" });
  };
  it("stale APK: exit 1, the commit named", () => {
    const r = run(stamp({ commit: "c".repeat(40), dirty_files: [] }));
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/built from ccccccccc/);
  });
  it("current clean APK: exit 0 and the build line", () => {
    const r = run(stamp({ commit: head, dirty_files: [] }));
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/libmapbox-maps build id 9f3c11aa/);
  });
  it("the reason escape works and is printed", () => {
    const r = run(null, "--allow-stale", "only a scenario file changed");
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/STALE APK ALLOWED — only a scenario file changed/);
  });
  it("an empty reason is refused", () => expect(run(null, "--allow-stale", "").status).toBe(2));
  it("(T1155, T1433) write stamps a Mapbox build", () => {
    const d = mkdtempSync(join(tmpdir(), "stamp-"));
    const apk = join(d, "a.apk");
    writeFileSync(apk, "x");
    const r = spawnSync("node", [CLI, "write", apk, "9f3c11aa", "Maps SDK 11.33.0"], { encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(JSON.parse(readFileSync(`${apk}.stamp.json`, "utf8"))).toMatchObject({ engine: "mapbox", mapbox_version: "Maps SDK 11.33.0" });
  });
});

describe("session.sh and run.mjs", () => {
  const sh = code("app/tools/testbed/session.sh");
  it("the stale check runs before the heavy pre-check exit (before the lock waits)", () => {
    const check = sh.indexOf("lib/build-stamp.mjs\" check");
    const pre = sh.indexOf("HEAVY_PRECHECK");
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(pre);
  });
  it("(T1433) every APK is Mapbox: no engine flag or MapLibre path; the removed flags are refused, named", () => {
    expect(sh).not.toMatch(/MLN_|pin\.env|EXPO_PUBLIC_MAP_ENGINE|map-engine\.js|STOCK_MLN|VARIANT/);
    expect(sh).toMatch(/--engine\|--engine=\*\|--opengl\)\s+echo "session\.sh: \$1 was removed \(T1433\)[^"]*" >&2; exit 2 ;;/);
    const r = spawnSync("bash", [resolve(root, "app/tools/testbed/session.sh"), "--engine", "mapbox"], { encoding: "utf8" });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--engine was removed \(T1433\)/);
  });
  it("(T1155) the -mapbox APK name, the token checked before the lock, one SDK in the APK, the token never in the bundle", () => {
    expect(sh).toMatch(/APK="\$OUT\/app-testbed-mapbox\$\(/);
    expect(sh).toMatch(/export EXPO_PUBLIC_GIT_SHA=\$\(git -C "\$ROOT" rev-parse HEAD\)/);
    const token = sh.indexOf(".mapboxToken()' \"$ROOT/app/apps/mobile/mapbox-token.js\"");
    expect(token).toBeGreaterThan(-1);
    expect(token).toBeLessThan(sh.indexOf("HEAVY_PRECHECK"));
    expect(sh).toMatch(/grep -qx 'lib\/arm64-v8a\/libmaplibre\.so' <<<"\$LIBS" && \{ rm -f "\$APK"/);
    expect(sh).toMatch(/grep -qx 'lib\/arm64-v8a\/libmapbox-maps\.so' <<<"\$LIBS" \|\| \{ rm -f "\$APK"/);
    expect(sh).toMatch(/build-stamp\.mjs" write "\$APK" "\$MBX_GOT"/);
    // the token: no secret token anywhere in the APK; the public one in resources.arsc, never in the JS bundle
    expect(sh).toMatch(/unzip -p "\$APK" \| LC_ALL=C grep -aqE 'sk\\\.eyJ\[A-Za-z0-9\._-\]\{20,\}' && \{ rm -f "\$APK"/);
    expect(sh).toMatch(/assets\/index\.android\.bundle \| LC_ALL=C grep -aqF "\$MBX_TOKEN" && \{ rm -f "\$APK"/);
    expect(sh).toMatch(/resources\.arsc \| LC_ALL=C grep -aqF "\$MBX_TOKEN" \|\| \{ rm -f "\$APK"/);
    expect(sh.indexOf("unset MBX_TOKEN")).toBeLessThan(sh.indexOf("node \"$HERE/lib/build-stamp.mjs\" write \"$APK\""));
  });
  it("run.mjs and the report print the build at the top", () => {
    expect(read("app/tools/testbed/run.mjs")).toMatch(/build under test: \$\{run\.build\}/);
    expect(read("app/tools/testbed/lib/report.mjs")).toMatch(/Build: \$\{run\.build/);
  });
});
