/**
 * (T1386) THE SEAM: what a phone map is replaced by while the owner's switch holds it (`@app/core` `mapGuardView`: step 3
 * "paused", or step 2 for an install the worker had not seen: "closed"). `Map.native.tsx` mounts it INSTEAD of `PhoneMap`,
 * so no Mapbox view is created and nothing is counted. PLAIN ON PURPOSE: the picked "Map is paused" look is another
 * chat's (proposal/0121-rest, AGENTS 34d) and replaces this body; keep the props. Words are `@app/core` MAP_GUARD_WORDS.
 */
import { View, Text } from "react-native";
import { heldWords, type MapHeld } from "@app/core";

export function MapHeldNotice({ held }: { held: MapHeld }) {
  const w = heldWords(held);
  return (
    <View testID={`map-held-${held}`} accessibilityRole="summary" style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>
      <Text style={{ fontSize: 18, fontWeight: "600", textAlign: "center" }}>{w.title}</Text>
      <Text style={{ fontSize: 16, textAlign: "center", marginTop: 8 }}>{w.body}</Text>
    </View>
  );
}
