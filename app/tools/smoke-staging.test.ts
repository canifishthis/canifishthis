// (T1714, r5-new-8) the smoke test waits for the commit just deployed: with the same release on both, the old site passed for it.
import { spawn, spawnSync } from "node:child_process";
import { createServer, type Server } from "node:http";
import { type AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { afterEach, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("./smoke-staging.mjs", import.meta.url));
let server: Server | undefined;
afterEach(() => server?.close());

/** The site check's line, on a site that answers with `commits` in turn (the last one from then on). */
async function siteLine(commits: string[], ...args: string[]): Promise<string> {
  let asked = 0;
  server = createServer((q, r) => {
    const json = (o: object) => r.end(JSON.stringify(o));
    if (q.url === "/site-release.json") return json({ release: "r-1", commit: commits[Math.min(asked++, commits.length - 1)], dirty: false });
    if (q.url === "/release/manifest.json") return json({ data_release: "r-1", synopsis: { url: "s.pdf" } });
    if (q.url === "/release/s.pdf") return r.end("%PDF-1");
    r.statusCode = 404;
    return r.end();
  });
  await new Promise<void>((done) => server!.listen(0, "127.0.0.1", done));
  const at = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;
  const child = spawn(process.execPath, [SCRIPT, "--url", at, "--data", at, "--feeds", at, "--only", "http", ...args]);
  let out = "";
  child.stdout.on("data", (d: Buffer) => { out += d.toString(); });
  await new Promise((done) => child.on("close", done));
  return out.split("\n").find((l) => l.includes("site release matches the manifest release"))!;
}

it("told the commit, it waits until the site names it; told none, it judges what answers", async () => {
  const [old, now] = ["0".repeat(40), "1".repeat(40)];
  expect(await siteLine([old, now], "--commit", now)).toMatch(/^PASS .*built from 111111111 \(clean\)/);
  server?.close();
  expect(await siteLine([old, now])).toMatch(/^PASS .*built from 000000000 \(clean\)/);
}, 60_000);

it("(T1715, r11-gaps-2) refuses a part it does not know: a typing mistake checked nothing and passed", () => {
  const run = (...only: string[]) => {
    const r = spawnSync(process.execPath, [SCRIPT, "--url", "http://127.0.0.1:9", "--only", ...only], { encoding: "utf8" });
    return { status: r.status, said: r.stderr.trim() };
  };
  const parts = "use http, noindex, browser, desktop, firsttap";
  expect(run("htpp")).toEqual({ status: 2, said: `smoke-staging: --only has no part "htpp": ${parts}` });
  expect(run("http,destkop")).toEqual({ status: 2, said: `smoke-staging: --only has no part "destkop": ${parts}` });
  expect(run()).toEqual({ status: 2, said: `smoke-staging: --only has no part "": ${parts}` });
});
