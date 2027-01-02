/** (T2169) "Forecast from" by the real hooks: no control without models, the list with each forecast's days, a pick kept and told, a lost file said. */
import { Dimensions } from "react-native";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OWN_MODEL } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import { clearAnswers, createForecastModelSetting, feedMoved, ForecastModelRoot, resetFeedVersions, useForecastFrom, useModelInUse, type ForecastModelSetting, type PanelFeed } from "@app/ui";
import { ForecastFromLine, OwnForecastNote } from "./ForecastFrom";
import { LIGHT } from "./theme";

/** each text's own limit of growth, which no browser draws */
vi.mock("./Text", async (real) => {
  const { Text: Real, ...rest } = await real<typeof import("./Text")>();
  return { ...rest, Text: (p: Parameters<typeof Real>[0]) => <Real {...p} {...{ dataSet: { cap: p.maxFontSizeMultiplier } }} /> };
});

const S = 7 as SectionId;
const index = (p: number | null, model?: string) => ({ stations: { G: { percentile: 0.5, discharge: 0.5, parameter: "discharge", observedAt: new Date().toISOString(),
  ahead: p === null ? {} : Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, { discharge: p }])) } }, models: ["RIFFLE", "CLEVER"], ...(model ? { model } : {}) });
const source = { panelsFor: async () => new Map(), lakeStationsFor: async () => new Map([[S, "G"]]) } as unknown as WaterSource;
let kept = "", setting: ForecastModelSetting, lost = false;
const feed = (models = true): PanelFeed => ({
  index: async () => { const m = setting.get(); return { ...index(0.5, m ?? undefined), ...(models ? {} : { models: undefined }) } as never; },
  choices: async () => { if (lost) throw new Error("gone"); return { models: ["RIFFLE", "CLEVER"], by: (m: string | null) => index(m === null ? 0.5 : m === "RIFFLE" ? 0.95 : null, m ?? undefined) as never }; },
});
const PLACE = { section: S };
function Row({ f }: { f: PanelFeed }) {
  const from = useForecastFrom(source, f, PLACE);
  return <>{from ? <ForecastFromLine from={from} palette={LIGHT} /> : null}<OwnForecastNote model={from?.use} palette={LIGHT} /></>;
}
const draw = (f = feed()) => render(<ForecastModelRoot setting={setting}><Row f={f} /></ForecastModelRoot>);
const rows = () => screen.getAllByRole("radio").map((r) => [r.getAttribute("aria-label")!.split(":")[0], r.getAttribute("aria-checked")]);

beforeEach(() => { kept = ""; lost = false; setting = createForecastModelSetting({ read: () => kept, write: (t) => { kept = t; } }, () => feedMoved("gauges")); });
afterEach(() => { cleanup(); clearAnswers(); resetFeedVersions(); });

it("the feed offers nothing: no control, and nothing said", async () => {
  const f = feed(false), asked = vi.spyOn(f, "index");
  const { container } = draw(f);
  await waitFor(() => expect(asked).toHaveBeenCalled());
  await act(async () => { await Promise.resolve(); });
  expect(container.textContent).toBe("");
});

it("a kept pick counts only while the feed offers it: else the chart opens as it does for everybody", async () => {
  kept = "RIFFLE"; setting = createForecastModelSetting({ read: () => kept, write: (t) => { kept = t; } }, () => feedMoved("gauges"));
  const Use = ({ model }: { model: string | undefined }) => { const [index] = useState(() => async () => ({ ...(model ? { model } : {}) })); return <>{useModelInUse(index) ?? "none"}</>; };
  const at = (model?: string) => render(<ForecastModelRoot setting={setting}><Use model={model} /></ForecastModelRoot>).container;
  const gone = at();
  await waitFor(() => expect(gone.textContent).toBe("none"));
  cleanup(); clearAnswers();
  const there = at("RIFFLE");
  await act(async () => { await Promise.resolve(); });
  expect(there.textContent).toBe("RIFFLE");
});

