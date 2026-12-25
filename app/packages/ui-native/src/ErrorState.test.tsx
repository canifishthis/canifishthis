/**
 * An error line and its retry: inside a block both sit at the start; on a centred page (the boot screen,
 * align="center") the line AND its button centre — a centred message over a button left at the edge read as a fault
 * (owner 2026-11-09, the "map data could not be loaded" page).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ErrorState } from "./ErrorState";
import { LIGHT } from "./theme";

afterEach(cleanup);

const style = (el: HTMLElement) => getComputedStyle(el);

describe("ErrorState", () => {
  it("align center: the line is centred and so is its retry button", () => {
    render(<ErrorState palette={LIGHT} size="body" align="center" message="The map data could not be loaded."
                       onRetry={() => undefined} retryLabel="Try again" retryTestID="retry" testID="line" />);
    expect(style(screen.getByTestId("line")).textAlign).toBe("center");
    expect(style(screen.getByTestId("retry")).alignSelf).toBe("center");
  });

  it("(T2012) default (start): what can be asked again is one box, in ink and not in the red of Closed, with the small button in it", () => {
    render(<ErrorState palette={LIGHT} message="Could not load." onRetry={() => undefined} retryLabel="Try again"
                       retryTestID="retry" testID="line" />);
    const box = screen.getByTestId("error-box"), ink = document.createElement("i"), red = document.createElement("i");
    ink.style.color = LIGHT.ink; red.style.color = LIGHT.closed;
    expect(box.textContent).toBe("⚠Could not load.Try again");
    expect([screen.getByTestId("line").style.color, screen.getByRole("alert").textContent]).toEqual([ink.style.color, "Could not load."]);
    expect(screen.getByTestId("line").style.color).not.toBe(red.style.color);
    expect([box.contains(screen.getByTestId("retry")), style(screen.getByTestId("retry")).borderTopWidth]).toEqual([true, "1px"]);
  });

  it("(T2012) a line that nothing can be asked for: red words, no box", () => {
    render(<ErrorState palette={LIGHT} message="The photo was not saved." testID="line" />);
    const red = document.createElement("i"); red.style.color = LIGHT.closed;
    expect([screen.queryByTestId("error-box"), screen.getByTestId("line").style.color]).toEqual([null, red.style.color]);
  });
});
