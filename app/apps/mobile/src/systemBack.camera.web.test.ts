/**
 * (T1264) The map's spot in the address, through the History API: each move REPLACES the current entry (never a new
 * one per pan), a water in front carries none, and back on the map brings it again. jsdom's real `history`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { HOME, reduce, type Route } from "@app/ui";

const { routeCamera, routeUrl } = await import("./systemBack.web");
const tick = () => new Promise<void>((r) => setTimeout(r, 0));
afterEach(() => { window.history.replaceState(null, "", "/"); });

describe("(T1264) the address keeps the browse map's camera", () => {
  it("writes lat, lon, z by replace, and nothing for a water", async () => {
    const push = vi.spyOn(window.history, "pushState");
    const length = window.history.length;
    routeUrl(HOME);
    routeCamera({ lat: 49.123456789, lon: -121.987654321, zoom: 11.5 });
    await tick();
    expect(window.location.search).toBe("?lat=49.12346&lon=-121.98765&z=11.5");
    routeCamera({ lat: 50, lon: -120, zoom: 9 });
    await tick();
    expect(window.location.search).toBe("?lat=50&lon=-120&z=9");
    expect(push).not.toHaveBeenCalled();
    expect(window.history.length).toBe(length);

    // a water in front: its link, no spot
    const water = reduce(HOME, { type: "openWater", item: "wsc:100-019698-831000" } as never) as Route;
    routeUrl(water);
    await tick();
    expect(window.location.search).not.toMatch(/lat=|lon=|z=/);
    // back on the map: the spot is the map's again, and never an id
    routeUrl(HOME);
    await tick();
    expect(window.location.search).toBe("?lat=50&lon=-120&z=9");
    push.mockRestore();
  });
});
