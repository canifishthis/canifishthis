/**
 * An error line and its retry: inside a block both sit at the start; on a centred page (the boot screen,
 * align="center") the line AND its button centre — a centred message over a button left at the edge read as a fault
 * (owner 2026-11-09, the "map data could not be loaded" page).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { announceAppeared } from "./announce";
import { ErrorState } from "./ErrorState";
import { LIGHT } from "./theme";

vi.mock("./announce", () => ({ announce: vi.fn(), announceAppeared: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const style = (el: HTMLElement) => getComputedStyle(el);

describe("ErrorState", () => {
  it("align center: the line is centred and so is its retry button", () => {
    render(<ErrorState palette={LIGHT} size="body" align="center" message="The map data could not be loaded."
                       onRetry={() => undefined} retryLabel="Try again" retryTestID="retry" testID="line" />);
    expect(style(screen.getByTestId("line")).textAlign).toBe("center");
    expect(style(screen.getByTestId("retry")).alignSelf).toBe("center");
  });

  it("default (start): the line and its button sit at the start", () => {
    render(<ErrorState palette={LIGHT} message="Could not load." onRetry={() => undefined} retryLabel="Try again"
                       retryTestID="retry" testID="line" />);
    expect(style(screen.getByTestId("line")).textAlign).not.toBe("center");
    expect(style(screen.getByTestId("retry")).alignSelf).toBe("flex-start");
  });

  it("(T1983) is said aloud: an alert and a live region (Android, a browser), and a call for the iPhone, once per message", () => {
    const line = (m: string) => <ErrorState palette={LIGHT} message={m} testID="line" />;
    const r = render(line("There is already a folder called fall."));
    r.rerender(line("There is already a folder called fall."));
    r.rerender(line("Couldn’t save."));
    expect([screen.getByRole("alert").getAttribute("aria-live"), vi.mocked(announceAppeared).mock.calls])
      .toEqual(["assertive", [["There is already a folder called fall."], ["Couldn’t save."]]]);
  });
});
