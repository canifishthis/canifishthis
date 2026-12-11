/**
 * (T1434) THE PHONE'S WAY INTO THE DEVELOPER CARD: a long press on More → About's version row. A Mapbox map draws no ©
 * chip of ours (its own (i)), so the chip's long press (T476) reached nothing. A production build gives the row no
 * handler at all; a development or staging build opens the same card the web's © long press opens.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MENU_WORDS, resolveAppVersion } from "@app/core";
import { BackLayerContext, LayoutWidthContext, useBack, useMenu, useRoute } from "@app/ui";
import { LIGHT } from "../theme";
import { MenuContext } from "./MenuContext";
import type { MenuInfo } from "./MenuHost";

const gate = { on: true, phone: true };
vi.mock("./phoneWay", () => ({ get PHONE_DEVELOPER_WAY() { return gate.phone; } }));   // the real pair: phoneWay.web.ts false, phoneWay.native.ts true
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), get LAB_ON() { return gate.on; } }));

const { MenuHost } = await import("./MenuHost");

beforeEach(() => { gate.phone = true; });                                  // a phone; the web case sets its own
afterEach(() => { cleanup(); gate.on = true; vi.useRealTimers(); });

const INFO: MenuInfo = { appBuild: "0.12.0 (build 9)", contact: null };
/** (T1493 lane M) a staging build that states its facts: About lists them one per row */
const STAGING: MenuInfo = { ...INFO, build: resolveAppVersion({ version: "0.12.0", build: "9", sha: "a1b2c3d", rc: "v0.12.0-rc.1" }),
  env: { about: { env: "staging", built: "staging", origin: "https://s.example", switchable: false }, pending: null, pick: () => {} } };

function Host({ out, info = INFO }: { out: { menu?: ReturnType<typeof useMenu> }; info?: MenuInfo }) {
  const [route, go] = useRoute();
  const b = useBack(route, go, null);
  const menu = useMenu();
  out.menu = menu;
  return (
    <LayoutWidthContext.Provider value={null}>
      <BackLayerContext.Provider value={b.layers}>
        <MenuContext.Provider value={menu}>
          <MenuHost menu={menu} palette={LIGHT} loader={null} info={info} tiles={null} route={route} day={null} />
        </MenuContext.Provider>
      </BackLayerContext.Provider>
    </LayoutWidthContext.Provider>
  );
}

function about(info?: MenuInfo) {
  const out: { menu?: ReturnType<typeof useMenu> } = {};
  render(<Host out={out} info={info} />);
  act(() => { out.menu!.show("about", "more"); });
}

/** A press held down past the long-press delay (react-native-web's responder: mouse down, the timer, mouse up). */
function hold(el: Element) {
  vi.useFakeTimers();
  act(() => { fireEvent.mouseDown(el); });
  act(() => { vi.advanceTimersByTime(1500); });
  act(() => { fireEvent.mouseUp(el); });
  vi.useRealTimers();
}

describe("T1434: the Developer card's way in on a phone", () => {
  it("a development or staging build: a long press on the app's version row opens the card", () => {
    about();
    expect(screen.queryByTestId("developer-card")).toBeNull();
    hold(screen.getByTestId(`about-version-${MENU_WORDS.about.app}`));
    expect(screen.getByTestId("developer-card")).toBeTruthy();
  });

  it("the web (AGENTS 34a: only web features): no handler on the row, even in a development build; the web's way is the © chip", () => {
    gate.phone = false;
    about();
    expect(screen.queryByTestId("about-developer-way")).toBeNull();
    hold(screen.getByTestId(`about-version-${MENU_WORDS.about.app}`));
    expect(screen.queryByTestId("developer-card")).toBeNull();
  });

  it("(T1493 lane M) a staging build lists its facts one per row, and the Version row is still the way in", () => {
    about(STAGING);
    expect(screen.getAllByTestId(/^about-version-/).map((e) => e.textContent))
      .toEqual(["0.12.0", "9", "rc.1", "a1b2c3d", "Development bundle", "Not stated", "Not stated"]);
    expect(screen.getAllByTestId("about-developer-way")).toHaveLength(1);
    hold(screen.getByTestId(`about-version-${MENU_WORDS.about.app}`));
    expect(screen.getByTestId("developer-card")).toBeTruthy();
  });

  it("a short press opens nothing", () => {
    about();
    act(() => { fireEvent.click(screen.getByTestId(`about-version-${MENU_WORDS.about.app}`)); });
    expect(screen.queryByTestId("developer-card")).toBeNull();
  });

  it("only the app's own row is the way: the other versions' rows are not", () => {
    about();
    expect(screen.getAllByTestId("about-developer-way")).toHaveLength(1);
    hold(screen.getByTestId(`about-version-${MENU_WORDS.about.regulations}`));
    expect(screen.queryByTestId("developer-card")).toBeNull();
  });

  it("production: the row has no long-press handler at all, and a long press opens no card", () => {
    gate.on = false;
    about();
    expect(screen.queryByTestId("about-developer-way")).toBeNull();
    hold(screen.getByTestId(`about-version-${MENU_WORDS.about.app}`));
    expect(screen.queryByTestId("developer-card")).toBeNull();
  });
});
