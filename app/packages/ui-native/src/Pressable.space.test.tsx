/** (T1736) SPACE PRESSES EVERY CONTROL on the web, once per press, and the page stays where it is; a link and a control inside another keep their own. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { Pressable } from "./Pressable";

afterEach(cleanup);

const press = (role: string, over: object = {}, init: object = {}) => {
  const onPress = vi.fn();
  render(<Pressable testID="c" accessibilityRole={role as never} onPress={onPress} {...over}><Text>x</Text></Pressable>);
  const e = createEvent.keyDown(screen.getByTestId("c"), { key: " ", code: "Space", ...init });
  fireEvent(screen.getByTestId("c"), e);
  cleanup();
  return [onPress.mock.calls.length, e.defaultPrevented];
};

describe("the Space key", () => {
  // MUTATION: leave a role out of `TAKES_SPACE` -> Space does nothing on it (and scrolls the page)
  it.each(["radio", "checkbox", "switch", "tab", "menuitem"])("%s: pressed once, nothing scrolls", (role) => {
    expect(press(role)).toEqual([1, true]);
  });

  it("held down it presses once; a disabled control and a link are not pressed", () => {
    expect([press("radio", {}, { repeat: true }), press("radio", { disabled: true }), press("link")]).toEqual([[0, true], [0, false], [0, false]]);
  });

  it("a control inside a row answers its own Space, not the row's", () => {
    const row = vi.fn(), inner = vi.fn();
    render(<Pressable accessibilityRole="radio" onPress={row}><Pressable testID="in" accessibilityRole="checkbox" onPress={inner}><Text>x</Text></Pressable></Pressable>);
    fireEvent.keyDown(screen.getByTestId("in"), { key: " ", code: "Space" });
    expect([row.mock.calls.length, inner.mock.calls.length]).toEqual([0, 1]);
  });
});
