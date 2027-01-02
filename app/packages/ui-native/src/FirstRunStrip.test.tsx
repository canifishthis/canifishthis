/** (T1152, owner 2027-01-02 "A: strip at the bottom") the website's water page: the first-run notice is a strip under the page; the home page and phones keep the sheet */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FIRST_RUN_VERSION, LEGAL_WORDS, SHEET_WORDS } from "@app/core";
import { createUnitsSetting, UnitsRoot } from "@app/ui";
import { FirstRunNotice, useFirstRun, type FirstRunStore } from "./FirstRunNotice";
import { FirstRunStrip, STRIP_ON_WATER } from "./FirstRunStrip";
import * as phone from "./FirstRunStrip.native";
import { LIGHT } from "./theme";

afterEach(cleanup);
const W = LEGAL_WORDS.firstRun;
const memory = (v: string | null = null): FirstRunStore & { v: string | null } => { const s = { v, read: () => s.v, write: (t: string) => { s.v = t; } }; return s; };

/** the notice as Shell mounts it */
function Notice({ store, onWater }: { store: FirstRunStore; onWater: boolean }) {
  const s = useFirstRun(store, onWater);
  return <>
    {s.strip && <FirstRunStrip palette={LIGHT} onAccept={s.accept} onMore={s.more!} />}
    <FirstRunNotice state={s} palette={LIGHT} /><span data-testid="waiting">{String(s.waiting)}</span>
  </>;
}
const page = (store: FirstRunStore, onWater: boolean) => <UnitsRoot setting={createUnitsSetting({ read: () => null, write() {} })}><Notice store={store} onWater={onWater} /></UnitsRoot>;
const up = () => ["first-run-strip", "first-run-notice", "first-run-units"].filter((id) => screen.queryByTestId(id) !== null);
/** react-native-web's Modal leaves when its exit animation ends; jsdom runs none, so the end is sent by hand (as in closingControls.test) */
const settle = () => { for (const portal of [...document.body.children]) { const box = portal.firstElementChild; if (box) act(() => { box.dispatchEvent(new Event("animationend", { bubbles: true })); box.dispatchEvent(new Event("webkitAnimationEnd", { bubbles: true })); }); } };
const press = (id: string) => act(() => { fireEvent.click(screen.getByTestId(id)); });

describe("the first-run strip (T1152)", () => {
  it("a water's page: the strip alone, with its three lines, and no sheet over the rules", () => {
    render(page(memory(), true));
    expect([up(), screen.getByTestId("first-run-strip").textContent]).toEqual([["first-run-strip"], "Not the official regulationsRead moreI understand"]);
    expect(screen.queryAllByRole("heading")).toEqual([]);
  });

  it("I understand stores the notice and ends the strip; the units wait for the map, and nothing else opens by itself before them", () => {
    const store = memory(), { rerender } = render(page(store, true));
    press("first-run-accept");
    expect([store.v, up(), screen.getByTestId("waiting").textContent]).toEqual([FIRST_RUN_VERSION, [], "true"]);
    rerender(page(store, false));
    expect(up()).toEqual(["first-run-units"]);
    press("first-run-units-done");
    expect([up(), screen.getByTestId("waiting").textContent]).toEqual([[], "false"]);
  });

  it("Read more opens the whole notice; closed unread it is the strip again, and I understand there ends it", () => {
    const store = memory();
    render(page(store, true));
    press("first-run-more");
    expect([up(), screen.getByText(W.points[2]!.body).tagName.length > 0]).toEqual([["first-run-notice"], true]);
    act(() => { fireEvent.click(screen.getAllByLabelText(SHEET_WORDS.close)[0]!); });
    settle();
    expect([up(), store.v]).toEqual([["first-run-strip"], null]);
    press("first-run-more");
    press("first-run-accept");
    settle();
    expect([up(), store.v]).toEqual([[], FIRST_RUN_VERSION]);
  });

  it("not accepted, then the map: the whole notice, as on a first visit to the home page", () => {
    const store = memory(), { rerender } = render(page(store, true));
    rerender(page(store, false));
    expect(up()).toEqual(["first-run-notice"]);
  });

  it("accepted before: nothing; and the phone app never has the strip", () => {
    render(page(memory(FIRST_RUN_VERSION), true));
    expect([up(), STRIP_ON_WATER, phone.STRIP_ON_WATER, phone.FirstRunStrip()]).toEqual([[], true, false, null]);
  });
});
