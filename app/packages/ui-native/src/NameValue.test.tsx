/** (T1946) a list row's name and value: side by side where there is room, the value under the name where there is not. */
import { cleanup, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { NameValue, longestWordWidth } from "./NameValue";

afterEach(cleanup);

describe("NameValue (T1946)", () => {
  it("asks for the room of the name's longest word, grown with the text size", () => {
    expect(longestWordWidth("Whitefish", 15, 1)).toBe(75);
    expect(longestWordWidth("Protected species", 15, 1)).toBe(75);
    expect(longestWordWidth("Whitefish", 15, 2)).toBe(149);
  });

  it("wraps the value under the name, and the name keeps the room of its longest word", () => {
    render(<NameValue name="Whitefish" fontSize={15} gap={10} value={<Text>15 a day</Text>}><Text>Whitefish</Text></NameValue>);
    const box = screen.getByTestId("name-value");
    expect(getComputedStyle(box).flexWrap).toBe("wrap");
    expect([...box.children].map((c) => c.textContent)).toEqual(["Whitefish", "15 a day"]);
    expect(getComputedStyle(box.firstElementChild!).flexBasis).toBe("75px");
  });

  it("no value: the name alone", () => {
    render(<NameValue name="Whitefish" fontSize={15} gap={10} value={null}><Text>Whitefish</Text></NameValue>);
    expect(screen.getByTestId("name-value").children).toHaveLength(1);
  });
});
