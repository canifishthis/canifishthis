/** (T1315) The add flow's pure parts: the typed coordinates, the three steps, the distances. Whole strings (AGENTS 33). */
import { describe, expect, it } from "vitest";
import { ADD_COORD_WORDS, addBack, addBackIsCancel, addNext, addStart, distanceText, nearestFirst, parseCoordinates } from "./addSpot";
import { ADD_SPOT_WORDS } from "./addSpotWords";

const pt = (lat: number, lon: number) => ({ ok: true, point: { lat, lon } });

describe("parseCoordinates: decimal degrees", () => {
  it.each([
    ["49.0975, -121.9671", pt(49.0975, -121.9671)],
    ["49.0975 -121.9671", pt(49.0975, -121.9671)],
    ["  49.0975,-121.9671  ", pt(49.0975, -121.9671)],
    ["49.0975 N 121.9671 W", pt(49.0975, -121.9671)],
    ["49,0975 -121,9671", pt(49.0975, -121.9671)],
    ["49,0975 N 121,9671 W", pt(49.0975, -121.9671)],
    ["49,0975, -121,9671", pt(49.0975, -121.9671)],
    ["49.0975, \u2212121.9671", pt(49.0975, -121.9671)],
    ["49.0975\u2013121.9671", pt(49.0975, -121.9671)],
    ["49.0975N, 121.9671W", pt(49.0975, -121.9671)],
    ["N49.0975 W121.9671", pt(49.0975, -121.9671)],
    ["121.9671 W, 49.0975 N", pt(49.0975, -121.9671)],
    ["49.0975° N, 121.9671° W", pt(49.0975, -121.9671)],
    ["-121.9671 W 49.0975 N", pt(49.0975, -121.9671)],
  ])("%s", (text, want) => { expect(parseCoordinates(text)).toEqual(want); });
});

describe("parseCoordinates: degrees and decimal minutes", () => {
  it.each([
    [`49°5.85'N 121°58.03'W`, pt(49.0975, -121.967167)],
    [`49°5'51"N 121°58'2"W`, pt(49.0975, -121.967222)],
    ["49 5 51 N, 121 58 2 W", pt(49.0975, -121.967222)],
    ["49 5 51 -121 58 2", pt(49.0975, -121.967222)],
    ["49 5.85 N, 121 58.03 W", pt(49.0975, -121.967167)],
    ["49 5.85 -121 58.03", pt(49.0975, -121.967167)],
    [`49°5.85′, -121°58.03′`, pt(49.0975, -121.967167)],
    ["N 49 5.85 W 121 58.03", pt(49.0975, -121.967167)],
  ])("%s", (text, want) => { expect(parseCoordinates(text)).toEqual(want); });
});

