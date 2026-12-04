/**
 * (T1401 review, rule 34) A chip that is a checkbox always says whether it is checked, whatever its look: before, only the
 * "choice" and "toggle" looks set `aria-checked`, so a "day" chip with role checkbox told a screen reader nothing.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Chip, type ChipLook } from "./Chip";
import { LIGHT } from "./theme";

afterEach(cleanup);

describe("Chip: a checkbox says its state in every look", () => {
  it.each<ChipLook>(["day", "choice", "toggle"])("look %s: checked and not checked", (look) => {
    render(<>
      <Chip palette={LIGHT} look={look} role="checkbox" label="On" on onPress={() => {}} testID="on" />
      <Chip palette={LIGHT} look={look} role="checkbox" label="Off" on={false} onPress={() => {}} testID="off" />
    </>);
    expect([screen.getByTestId("on").getAttribute("aria-checked"), screen.getByTestId("off").getAttribute("aria-checked")])
      .toEqual(["true", "false"]);
  });
});
