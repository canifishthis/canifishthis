// (T1478) the prod feeds placeholder (deploy/prod/feeds-placeholder/worker.js): /robots.txt disallows all; every answer
// (the 503 too) says noindex, nofollow.
import { describe, expect, it } from "vitest";
// @ts-expect-error — a plain-JS worker module
import worker from "../../deploy/prod/feeds-placeholder/worker.js";

const get = (path: string) => worker.fetch(new Request(`https://feeds.canifishthis.ca${path}`)) as Promise<Response>;

describe("feeds placeholder: robots + noindex (T1478)", () => {
  it("/robots.txt disallows everything", async () => {
    const r = await get("/robots.txt");
    expect(r.status).toBe(200);
    expect(await r.text()).toBe("User-agent: *\nDisallow: /\n");
    expect(r.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });
  it("any other path stays the 503, no-store, now with noindex", async () => {
    const r = await get("/");
    expect(r.status).toBe(503);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(r.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });
});