describe("parseCoordinates: refused with words", () => {
  it.each([
    ["", ADD_COORD_WORDS.empty],
    ["   ", ADD_COORD_WORDS.empty],
    ["Vedder River", ADD_COORD_WORDS.badCharacter("V")],
    ["49.0975 / -121.9", ADD_COORD_WORDS.badCharacter("/")],
    ["49,0975,-121,9671,5", ADD_COORD_WORDS.commaAmbiguous],
    ["49,5 121,9", ADD_COORD_WORDS.westless],
    ["49 5.5 51 N 121 58 2 W", ADD_COORD_WORDS.wholeMinutes],
    ["49 5 61 N 121 58 2 W", ADD_COORD_WORDS.badSeconds],
    ["49 5 51 N 121 58 2", ADD_COORD_WORDS.letters],
    ["49.1x, -121.9", ADD_COORD_WORDS.badCharacter("X")],
    ["49., -121.9", ADD_COORD_WORDS.unreadable],
    ["49.0975", ADD_COORD_WORDS.needTwo],
    ["49.0975, -121.9, 5", ADD_COORD_WORDS.needTwo],
    ["49 5.85 N", ADD_COORD_WORDS.letters],
    ["49.1 N 50.1 N", ADD_COORD_WORDS.letters],
    ["49.1 N, -121.9", ADD_COORD_WORDS.letters],
    ["49 61 N 121 58 W", ADD_COORD_WORDS.badMinutes],
    ["49 60 N 121 58 W", ADD_COORD_WORDS.badMinutes],
    ["49.5 5 N 121 58 W", ADD_COORD_WORDS.wholeDegrees],
    ["95.1, -121.9", ADD_COORD_WORDS.badLat],
    ["49.1, -190.9", ADD_COORD_WORDS.badLon],
    ["-49.1 N 121.9 W", ADD_COORD_WORDS.signClash],
    ["49.0975, 121.9671", ADD_COORD_WORDS.westless],
    ["49.0975 N 121.9671 E", ADD_COORD_WORDS.outside],
    ["40.7128, -74.0060", ADD_COORD_WORDS.outside],
    ["0, 0", ADD_COORD_WORDS.outside],
  ])("%j", (text, why) => { expect(parseCoordinates(text)).toEqual({ ok: false, why }); });

  it("pins the words whole", () => {
    const { badCharacter, ...words } = ADD_COORD_WORDS;
    expect(badCharacter("V")).toBe(`The app cannot read "V" in the coordinates. Use digits, N, S, E or W, a minus sign, a point, and the ° ' " marks.`);
    expect(words).toEqual({
      empty: "Type the coordinates, like 49.0975, -121.9671 or 49°5.85'N 121°58.03'W.",
      unreadable: "The app cannot read those coordinates. Try 49.0975, -121.9671 or 49°5.85'N 121°58.03'W.",
      needTwo: "A point needs a latitude and a longitude. Give two numbers, or two sets of degrees and minutes.",
      badMinutes: "Minutes must be 0 or more, and less than 60.",
      wholeDegrees: "With minutes, the degrees are a whole number (49°5.85').",
      wholeMinutes: "With seconds, the minutes are a whole number (49°5'51\").",
      badSeconds: "Seconds must be 0 or more, and less than 60.",
      commaAmbiguous: "The app cannot tell if this comma is a decimal or a gap between two numbers. Use a point for decimals (49.0975, -121.9671).",
      badLat: "Latitude must be from -90 to 90.",
      badLon: "Longitude must be from -180 to 180.",
      letters: "Give one latitude (N or S) and one longitude (E or W).",
      signClash: "Use a minus sign or a letter, not both.",
      westless: "Longitude in British Columbia is west. Write it with a minus (-121.9671) or with W (121.9671 W).",
      outside: "That point is outside British Columbia. This app only covers B.C. waters.",
    });
  });
});

describe("the steps", () => {
  it("opens at 1 (a point given still picks its water first) and at 3 for a visit to a saved spot", () => {
    expect([addStart({ visitOf: null }), addStart({ visitOf: "s1" })])
      .toEqual([{ step: 1, visitOf: null, picked: false }, { step: 3, visitOf: "s1", picked: false }]);
  });
  it("Next walks 1, 2, 3 and stops; back walks 3, 2, 1 and then leaves", () => {
    let n = addStart({ visitOf: null });
    const forward = [n.step]; n = addNext(n); forward.push(n.step); n = addNext(n); forward.push(n.step); n = addNext(n); forward.push(n.step);
    expect(forward).toEqual([1, 2, 3, 3]);
    const back: (number | null)[] = [];
    let b: typeof n | null = n;
    while (b !== null) { back.push(b.step); b = addBack(b); }
    expect(back).toEqual([3, 2, 1]);
  });
  it("a visit's step 3 has no step 2 behind it: back leaves (to the spot page, or the list)", () => {
    expect(addBack({ step: 3, visitOf: "s1", picked: false })).toBeNull();
  });
  it("a visit picked on step 1 goes back to step 1, the new spot's typing untouched (it is held by the page)", () => {
    expect(addBack({ step: 3, visitOf: "s1", picked: true })).toEqual({ step: 1, visitOf: null, picked: false });
  });
  it("the top-left word is Cancel on step 1 only, as the picture has it", () => {
    expect([addBackIsCancel({ step: 1, visitOf: null, picked: false }), addBackIsCancel({ step: 2, visitOf: null, picked: false }),
            addBackIsCancel({ step: 3, visitOf: "s1", picked: false }), addBackIsCancel({ step: 3, visitOf: "s1", picked: true }),
            ]).toEqual([true, false, false, false]);
  });
  it("says the steps in the picture's words", () => {
    expect(ADD_SPOT_WORDS.steps).toEqual(["1 Where", "2 The spot", "3 This visit"]);
  });
});

describe("distances", () => {
  it("says metres under a kilometre, one decimal under ten, whole above", () => {
    expect([distanceText(0.04), distanceText(0.0004), distanceText(1.2), distanceText(6), distanceText(14.4)])
      .toEqual(["40 m", "10 m", "1.2 km", "6 km", "14 km"]);
  });
  it("orders nearest first from a fix, and keeps the order given (no distance) without one", () => {
    const spots = [{ id: "far", lat: 49.5, lon: -121 }, { id: "near", lat: 49.0, lon: -121.9 }];
    const here = { lat: 49.0, lon: -121.9 };
    expect(nearestFirst(spots, here).map((r) => [r.spot.id, r.km === null ? null : Math.round(r.km)])).toEqual([["near", 0], ["far", 86]]);
    expect(nearestFirst(spots, null).map((r) => [r.spot.id, r.km])).toEqual([["far", null], ["near", null]]);
  });
});

