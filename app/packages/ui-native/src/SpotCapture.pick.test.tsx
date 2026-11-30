/**
 * (T1317, owner 2026-11-29 on 0.10.0: "it only highlights one section not entire water") THE PICK STEP LIGHTS THE WHOLE WATER.
 * A tap on one section of a stream puts every section of that water on the map's highlight, as the water page does;
 * the Next button and the name still follow the water.
 *
 * MUTATION PIN: `highlight={[water.section]}` (the old line) lights one section and fails the first test.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { makeFixtureSource, FIXTURE_SECTIONS } from "@app/data/fixture";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({
  MapScreen: (p: { highlight?: readonly (string | number)[]; onPressFeature?: (l: string, id: number) => void }) => (
    <View>
      <Text testID="map-lit">{`lit [${(p.highlight ?? []).join(",")}]`}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="tap lower" onPress={() => { void p.onPressFeature?.("stream", FIXTURE_SECTIONS.lowerChilliwack); }}>
        <Text>tap</Text>
      </Pressable>
    </View>),
}));
const { SpotCapture } = await import("./SpotCapture");

afterEach(cleanup);

describe("SpotCapture, the pick step", () => {
  it("lights every section of the water tapped, not the one section", async () => {
    const source = makeFixtureSource();
    const water = await source.water((await source.waterFor(FIXTURE_SECTIONS.lowerChilliwack))!.item);
    expect(water!.sections.length).toBeGreaterThan(1);
    render(<SpotCapture source={source} tiles={{} as never} palette={LIGHT} theme="light" camera={{ lon: -121.9, lat: 49.1, zoom: 10 }}
                        onCancel={() => {}} onSaved={() => {}} />);
    expect(screen.getByTestId("map-lit").textContent).toBe("lit []");
    fireEvent.click(screen.getByLabelText("tap lower"));
    await waitFor(() => expect(screen.getByTestId("map-lit").textContent).toBe(`lit [${water!.sections.join(",")}]`));
  });
});
