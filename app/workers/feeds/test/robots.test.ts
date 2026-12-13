// (T1478) the feeds host is no page: /robots.txt disallows everything and every answer says noindex, nofollow
// (a Search Console export listed feeds.canifishthis.ca/ as 404). Nothing else about an answer changes.
import { describe, expect, it } from "vitest";
import worker from "../src/index";

const env = () => ({ BUCKET: { async get() { return null; }, async head() { return null; }, async put() {}, async delete() {} }, RUN_TOKEN: "t" }) as never;
const req = (path: string, init?: RequestInit) => worker.fetch(new Request(`https://feeds.example${path}`, init), env());

describe("feeds worker: robots + noindex (T1478)", () => {
  it("/robots.txt: `User-agent: *` / `Disallow: /`, noindex, no token needed", async () => {
    const r = await req("/robots.txt");
    expect(r.status).toBe(200);
    expect(await r.text()).toBe("User-agent: *\nDisallow: /\n");
    expect(r.headers.get("content-type")).toMatch(/^text\/plain/);
    expect(r.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect((await req("/robots.txt", { method: "HEAD" })).status).toBe(200);
  });
  it("every other answer carries X-Robots-Tag: 404, 403 (no token), 405, the public status page", async () => {
    for (const [p, init, status] of [["/nope", undefined, 404], ["/run/dfo", { method: "POST" }, 403], ["/report", { method: "GET" }, 405]] as const) {
      const r = await req(p, init);
      expect(r.status, p).toBe(status);
      expect(r.headers.get("x-robots-tag"), p).toBe("noindex, nofollow");
    }
  });
  it("the public status page carries it too", async () => {
    const r = await req("/status");
    expect(r.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});
