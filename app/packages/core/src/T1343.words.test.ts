/**
 * (T1343 review) THE PLAIN-WORDS STRINGS NO OTHER TEST PINS WHOLE (AGENTS 33): each finished string, said in full, so a
 * reword is a test change in the same commit. Strings pinned elsewhere stay pinned there.
 */
import { describe, expect, it } from "vitest";
import { NOTIFY_WORDS } from "./alerts";
import { CONDITIONS_WORDS, disagreeNote, THROUGH_LAKE_WORDS } from "./conditions";
import { localStamp } from "./day";
import { GAUGE_PAGE_WORDS } from "./gaugePage";
import { NET_WORDS } from "./net";
import { PREDICT_WORDS } from "./spotVisits";
import type { Estimate } from "./trust";
import { UPDATE_WORDS } from "./updates";

const est = (spread: number) => ({ percentile: 0.5, plusMinus: 10, donors: 2, spread }) as unknown as Estimate;

describe("(T1343) Conditions words, whole", () => {
  it("the kept chart offline, with and without the time it was saved", () => {
    const t = Date.parse("2026-11-03T18:15:00Z");
    expect(CONDITIONS_WORDS.keptAsOf(t)).toBe(`The app could not get new readings. The line shows readings saved on this device on ${localStamp(t)}.`);
    expect(CONDITIONS_WORDS.keptAsOf(null))
      .toBe("The app could not get new readings. The line shows readings saved on this device. The app does not know when the readings were saved.");
  });
  it("the chart key with no past-years range", () => {
    expect(CONDITIONS_WORDS.key.noEnvelope).toBe("no past-years range (too few years of data)");
  });
  it("an answer read through a lake", () => {
    expect(THROUGH_LAKE_WORDS.named("below", "Pitt Lake"))
      .toBe("Measured below Pitt Lake. The lake makes river changes slower and smaller. Use this estimate only as a rough guide.");
    expect(THROUGH_LAKE_WORDS.general)
      .toBe("Measured across a lake. The lake makes river changes slower and smaller. Use this estimate only as a rough guide.");
  });
  it("gauges that disagree, under Change", () => {
    expect(disagreeNote(est(44), "change"))
      .toBe("These gauges do not agree. The range above covers what all of them expect. The range is not their average.");
  });
});

describe("(T1343) a gauge's own page speaks of ONE gauge", () => {
  it("the tide, a lake's backwater and a canal, whole", () => {
    expect(GAUGE_PAGE_WORDS.tidal).toBe("The tide reaches this gauge. The level here goes up and down with the tide. Water "
      + "pushed back from downstream also moves the level. The level is not only from this river.");
    expect(GAUGE_PAGE_WORDS.backwater).toBe("This gauge is where a lake meets the river. The level here goes up and down with "
      + "the lake, as well as with this river.");
    expect(GAUGE_PAGE_WORDS.diversion).toBe("This gauge is on a canal. The canal takes water out of the river. The gauge "
      + "shows the water in the canal, not all of the river.");
  });
});

describe("(T1343) More, alerts and updates words, whole", () => {
  it("the low-bandwidth setting's hint", () => {
    expect(NET_WORDS.setting.hint).toBe("For a slow connection. The regulations you open load first. The app downloads nothing "
      + "ahead of time. Large files come only when you ask.");
  });
  it("the alerts' lines", () => {
    expect(NOTIFY_WORDS.alerts.how).toBe("Each alert tells you one time when the gauge crosses its line. The alert is ready "
      + "again after the reading crosses back.");
    expect(NOTIFY_WORDS.add.noQuantity)
      .toBe("You cannot set an alert on this gauge. The app has no past flow or level data for this gauge.");
    expect(NOTIFY_WORDS.editor.customLabel).toBe("Custom level, 10 to 90 (50 is the middle level for the day in past years)");
    expect(NOTIFY_WORDS.refused.note).toBe("The app could not keep these old alerts. This version only sends an alert when a "
      + "gauge crosses a line. Set them again if you still want them.");
  });
  it("the data release's name in a sentence", () => {
    expect(UPDATE_WORDS.inline.release).toBe("the regulations, map and salmon data");
  });
  it("the predicted days' intro", () => {
    expect(PREDICT_WORDS.intro).toBe("This shows how good each of the next 5 days may be. The app uses your ratings of past "
      + "visits here. The app also uses how similar each day is to those visits. River flow and rain in the 3 days before count "
      + "most. Cloud and air pressure count next. Air temperature and wind count least. The score is not a promise of fish.");
  });
});
