// @vitest-environment jsdom
/** (T1572 review) the share question: "Include my visits (N)" starts off at every opening, and Send says what was asked. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SPOT_LINK_WORDS as W } from "@app/core";
import { LIGHT } from "../theme";
import { SpotShareSheet } from "./SpotShareSheet";

afterEach(cleanup);

const sheet = (open: boolean, onSend = vi.fn()) => (
  <SpotShareSheet open={open} visits={3} tooLong={false} palette={LIGHT} onSend={onSend} onClose={() => {}} />
);

describe("<SpotShareSheet>", () => {
  it("sends without visits until the sharer turns them on", () => {
    const onSend = vi.fn();
    render(sheet(true, onSend));
    fireEvent.click(screen.getByText(W.shareSend));
    expect(onSend).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByText(W.includeVisits(3)));
    fireEvent.click(screen.getByText(W.shareSend));
    expect(onSend).toHaveBeenLastCalledWith(true);
  });
  it("reopens off: the last answer is not kept (the sheet stays mounted)", () => {
    const onSend = vi.fn();
    const { rerender } = render(sheet(true, onSend));
    fireEvent.click(screen.getByText(W.includeVisits(3)));
    rerender(sheet(false, onSend));
    rerender(sheet(true, onSend));
    fireEvent.click(screen.getByText(W.shareSend));
    expect(onSend).toHaveBeenLastCalledWith(false);
  });
});
