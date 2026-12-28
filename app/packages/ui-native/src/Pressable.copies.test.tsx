/** (T2081, isbug-r118-out-1) A COPIED PAGE KEEPS ITS FACTS: the words of a press that says `copies` can be selected in a browser; every other press keeps its words out. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text } from "./Text";
import { Pressable } from "./Pressable";

afterEach(cleanup);

const selectOf = (words: string) => getComputedStyle(screen.getByText(words)).userSelect;

describe("words inside a press", () => {
  // MUTATION: `copies` not read -> "none" for both, and "No public access" is lost from a copied page
  it("can be selected where the press says so, with children or a function of the press state", () => {
    render(<><Pressable copies accessibilityRole="button"><Text>No public access</Text></Pressable>
      <Pressable copies accessibilityRole="button">{() => <Text>1 a day</Text>}</Pressable>
      <Pressable accessibilityRole="button"><Text>Try again</Text></Pressable></>);
    expect([selectOf("No public access"), selectOf("1 a day"), selectOf("Try again")]).toEqual(["text", "text", "none"]);
  });

  it("a press on them is still the press, and `copies` never reaches the page's markup", () => {
    const onPress = vi.fn();
    render(<Pressable copies testID="row" accessibilityRole="button" onPress={onPress}><Text>1 a day</Text></Pressable>);
    fireEvent.click(screen.getByText("1 a day"));
    expect([onPress.mock.calls.length, screen.getByTestId("row").hasAttribute("copies")]).toEqual([1, false]);
  });
});
