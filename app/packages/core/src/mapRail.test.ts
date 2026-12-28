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
        mineOff: "Location is off for this app. You cannot use At my location. "
          + "The app uses your location only while it is open.",
        mineNone: "The app cannot get your location here. You cannot use At my location. "
          + "The app uses your location only while it is open.",
        noLocation: "The app could not get your location. The app did not add a spot. The app uses your location only while it is open.",
        show: "Show",
        emptyTitle: "No spots yet",
        emptyBody: "Save the places you fish. A spot keeps the water, the day, the river and weather, your notes and your "
          + "photos.\nTap Add at the top, or press and hold the map.\nSpots are saved on this phone and in the phone's backup. "
          + "They are not on the website yet.",
        refresh: "Refresh",
        refreshNone: { offline: "You have no connection now. The app gets it when you are back online.", failed: "The app could not get it now. Try again later." },
        refreshing: "Refreshing…", refreshLabel: "Refresh spots",
      },
      drop: { title: "New spot", detail: "Next you name the spot, then add your visit.",
              go: "Continue", cancel: "Cancel" },
      LOCATION_WHILE_OPEN: "The app uses your location only while it is open.",
    });
    // (T1315, owner: "every location service item ... only when app is open") the two lines a refused or lost fix says
    expect(MY_LOCATION.far).toBe("You are outside British Columbia. This app covers only B.C. waters. The map cannot use your location here. "
      + "The map and the regulations still work. The app uses your location only while it is open.");
    expect([MY_LOCATION.denied, MY_LOCATION.deniedWeb, MY_LOCATION.noFix]).toEqual([
      "Location is off for this app. Turn it on in your device settings, then tap again. The app uses your location only while it is open.",
      "Location is blocked for this website. Allow it in your browser, next to the address, then tap again.",
      "The app could not find your location. Try again outside. Or check that location is on. The app uses your location only while it is open.",
    ]);
    expect([showLabel("Tamihi run"), where(49.09744, -121.96752)])
      .toEqual(["Show Tamihi run on the map", "49.0974, -121.9675"]);
  });
});
