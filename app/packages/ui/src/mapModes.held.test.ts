/**
 * (T1411 review) THE GROUND IN USE FOLLOWS SAVED SATELLITE ON SCREEN (`heldHere`), on a phone build whose provider keeps
 * pictures (Mapbox's). The tests run with the web's provider (Esri, which keeps none), so this file hands `@app/core`
 * Mapbox's as the provider in use.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@app/core", async (load) => {
  const core = await load<typeof import("@app/core")>();
  return { ...core, IMAGERY: core.MAPBOX };
});

const { mapModes } = await import("./mapModes");

const at = (heldHere: boolean | undefined, imageryUp = false) => mapModes({
  tab: "map", flowParam: "discharge", horizon: 0, zoomedOut: false, paired: true, statusOk: true,
  water: "regulations", groups: { depth: false, admin: true }, basemap: "satellite", imageryUp, heldHere,
}).basemap;

describe("(T1411 review) mapModes reads heldHere", () => {
  it("Satellite chosen, no connection: satellite while saved satellite is on screen, else the drawn map", () => {
    expect([at(true), at(false), at(undefined), at(false, true)]).toEqual(["satellite", "map", "map", "satellite"]);
  });
});
