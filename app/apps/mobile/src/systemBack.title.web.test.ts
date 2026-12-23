/**
 * (T1703) The tab's title follows the water on screen, and a store that failed to open once is asked again at the next move.
 */
import { afterAll, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { HOME, reduce, type Route } from "@app/ui";

document.head.innerHTML = '<meta name="cift:item" content="gnis:1">';
document.title = "First Lake fishing regulations";
// a development server: no slug files
vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
const { routeLinks, routeUrl } = await import("./systemBack.web");
const seen: string[] = [];
const undo = setFailureSink((e) => seen.push((e as Error).message));
afterAll(() => { undo(); window.history.replaceState(null, "", "/"); });

it("the landing page's own title, then each water's name, then the app's; one failed open does not end it", async () => {
  const NAMES = ["", "First Lake", "Second River", "Third Creek"];
  const store = { itemOrd: async (id: string) => Number(id.split(":")[1]), item: async (o: number) => ({ id: `gnis:${o}`, name: NAMES[o] }),
                  parts: async () => [{ partIx: 0, tidal: false }], partLines: async () => [], navRows: async () => ({ geo: [{}] }) };
  let opens = 0;
  routeLinks(async () => { if (++opens === 1) throw new Error("line dropped"); return store as never; }, { manifest: { files: {} } } as never);
  const water = (n: number) => reduce(HOME, { type: "openWater", item: `gnis:${n}` } as never) as Route;
  routeUrl(water(1));
  await vi.waitFor(() => expect(seen).toEqual(["line dropped"]));
  expect(document.title).toBe("First Lake fishing regulations");
  routeUrl(water(2));
  await vi.waitFor(() => expect(document.title).toBe("Second River — Can I Fish This?"));
  routeUrl(HOME);
  await vi.waitFor(() => expect(document.title).toBe("Can I Fish This?"));
  routeUrl(water(3));
  await vi.waitFor(() => expect(document.title).toBe("Third Creek — Can I Fish This?"));
  routeUrl(water(1));
  await vi.waitFor(() => expect(document.title).toBe("First Lake fishing regulations"));
  expect(opens).toBe(2);
});
