/**
 * (T1164, the independent review's finds) A SCREEN'S FAULT, WHERE THE READER IS:
 *   - on the web, a focus the fault took away (the focused control was in the screen that faulted) goes to Try again;
 *     a focus held outside it (a field of the shell) stays where it is (`faultFocus.web.ts`);
 *   - a water that faults while its pane is held over the map (`paneReveal` PANE_HOLD_MS) is shown at once, never after
 *     the hold: the faulted view's waits go with it, so the hold ends in the same commit.
 * MUTATION PIN: `focusFault` a no-op fails the first test; it focusing whatever the focus is fails the second.
 */
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text, TextInput, View } from "react-native";
import { setFailureSink } from "@app/core";
import { ScreenBoundary } from "./ScreenBoundary";
import { LIGHT } from "./theme";
import { PANE_HOLD_MS, PaneReadyContext, usePaneHold, usePaneReady } from "./shell/paneReveal";

let restore: () => void;
beforeEach(() => {
  restore = setFailureSink(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => { cleanup(); restore(); vi.restoreAllMocks(); vi.useRealTimers(); });

/** a screen with a field of its own; `broken` makes its next draw throw */
function Page({ broken }: { broken: boolean }) {
  if (broken) throw new Error("the page fell over");
  return <TextInput testID="inside" />;
}
function Shell() {
  const [broken, setBroken] = useState(false);
  return (
    <View>
      <TextInput testID="outside" />
      <Text testID="break" onPress={() => setBroken(true)}>break</Text>
      <ScreenBoundary screen="spots" resetKey="spots" palette={LIGHT}><Page broken={broken} /></ScreenBoundary>
    </View>
  );
}

describe("(T1164) a screen's fault on the web: where the keyboard's focus goes", () => {
  it("a focus lost with the faulted screen goes to its Try again", () => {
    render(<Shell />);
    screen.getByTestId("inside").focus();
    expect(document.activeElement).toBe(screen.getByTestId("inside"));
    fireEvent.click(screen.getByTestId("break"));
    expect(document.activeElement).toBe(screen.getByTestId("screen-fault-retry"));
  });

  it("a focus held outside the faulted screen stays there", () => {
    render(<Shell />);
    screen.getByTestId("outside").focus();
    fireEvent.click(screen.getByTestId("break"));
    expect(screen.getByTestId("screen-fault-retry")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByTestId("outside"));
  });
});

/** the Shell's held water pane in miniature: the hold, and the water's screen inside its boundary under the hold's context */
function Water({ broken }: { broken: boolean }) {
  usePaneReady(false);                         // still loading: the pane waits for it
  if (broken) throw new Error("the water fell over");
  return null;
}
function Held({ open, broken }: { open: boolean; broken: boolean }) {
  const pane = usePaneHold(open, true);
  return (
    <>
      <Text testID="state">{pane.holding ? "held" : "shown"}</Text>
      {open && <PaneReadyContext.Provider value={pane.hold}>
        <ScreenBoundary screen="water" resetKey="w" palette={LIGHT}><Water broken={broken} /></ScreenBoundary>
      </PaneReadyContext.Provider>}
    </>
  );
}

describe("(T1164) a water that faults while its pane is held", () => {
  it("is shown at once with its fault line, never after PANE_HOLD_MS", async () => {
    vi.useFakeTimers();
    const r = render(<Held open={false} broken={false} />);
    r.rerender(<Held open broken={false} />);
    await act(async () => {});
    expect(screen.getByTestId("state").textContent).toBe("held");
    r.rerender(<Held open broken />);
    await act(async () => {});
    expect(screen.getByTestId("state").textContent).toBe("shown");
    expect(screen.getByRole("alert").textContent).toBe("This water hit a problem and could not be drawn.");
    act(() => { vi.advanceTimersByTime(PANE_HOLD_MS); });
    expect(screen.getByTestId("state").textContent).toBe("shown");
  });

  it("a water that faults on its first draw in a held pane is shown at once too", async () => {
    vi.useFakeTimers();
    const r = render(<Held open={false} broken />);
    r.rerender(<Held open broken />);
    await act(async () => {});
    expect(screen.getByTestId("state").textContent).toBe("shown");
  });
});