describe("the add flow's words, pinned whole (AGENTS 33)", () => {
  it("says these, in the picture's words", () => {
    const { stepLabel, visitLabel, spotLine, away, coordsFound, arrived, rateLabel, rateClear, clarityLabel, ...table } = ADD_SPOT_WORDS;
    expect(table).toEqual({
      visitTitle: "Add a visit", here: "Save a spot here",
      visitAsk: { title: "Discard this visit?", detail: "The day, stars, notes and photos you added will be deleted. The spot stays." },
      title: "Add", steps: ["1 Where", "2 The spot", "3 This visit"],
      cancel: "Cancel", back: "Back", next: "Next",
      where: "Where is the new spot?", mine: "At my location",
      mineDetail: "Uses the phone's location once, only while the app is open", mineBusy: "Finding your location…",
      pick: "Pick on the map", pickDetail: "Tap the water, then the exact place",
      coords: "Enter coordinates", coordsDetail: "Decimal degrees, or degrees and minutes",
      another: "Or another visit to a saved spot", visit: "+ Visit", allSpots: "All saved spots", allSpotsLabel: "All saved spots",
      coordsTitle: "Enter coordinates",
      coordsHint: "Type a latitude and a longitude, like 49.0975, -121.9671 or 49°5.85'N 121°58.03'W",
      coordsField: "Coordinates", coordsUse: "Use this point",
      pickWater: "Tap the stream or lake your spot is on",
      pickNeed: "Pick the water for this spot. The gauge and readings come from that water.", pickPoint: "Tap the exact place", pickPointMove: "Tap where the pin goes",
      pickChose: "Water picked", pickNoWater: "No water picked", pickWaterDo: "Pick the water", pickWaterChange: "Change the water",
      pickUseWater: "Use this water",
      pickFailed: "The water you tapped could not be read, so it was not picked. Tap it again.",
      moveThePin: "Move the pin", unnamedWater: "Water not picked", name: "Name", nameHint: "Name this spot",
      about: "About this spot", aboutHint: "How to get in, where fish stay, what to bring. This note belongs to the spot, not to one day.",
      folder: "Folder", folderLabel: "Choose the folder", folderNone: "Not in a folder",
      foldersUnreadable: "Your folders could not be read, so this spot will not be put in one.",
      when: "When were you there?", pickDay: "Pick a day…", earlierDay: "Earlier day", laterDay: "Later day",
      earlierHour: "Earlier hour", laterHour: "Later hour",
      rate: "How good was the day?", clarity: "Water clarity",
      notes: "What happened this day", notesHint: "What you caught, what worked, what the water was like",
      parkingTitle: "Where you park (optional)",
      save: "Save spot and visit", saveVisit: "Save visit", reading: "Reading the water",
      skip: "Save spot only", skipLabel: "Skip this visit and save the spot only",
      skipAsk: { label: "Save the spot without this visit?", title: "Save the spot without this visit?",
                 detail: "The day, stars, clarity, notes and photos you added for this visit are not saved. The spot is saved.",
                 keep: "Keep the visit", go: "Save spot only" },
      noPoint: "This spot has no place yet, so it was not saved. Go back to step 1 and say where it is.",
      spotGone: "That spot is no longer saved, so the visit could not be added.",
      recorded: "The weather and the flow are recorded for this day.",
    });
    expect([stepLabel(2, "2 The spot", true), stepLabel(1, "1 Where", false), visitLabel("Tamihi riffle"),
            spotLine("Vedder River", away("40 m")), spotLine(null, null), spotLine("Vedder River", null), coordsFound("49.0975, -121.9671"),
            arrived("7 am"), rateLabel(4, "Good"), rateClear(4), clarityLabel(3, "Stained")]).toEqual([
      "2 The spot, step 2 of 3, current", "1 Where, step 1 of 3", "Add a visit to Tamihi riffle",
      "Vedder River · 40 m away", "", "Vedder River", "Found 49.0975, -121.9671",
      "Arrived about 7 am", "4 of 5, Good", "4 stars, press again to clear", "3 of 5 drops, Stained"]);
  });
});
