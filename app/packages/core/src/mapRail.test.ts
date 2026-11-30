/** The map rail's words, pinned whole (owner 2026-10-21): a changed word fails here with the whole table in view. */
import { describe, expect, it } from "vitest";
import { MAP_RAIL, LOCATION_WHILE_OPEN, MY_LOCATION, SPOT_DROP, SPOTS_MENU } from "./mapRail";

describe("the map rail's words", () => {
  it("the rail, the menu and the drop sheet say these, and nothing else", () => {
    const { showLabel, ...menu } = SPOTS_MENU;
    const { where, ...drop } = SPOT_DROP;
    expect({ MAP_RAIL, menu, drop, LOCATION_WHILE_OPEN }).toEqual({
      MAP_RAIL: { label: "Map tools", layers: "Layers", layersLabel: "Choose layers" },
      menu: {
        title: "Spots",
        add: "Add", addLabel: "Add a spot",
        addMine: "At my location",
        mineOff: "Location access is turned off for this app, so At my location is not offered. "
          + "The app uses your location only while it is open.",
        mineNone: "Your location is not available here, so At my location is not offered. "
          + "The app uses your location only while it is open.",
        noLocation: "Your location could not be read, so no spot was started. The app uses your location only while it is open.",
        show: "Show",
        emptyTitle: "No spots yet",
        emptyBody: "Save the places you fish: the water, the day, how the river and the weather were, and your notes and "
          + "photos.\nAdd one below, or press and hold the map.\nSaved on this phone and in its backup. Not on the website yet.",
        refresh: "Refresh", refreshing: "Refreshing…", refreshLabel: "Refresh spots",
      },
      drop: { title: "New spot", detail: "Next you name the spot, then add your visit.",
              go: "Continue", cancel: "Cancel" },
      LOCATION_WHILE_OPEN: "The app uses your location only while it is open.",
    });
    // (T1315, owner: "every location service item ... only when app is open") the two lines a refused or lost fix says
    expect(MY_LOCATION.far).toBe("You're outside British Columbia. This app only covers B.C. waters, so your location won't help here — "
      + "the map and regulations still work. The app uses your location only while it is open.");
    expect([MY_LOCATION.denied, MY_LOCATION.noFix]).toEqual([
      "Location is off for this app. Turn it on in your device settings, then tap again. The app uses your location only while it is open.",
      "Your location could not be found. Try again outside, or check location is on. The app uses your location only while it is open.",
    ]);
    expect([showLabel("Tamihi run"), where(49.09744, -121.96752)])
      .toEqual(["Show Tamihi run on the map", "49.0974, -121.9675"]);
  });
});
