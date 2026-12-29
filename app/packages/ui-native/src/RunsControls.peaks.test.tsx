/**
 * T377 — peak markers on the Runs histogram: each chosen species' busiest pentad in its own colour (the season's, in ink,
 * when nothing is stacked), placed over that pentad's bar, named in core's words; no run, no marker.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RUN_WORDS, pentadLabel } from "@app/core";
import { RunDaySlider } from "./RunsControls";
import { LIGHT } from "./theme";

afterEach(cleanup);

/** a palette colour as the browser reads it back */
const css = (c: string) => { const d = document.createElement("div"); d.style.backgroundColor = c; return d.style.backgroundColor; };

const z = { spawn: 0, pass: 0 };
const season = (at: number, n = 73) => Array.from({ length: n }, (_, i) => (i === at ? { spawn: 0.5, pass: 0.2 } : i === at + 1 ? { spawn: 0.1, pass: 0 } : z));
const slider = (p: Partial<Parameters<typeof RunDaySlider>[0]>) => render(
  <RunDaySlider pentad={0} today={0} playing={false} onPentad={() => {}} onPlay={() => {}} season={season(40)}
                theme="light" palette={LIGHT} {...p} />);

describe("(T377) the Runs histogram's peaks", () => {
  it("one marker per chosen species, at its own busiest bar, in its colour, named whole", () => {
    slider({ bySpecies: [{ name: "Chinook", colour: LIGHT.accent, season: season(30) },
                         { name: "Coho", colour: LIGHT.sub, season: season(50) }] });
    const chinook = screen.getByTestId("run-peak-Chinook"), coho = screen.getByTestId("run-peak-Coho");
    expect(chinook.style.left).toBe(`${(30.5 / 73) * 100}%`);
    expect(coho.style.left).toBe(`${(50.5 / 73) * 100}%`);
    expect(getComputedStyle(chinook).backgroundColor).toBe(css(LIGHT.accent));
    expect(chinook.getAttribute("aria-label")).toBe(RUN_WORDS.slider.peak("Chinook", 30));
    expect(screen.queryByTestId("run-peak-season")).toBeNull();
  });

  it("unstacked: the season's own peak in ink", () => {
    slider({});
    const m = screen.getByTestId("run-peak-season");
    expect(m.style.left).toBe(`${(40.5 / 73) * 100}%`);
    expect(m.getAttribute("aria-label")).toBe(RUN_WORDS.slider.peak(null, 40));
  });

  it("a species with no run is no marker", () => {
    slider({ bySpecies: [{ name: "Pink (odd)", colour: LIGHT.accent, season: Array.from({ length: 73 }, () => z) }] });
    expect(screen.queryByTestId("run-peak-Pink (odd)")).toBeNull();
  });
});

describe("(T1372 14) the scrubber's line and its date", () => {
  it("a 2 px ink line sits at the chosen day; its date (core's pentadLabel, whole) shows while the track has focus", () => {
    slider({ pentad: 40 });
    expect(screen.getByTestId("run-scrub-line")).toBeTruthy();
    expect(screen.queryByTestId("run-scrub-date")).toBeNull();
    fireEvent.focus(screen.getByTestId("run-slider-track"));
    expect(screen.getByTestId("run-scrub-date").textContent).toBe(pentadLabel(40));
    expect(pentadLabel(40)).toMatch(/^[A-Z][a-z]{2} \d{1,2}/);
    fireEvent.blur(screen.getByTestId("run-slider-track"));
    expect(screen.queryByTestId("run-scrub-date")).toBeNull();
  });
});

describe("(T2125) the chart with every fish on, and the date label after a tap", () => {
  const flat = (v: number) => Array.from({ length: 73 }, () => ({ spawn: v, pass: 0 }));
  it("a small run stands on the line, 3 px at least and in full colour; one in under a tenth of its areas is left out", () => {
    slider({ season: season(40), bySpecies: [{ name: "Steelhead", colour: LIGHT.accent, season: flat(0.12) }, { name: "Coho", colour: LIGHT.sub, season: flat(0.01) },
      { name: "Chum", colour: LIGHT.ink, season: Array.from({ length: 73 }, (_, i) => ({ spawn: i === 60 ? 1 : 0, pass: 0 })) }] });
    const day = screen.getByTestId("run-slider-track").firstElementChild!.firstElementChild!;
    expect([...day.children].map((b) => (b as HTMLElement).style.height)).toEqual(["0px", "0px", "3px"]);
    expect((day.lastElementChild as HTMLElement).style.opacity).toBe("");
    expect((day.parentElement as HTMLElement).style.bottom).toBe("26.5px");
  });
  it("a finger's tap leaves no date over the Today button; the arrow keys show it again", () => {
    slider({ pentad: 40 });
    const track = screen.getByTestId("run-slider-track");
    fireEvent.mouseDown(track, { button: 0, buttons: 1 });
    expect(screen.queryByTestId("run-scrub-date")).not.toBeNull();
    fireEvent.mouseUp(track);
    fireEvent.focus(track);
    expect(screen.queryByTestId("run-scrub-date")).toBeNull();
    fireEvent.keyDown(track, { key: "ArrowRight" });
    expect(screen.queryByTestId("run-scrub-date")).not.toBeNull();
  });
});

it("(T2104) the track ends half a thumb short of the panel's edge, the bars and the letters with it", () => {
  slider({ pentad: 72, today: 72 });
  const room = screen.getByTestId("run-slider-room");
  expect([room.style.marginRight, room.contains(screen.getByTestId("run-slider-track"))]).toEqual(["14px", true]);
});
