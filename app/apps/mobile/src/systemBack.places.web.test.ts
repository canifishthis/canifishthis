/**
 * (T1792) The rules file did not open the first time (no signal): the address keeps its plain link, the failure is
 * reported, and the next move opens it again. A store that refused the release is not asked twice.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { RegsStoreError, type RegsStore } from "@app/data/regs";
import type { ReleaseLoader } from "@app/data/release";
import { setFailureSink } from "@app/core";
import { HOME, reduce } from "@app/ui";
import { routeLinks, routeUrl } from "./systemBack.web";

const loader = { manifest: { files: {} } } as unknown as ReleaseLoader;
const water = () => reduce(HOME, { type: "openWater", item: "wsc:100-019698-831000" } as never);
const settled = () => new Promise<void>((r) => setTimeout(r, 80));
vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 404 })));   // no page names: the plain link stays
afterEach(() => { routeLinks(null, null); window.history.replaceState(null, "", "/"); });

async function twoMoves(error: Error): Promise<{ opens: number; said: string[] }> {
  const said: string[] = [];
  const off = setFailureSink((e) => { said.push(e instanceof Error ? e.message : String(e)); });
  const open = vi.fn(() => Promise.reject<RegsStore>(error));
  routeUrl(HOME);
  routeLinks(open, loader);
  await settled();
  routeUrl(water());
  await settled();
  routeUrl(water());
  await settled();
  off();
  expect(window.location.search).toBe("?regs=wsc:100-019698-831000");
  return { opens: open.mock.calls.length, said };
}

describe("(T1792) the address opens the rules again after a failure", () => {
  it("asks again on the next move when the file did not load", async () => {
    expect(await twoMoves(new Error("no signal"))).toEqual({ opens: 2, said: ["no signal", "no signal"] });
  });
  it("does not ask again a store that refused the release", async () => {
    expect(await twoMoves(new RegsStoreError("format", "refused"))).toEqual({ opens: 1, said: ["refused"] });
  });
});
