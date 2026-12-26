/** T2026 — a page that goes from one column to two (a turned phone or tablet) is scrolled to where the reader was, though its scroller is another one. */
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { View } from "react-native";
import { useKeptPlace } from "./keptPlace";
import { PageScroll } from "./PageScroll";

afterEach(cleanup);
function Page({ two }: { two: boolean }) {
  const pane = <PageScroll {...useKeptPlace()} testID="page"><View /></PageScroll>;
  return two ? <View testID="two"><View>{pane}</View></View> : <>{pane}</>;
}
const page = () => screen.getByTestId("page");

it("keeps the reader's place both ways, and a page never scrolled stays at its start", () => {
  const went: number[] = [];
  Element.prototype.scroll = Element.prototype.scrollTo = function (this: Element, o?: number | ScrollToOptions) { const y = (o as ScrollToOptions).top ?? 0; went.push(y); this.scrollTop = y; } as never;
  const r = render(<Page two={false} />), first = page();
  r.rerender(<Page two />);
  expect([page() === first, page().scrollTop, went]).toEqual([false, 0, []]);
  page().scrollTop = 500;
  fireEvent.scroll(page());
  r.rerender(<Page two={false} />);
  expect(page().scrollTop).toBe(500);
  r.rerender(<Page two />);
  expect(page().scrollTop).toBe(500);
});

it("a turned browser moves the old scroller first, to follow its text in the new width: the reader's place is the one before that", () => {
  const r = render(<Page two />);
  const told = (y: number, w: number) => {
    Object.defineProperty(page(), "offsetWidth", { configurable: true, value: w });
    page().scrollTop = y;
    fireEvent.scroll(page());
  };
  told(300, 422);
  told(498, 195);
  r.rerender(<Page two={false} />);
  expect(page().scrollTop).toBe(300);
});
