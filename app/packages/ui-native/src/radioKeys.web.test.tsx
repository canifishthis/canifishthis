/** (T1707) The arrow keys of a radio group, on bare controls and on the shared groups that carry them. */
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { View } from "react-native";
import { Pressable } from "./Pressable";
import { CornerStrip } from "./CornerStrip";
import { OptionRow } from "./OptionRow";
import { Choice } from "./Sheet";
import { UnitsChoice } from "./UnitsChoice";
import { LIGHT } from "./theme";
import { arrowFocusProps } from "./arrowFocus.web";
import { radioKeyProps } from "./radioKeys.web";

afterEach(cleanup);

const OPTIONS = [{ k: "a", t: "A" }, { k: "b", t: "B" }, { k: "c", t: "C" }] as const;
const checked = () => screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true").map((r) => r.getAttribute("aria-label"));
const focused = () => document.activeElement?.getAttribute("aria-label") ?? null;
const press = (key: string, mods: object = {}) => act(() => { fireEvent.keyDown(document.activeElement!, { key, ...mods }); });
const start = (name: string) => act(() => { screen.getByRole("radio", { name }).focus(); });

function Group({ off }: { off?: string }) {
  const [v, setV] = useState("a");
  return (
    <View {...arrowFocusProps()}>
      <View accessibilityRole="radiogroup" {...radioKeyProps()}>
        {OPTIONS.map((o) => (
          <Pressable key={o.k} accessibilityRole="radio" aria-checked={o.k === v} accessibilityLabel={o.t} disabled={off === o.k}
                     aria-disabled={off === o.k} onPress={() => setV(o.k)}>{null}</Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="After" onPress={() => {}}>{null}</Pressable>
    </View>
  );
}

describe("the arrow keys of a radio group", () => {
  it("all four move one choice and take it, round the ends; the list round the group does not move the focus again", () => {
    render(<Group />);
    start("A");
    const seen = ["ArrowRight", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowUp"].map((k) => { press(k); return [focused(), ...checked()]; });
    expect(seen).toEqual([["B", "B"], ["C", "C"], ["A", "A"], ["C", "C"], ["B", "B"]]);
  });

  it("passes a greyed choice, and leaves other keys and held modifiers alone", () => {
    render(<Group off="b" />);
    start("A");
    press("ArrowRight", { ctrlKey: true }); press("Tab"); press("x");
    expect([focused(), checked()]).toEqual(["A", ["A"]]);
    press("ArrowRight");
    expect([focused(), checked()]).toEqual(["C", ["C"]]);
  });
});

function Shared({ which }: { which: "pills" | "segmented" | "options" | "units" | "strip" }) {
  const [v, setV] = useState<string>("a");
  const [u, setU] = useState<"metric" | "imperial">("metric");
  if (which === "units") return <UnitsChoice palette={LIGHT} units={{ units: u, set: setU }} idPrefix="u" />;
  if (which === "options") return <OptionRow palette={LIGHT} options={OPTIONS} value={v} onChange={setV} shape="square" label="L" />;
  if (which === "strip") return (
    <CornerStrip palette={LIGHT} testID="s" radio segments={OPTIONS.map((o) => ({ key: o.k, label: o.t, chip: o.t, on: o.k === v, onPress: () => setV(o.k) }))} />
  );
  return <Choice palette={LIGHT} options={OPTIONS} value={v} onChange={setV} label="L" variant={which} />;
}

describe("the app's shared radio groups answer them", () => {
  it.each(["pills", "segmented", "options", "units", "strip"] as const)("%s", (which) => {
    render(<Shared which={which} />);
    const names = screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label")!);
    start(names[0]!);
    press("ArrowRight");
    expect([focused(), checked()]).toEqual([names[1], [names[1]]]);
  });
});
