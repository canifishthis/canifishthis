/** (T2122) The ✕ in the search field empties it and the typing goes on: the press does not take the focus out of the field on the web. */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { SEARCH_BAR } from "@app/core";
import { LIGHT } from "./theme";
import { clearKeepsFocus as onPhone } from "./searchFocus.native";

vi.mock("./searchFocus", async () => await import("./searchFocus.web"));
const { TopBar } = await import("./TopBar");
afterEach(cleanup);

it("a press on the ✕ holds back the browser's move of the focus, and empties the field; a phone needs nothing", () => {
  const said: string[] = [];
  render(<TopBar palette={LIGHT} placeholder="Search" sync={null} open query="cultus" onQuery={(q) => said.push(q)} onOpen={() => {}} onClose={() => {}} />);
  const field = screen.getByLabelText(SEARCH_BAR.label), clear = screen.getByLabelText(SEARCH_BAR.clear);
  act(() => { field.focus(); });
  const down = createEvent.mouseDown(clear);
  fireEvent(clear, down);
  fireEvent.click(clear);
  expect([down.defaultPrevented, said, document.activeElement === field, onPhone()]).toEqual([true, [""], true, {}]);
});
