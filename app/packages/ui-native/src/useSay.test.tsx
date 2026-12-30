/** (T2125, look-speak-change) What a screen reader hears when the screen changes, as a browser does it (`speak.web.ts`), and a phone's calls. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as RN from "react-native";
import { dayRange } from "@app/core";
import { Text } from "./Text";
import { Confirm } from "./spot/Confirm";
import { PageFrame } from "./spot/PageFrame";
import { SpotMenu } from "./spot/SpotMenu";
import { DayCalendar } from "./DayCalendar";
import { LIGHT } from "./theme";
import { say } from "./speak";
import { PageShownContext, useGiveBack, usePageName, useSay } from "./useSay";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); document.querySelectorAll("[data-said]").forEach((e) => e.remove()); });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const heard = () => { wait(200); return document.querySelector("[data-said]")?.textContent ?? null; };
const at = () => (document.activeElement as HTMLElement).dataset.testid ?? document.activeElement!.tagName;

function Line({ text, ...o }: { text: string | null; again?: string; after?: number; first?: boolean }) { useSay(text, o); return null; }

it("a line is said when it changes, not as it is first drawn", () => {
  const { rerender } = render(<Line text="One" />);
  expect(heard()).toBeNull();
  rerender(<Line text="Two" />);
  expect(heard()).toBe("Two");
});

it("a count that follows the typing is said once the typing rests, the same count again for other words", () => {
  const { rerender } = render(<Line text={null} again="" after={800} first />);
  rerender(<Line text="9 waters found" again="ved" after={800} first />);
  wait(500);
  rerender(<Line text="3 waters found" again="vedd" after={800} first />);
  expect(heard()).toBeNull();
  wait(700);
  expect(heard()).toBe("3 waters found");
  document.querySelector("[data-said]")!.textContent = "";
  rerender(<Line text="3 waters found" again="vedde" after={800} first />);
  wait(800);
  expect(heard()).toBe("3 waters found");
});

function Page({ name }: { name: string | null }) { return <Text ref={usePageName(name)} testID="name">{name}</Text>; }

it("a page is read from its name once it has one and is shown; a button that holds the keyboard keeps it", () => {
  fireEvent.keyDown(document.body, { key: "Enter" });
  const page = (name: string | null, shown: boolean) => <PageShownContext.Provider value={shown}><Page name={name} /></PageShownContext.Provider>;
  const { rerender } = render(page(null, true));
  wait(100);
  expect(at()).toBe("BODY");
  rerender(page("Vedder River", false));
  wait(100);
  expect(at()).toBe("BODY");
  rerender(page("Vedder River", true));
  wait(100);
  expect(at()).toBe("name");
  cleanup();
  render(<><button data-testid="tab">t</button><Page name="Vedder River" /></>);
  screen.getByTestId("tab").focus();
  wait(100);
  expect(at()).toBe("tab");
});

function Opens({ open, gone, other }: { open: boolean; gone: boolean; other: () => void }) {
  useGiveBack(open, other);
  return gone ? null : <button key={`${open}`} data-testid="row" aria-label="Elk River">r</button>;
}

it("a page closed gives the keyboard back to the button drawn again, or to the place asked for when it is gone", () => {
  const other = vi.fn();
  const { rerender } = render(<Opens open={false} gone={false} other={other} />);
  screen.getByTestId("row").focus();
  rerender(<Opens open gone={false} other={other} />);
  expect(at()).toBe("BODY");
  rerender(<Opens open={false} gone={false} other={other} />);
  wait(100);
  expect([at(), other.mock.calls.length]).toEqual(["row", 0]);
  rerender(<Opens open gone other={other} />);
  rerender(<Opens open={false} gone other={other} />);
  wait(100);
  expect([at(), other.mock.calls.length]).toEqual(["BODY", 1]);
  // nothing held the keyboard when it opened, and something on the page has it by the time it closes: it is left there
  (document.activeElement as HTMLElement).blur();
  rerender(<Opens open gone={false} other={other} />);
  rerender(<Opens open={false} gone={false} other={other} />);
  screen.getByTestId("row").focus();
  wait(100);
  expect([at(), other.mock.calls.length]).toEqual(["row", 1]);
});

it("a line said is gone from the page some seconds later", () => {
  say("Upper part");
  wait(200);
  expect(heard()).toBe("Upper part");
  wait(6000);
  expect(heard()).toBe("");
  // one said on the page and one in a dialog soon after: both go
  say("Upper part");
  wait(200);
  render(<div aria-modal="true" />);
  say("Lower part");
  wait(200);
  const all = () => [...document.querySelectorAll("[data-said]")].map((e) => e.textContent).join();
  expect(all()).toBe("Upper part,Lower part");
  wait(6000);
  expect(all()).toBe(",");
});

const frame = (o: { menu?: boolean; ask?: boolean }, onMore = () => {}) => (
  <PageFrame palette={LIGHT} back={null} editing={false} editLabel="" onCancel={() => {}} onMore={onMore} moreLabel="More" error={null} saveLabel="" bars={[]}
             ask={o.ask && <Confirm palette={LIGHT} kind="visit" onCancel={() => {}} onConfirm={() => {}} />} covered={!!o.menu}
             overlay={o.menu ? <SpotMenu palette={LIGHT} rows={[{ key: "delete", label: "Delete", onPress: () => {} }]} onClose={() => {}} /> : null}>
    <Text testID="under">page</Text>
  </PageFrame>);

it("the ⋯ menu has the keyboard and the page under it is out of reach; closed, the ⋯ button has it; a question is read from its title", () => {
  const { rerender } = render(frame({}));
  screen.getByTestId("page-more").focus();
  rerender(frame({ menu: true }));
  expect([at(), screen.getByTestId("under").closest("[inert]") !== null]).toEqual(["menu-delete", true]);
  rerender(frame({}));
  wait(100);
  expect([at(), screen.getByTestId("under").closest("[inert]")]).toEqual(["page-more", null]);
  rerender(frame({ ask: true }));
  expect(document.activeElement!.textContent).toMatch(/visit/i);
  rerender(frame({}));
  wait(100);
  expect(at()).toBe("page-more");
});

it("the calendar says the day a step brings and the month a month button brings, not a day the arrow keys went to", () => {
  const now = new Date(2026, 11, 10), range = dayRange(now, "2027-03-31");
  const cal = (day: Date | null) => <DayCalendar palette={LIGHT} day={day} onDay={(d) => rerender(cal(d))} range={range} now={now} />;
  const { rerender } = render(cal(null));
  fireEvent.click(screen.getByLabelText(/next month/i));
  expect(heard()).toBe("January 2027");
  fireEvent.click(screen.getByLabelText(/later/i));
  expect(heard()).toMatch(/11/);
  const before = heard();
  fireEvent.keyDown(screen.getByTestId("day-grid"), { key: "ArrowRight" });
  expect(heard()).toBe(before);
});

it("a phone: an iPhone waits for what VoiceOver is saying, Android says it; the focus goes to the view", async () => {
  const native = await import("./speak.native");
  const calls: unknown[] = [];
  const info = RN.AccessibilityInfo as unknown as Record<string, unknown>;
  const os = RN.Platform.OS;
  Object.assign(info, { announceForAccessibility: (t: string) => calls.push(t), announceForAccessibilityWithOptions: (...a: unknown[]) => calls.push(a),
                        sendAccessibilityEvent: (...a: unknown[]) => calls.push(a) });
  (RN.Platform as { OS: string }).OS = "ios"; native.say("a");
  (RN.Platform as { OS: string }).OS = "android"; native.say("b");
  (RN.Platform as { OS: string }).OS = os;
  native.readFrom("view"); native.readFrom(null);
  expect(calls).toEqual([["a", { queue: true }], "b", ["view", "focus"]]);
});

// MUTATION: either `gone()` taken out ("document is not defined" after the last test turned a whole run red though every test passed)
it("a line whose page went before its timer throws nothing, before it is said and before it is cleared; the next page's lines are said", () => {
  const without = (ms: number) => { vi.stubGlobal("document", undefined); try { vi.advanceTimersByTime(ms); } finally { vi.unstubAllGlobals(); } };
  say("One");
  expect(() => without(200)).not.toThrow();
  say("Two");
  expect(heard()).toBe("Two");
  expect(() => without(6000)).not.toThrow();
  say("Three");
  expect(heard()).toBe("Three");
});
