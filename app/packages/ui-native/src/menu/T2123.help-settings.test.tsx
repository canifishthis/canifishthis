/**
 * (T2123, owner 2026-12-28: "Tiny fixes, in three lists") Through the real menu: Help's button beside the line about zoom buttons opens
 * Settings on More; a report opened from More has no kind chosen, and is sent as "other" when none is picked.
 */
import { afterEach, beforeEach, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { DataInput, ReportPayload } from "@app/core";
import { LayoutWidthContext, useMenu, type Route } from "@app/ui";
import { drawPhoneScreensOnWeb } from "../storeShots";
import { LIGHT } from "../theme";
import { MenuHost } from "./MenuHost";
import { MoreScreen } from "./MoreScreen";

beforeEach(() => drawPhoneScreensOnWeb(true));
afterEach(() => { cleanup(); drawPhoneScreensOnWeb(false); });
const NOW = Date.now();
const DATA: DataInput = { sources: null, validUntil: null, tiles: null, tilesPaired: true, feedFetchedAt: null, now: NOW, newRelease: null, forecastIssuedAt: null };
const sent: ReportPayload[] = [];
const sender = { send: async (p: ReportPayload) => { sent.push(p); return { kind: "sent" as const }; } };

function App() {
  const menu = useMenu();
  return (
    <LayoutWidthContext.Provider value={390}>
      <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} settingsAsked={menu.state.settingsAsked}
                  onPick={(k) => (k === "report" ? menu.report({ screen: "more" }, "more") : menu.show(k, "more"))} />
      <button data-testid="from-water" onClick={() => menu.report({ screen: "water · regs" })} />
      <button data-testid="help-elsewhere" onClick={() => menu.show("help")} />
      <MenuHost menu={menu} palette={LIGHT} loader={null} info={{ appBuild: null, contact: null, report: sender }} tiles={null}
                route={{ mode: "browse", tab: "more" } as unknown as Route} day={null} />
    </LayoutWidthContext.Provider>
  );
}
const settle = () => act(() => {
  for (const el of Array.from(document.body.querySelectorAll("*")))
    for (const t of ["animationend", "webkitAnimationEnd"]) el.dispatchEvent(new Event(t, { bubbles: true }));
});
const press = (id: string) => { act(() => { fireEvent.click(screen.getByTestId(id)); }); settle(); };
const chosen = () => screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true").map((r) => r.getAttribute("aria-label"));

it("Help's Settings button closes Help and opens Settings; there is none where More is not under Help", () => {
  render(<App />);
  press("menu-item-help");
  expect(screen.getByTestId("help-settings").textContent).toBe("Settings");
  press("help-settings");
  expect(screen.getByTestId("display-palette")).toBeTruthy();
  expect(screen.queryByTestId("help-facts")).toBeNull();
  cleanup();
  render(<App />);
  press("help-elsewhere");
  expect(screen.queryByTestId("help-settings")).toBeNull();
});

it("a report from More starts with no kind chosen and goes as Something else; from a water's page Wrong rule is chosen", async () => {
  render(<App />);
  press("menu-item-report");
  expect(chosen()).toEqual([]);
  act(() => { fireEvent.change(screen.getByTestId("report-what"), { target: { value: "It is slow" } }); });
  await act(async () => { fireEvent.click(screen.getByLabelText("Send report")); });
  expect(sent.map((p) => p.reason)).toEqual(["other"]);
  cleanup();
  render(<App />);
  press("from-water");
  expect(chosen()).toHaveLength(1);
});
