/** (T2129) The phone's HTTP cache never answers a read that asked for no kept copy.
 *  MUTATION: `freshFetch` returning `inner` -> the matches come back old and the new closure is on no river. */
import { describe, expect, it } from "vitest";
import { freshFetch } from "./fresh";

/** A server behind a phone's cache: `cache` is not heard, the header is. */
function phone() {
  let body = "old";
  const kept = new Map<string, string>();
  const f = (async (u: string, i?: RequestInit) => {
    const fresh = new Headers(i?.headers).get("cache-control") === "no-cache";
    if (fresh || !kept.has(u)) kept.set(u, body);
    return new Response(kept.get(u)!);
  }) as unknown as typeof fetch;
  return { f, publish: () => { body = "new"; } };
}

describe("a read that wants no kept copy, on a phone", () => {
  it("gets the server's word; any other read may be answered by the cache", async () => {
    const p = phone(), f = freshFetch(p.f);
    const read = async (i?: RequestInit) => (await f("https://x/matches.json", i)).text();
    expect(await read({ cache: "no-store" })).toBe("old");
    p.publish();
    expect(await read()).toBe("old");
    expect(await read({ cache: "no-store" })).toBe("new");
  });

  it("keeps the request's own headers and never changes one it has", async () => {
    let got: Headers | undefined;
    const f = freshFetch((async (_u: string, i?: RequestInit) => { got = new Headers(i?.headers); return new Response(""); }) as unknown as typeof fetch);
    await f("https://x/a", { cache: "no-store", headers: { "If-None-Match": '"1"' } });
    expect([got!.get("if-none-match"), got!.get("cache-control")]).toEqual(['"1"', "no-cache"]);
    await f("https://x/a", { cache: "no-store", headers: { "Cache-Control": "no-store" } });
    expect(got!.get("cache-control")).toBe("no-store");
  });
});
