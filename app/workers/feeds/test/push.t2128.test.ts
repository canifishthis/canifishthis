/** (T2128) Every iPhone wake refused by Apple: one message to the owner, and one when it works again. */
import { expect, it, vi } from "vitest";
import worker from "../src/index";
import { MemBucket } from "./membucket";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readState } from "../src/events";
import { r2Store } from "../src/io";
import { TOKENS_PREFIX } from "../src/push";
import { FEED_FORMAT } from "../src/inseason";
import { INSEASON_LINKS_FORMAT } from "../../../packages/core/src/inseason";
const PAGE = readFileSync(join(__dirname, "fixtures/inseason/page-2026-10-28.html"), "utf-8");
it("Apple refuses every wake: told once, and once when a phone is reached again", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {}); vi.spyOn(console, "log").mockImplementation(() => {});
  const k = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey("pkcs8", k.privateKey))))}\n-----END PRIVATE KEY-----`;
  let apns = 0, refuse = true;
  vi.stubGlobal("fetch", async (u: string) => {
    if (String(u).includes("push.apple.com")) { apns++; return !refuse ? new Response(null, { status: 200 }) : new Response(JSON.stringify({ reason: "InvalidProviderToken" }), { status: 403 }); }
    if (String(u).includes("hook")) return new Response("ok");
    return new Response(PAGE);
  });
  const b = new MemBucket();
  for (const c of "abcde") b.m.set(`${TOKENS_PREFIX}${c}.json`, JSON.stringify({ format: "push-token/1", platform: "ios", token: c.repeat(64), env: "production", at: new Date().toISOString() }));
  b.m.set("feeds/inseason/matches.json", JSON.stringify({ format: INSEASON_LINKS_FORMAT, notices: {} }));
  const env = { BUCKET: b, RUN_TOKEN: "t", APNS_KEY: pem, APNS_KEY_ID: "K", APNS_TEAM_ID: "T", FEED_NOTIFY_URL: "https://hook/x", FEEDS_ENV: "production", NOTIFY_DIGEST: "daily" } as never;
  const oks: unknown[] = [];
  const wake = async () => {
    b.m.set("feeds/inseason/index.json", JSON.stringify({ format: FEED_FORMAT, rows: [], removed: [] })); b.m.delete("private/feeds/inseason/snapshot.json"); b.m.delete("private/feeds/inseason/state.json");
    const r: any = await (await worker.fetch(new Request("https://w/run/inseason", { method: "POST", headers: { Authorization: "Bearer t" } }), env)).json();
    oks.push([r.ok, r.push?.ok, r.push?.ios]);
  };
  for (let n = 0; n < 5; n++) await wake();
  // MUTATION: only the status page knows -> no key. Told once, from the third on; the first wake that reaches a phone says it is over
  const keys = async () => { const s = await readState(r2Store(b, "private/feeds/")); return [...Object.keys(s.told), ...s.pending.map((e) => e.key)].filter((k) => k.startsWith("push-")).map((k) => k.split(":")[0]); };
  expect(await keys()).toEqual(["push-down"]);
  expect([oks.length, apns]).toEqual([5, 25]);
  refuse = false;
  await wake();
  expect(await keys()).toEqual(["push-down", "push-back"]);
  await wake();
  expect(await keys()).toEqual(["push-down", "push-back"]);
});
