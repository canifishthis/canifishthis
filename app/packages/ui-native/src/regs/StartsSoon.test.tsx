/**
 * (T2148) The rules that start soon: one titled list, a line a rule that opens the rule, its book link beside it.
 */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { CaveatVM } from "@app/core";
import { LIGHT } from "../theme";
import { CaveatBlock } from "./KeepBlocks";

afterEach(cleanup);

it("the title is a header; a line's words open its rule, and its book page is a link", () => {
  const soon: CaveatVM = { kind: "soon", hot: false, title: "Starts soon", calm: null, later: null, items: [
    { what: [{ t: "text", s: "Aug 15–Dec 31: No angling from a boat" }], where: null, rule: "r6:morice::r7", fish: null, book: [{ t: "book", printed: 52, pdf: 58 }] },
    { what: [{ t: "text", s: "Jul 1–Dec 31: Bait ban" }], where: "Where: Within the signs", rule: "r3:mahood::r3", fish: null, book: [] }] };
  const onSheet = vi.fn(), onBook = vi.fn();
  render(<CaveatBlock caveat={soon} palette={LIGHT} actions={{ onSheet, onBook, onTab() {} }} />);
  expect(screen.getByRole("heading").textContent).toBe("Starts soon");
  const [boat, bait] = screen.getAllByTestId("keep-soon-item");
  fireEvent.click(within(boat!).getByRole("button"));
  expect(onSheet).toHaveBeenCalledWith("rule:r6:morice::r7");
  fireEvent.click(within(boat!).getByRole("link"));
  expect(onBook).toHaveBeenCalled();
  expect(bait!.textContent).toBe("Jul 1–Dec 31: Bait banWhere: Within the signs");
});