// MUTATION PIN (T2214): at the largest text the names left each day 20 px, and the days' letters ran into each other ("SMTWTFS" cut in half)
it("with large text the names stop growing where a label does, so the seven days keep their room", async () => {
  const wide = async (fontScale: number, width = 1024, own?: number) => {
    const spy = vi.spyOn(Dimensions, "get").mockReturnValue({ ...Dimensions.get("window"), fontScale, width });
    draw();
    fireEvent.click(await screen.findByTestId("forecast-from"));
    const list = await screen.findByTestId("forecast-from-list");
    // react-native-web's own way in: jsdom lays nothing out
    if (own) act(() => (list as unknown as { __reactLayoutHandler: (e: object) => void }).__reactLayoutHandler({ nativeEvent: { layout: { width: own } } }));
    const w = parseFloat(getComputedStyle(screen.getByText("CLEVER").parentElement!).width);
    const caps = new Set([...list.querySelectorAll("[data-cap]")].filter((t) => !/^beta$/i.test(t.textContent!)).map((t) => t.getAttribute("data-cap")));
    cleanup(); clearAnswers(); spy.mockRestore();
    return [w, ...caps].map(Number);
  };
  expect([await wide(1), await wide(1.3), await wide(2)]).toEqual([[124, 1.3], [161, 1.3], [161, 1.3]]);
  // and in a narrow list (337: the map card's on a phone 360 wide, 297 on one 320 wide) every word of the list a little sooner, so that "We", the widest (17.2 px), is whole in its seventh of the row
  for (const width of [360, 337, 297]) {
    const [name, cap, ...more] = await wide(2, width === 360 ? width : 1024, width);
    expect([more, (width - 24 - name! - 12) / 7 >= 17.2 * cap!], String(width)).toEqual([[], true]);
  }
});

it("closed it names the blend; opened, a row for each with its days; a pick is kept, told to the feed, named, and closes the list", async () => {
  draw();
  const line = await screen.findByTestId("forecast-from");
  expect([line.textContent, line.getAttribute("aria-expanded")]).toEqual(["Forecast fromB.C. blend", "false"]);
  fireEvent.click(line);
  await screen.findByTestId("forecast-from-list");
  expect(rows()).toEqual([["B.C. blend", "true"], ["RIFFLE beta", "false"], ["CLEVER", "false"]]);
  expect(screen.getByTestId("forecast-from-CLEVER").getAttribute("aria-label")).toMatch(/^CLEVER: (\w{3} no forecast(; )?){7}$/);
  expect(screen.getByTestId("forecast-from-RIFFLE").getAttribute("aria-label")).toMatch(/^RIFFLE beta: (\w{3} very high(; )?){7}$/);
  fireEvent.click(screen.getByTestId("forecast-from-RIFFLE"));
  await waitFor(() => expect(screen.getByTestId("forecast-from").textContent).toBe("Forecast fromRIFFLE beta"));
  expect([kept, screen.queryByTestId("forecast-from-list"), screen.getByTestId("own-forecast-note").textContent])
    .toEqual([OWN_MODEL, null, "RIFFLE is this app's own forecast. It is new, so check the river before you go."]);
  fireEvent.click(screen.getByTestId("forecast-from"));
  fireEvent.click(await screen.findByTestId("forecast-from-B.C. blend"));
  await waitFor(() => expect(screen.queryByTestId("own-forecast-note")).toBeNull());
  expect(kept).toBe("");
});

it("a lost file is said, with Try again, never as rows with no forecast", async () => {
  lost = true;
  draw();
  fireEvent.click(await screen.findByTestId("forecast-from"));
  await screen.findByTestId("forecast-from-pending");
  expect(screen.queryAllByRole("radio")).toEqual([]);
  lost = false;
  fireEvent.click(screen.getByText("Try again"));
  await waitFor(() => expect(rows().length).toBe(3));
});

it("the pick is read back at the next start", () => {
  kept = "CLEVER";
  expect(createForecastModelSetting({ read: () => kept, write: () => {} }, () => {}).get()).toBe("CLEVER");
});
