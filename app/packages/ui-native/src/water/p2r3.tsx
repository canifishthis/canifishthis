/**
 * (0.12.1 proposal lane P2, round 3, DEV ONLY, goes with `@app/core` p2-proposal.ts) THE OWNER'S MAP TAB DESIGN, as parts the
 * proposals share: the "Go to X?" ask (a small sheet over the screen, or in place of the controls) and the place the top name
 * bar shows. Never ships.
 */
import { useEffect, useSyncExternalStore } from "react";
import { Modal, Pressable, View } from "react-native";
import { P2_WORDS } from "@app/core";
import { Text } from "../Text";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";

/** the part's place for the top bar (dev store: the build chat passes it through the frame) */
let place: string | null = null;
const subs = new Set<() => void>();
export function setP2Place(v: string | null): void { if (place !== v) { place = v; subs.forEach((f) => f()); } }
export function useP2Place(): string | null {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => place, () => null);
}
/** publish a place while mounted */
export function useP2PlaceSet(v: string | null): void {
  useEffect(() => { setP2Place(v); return () => setP2Place(null); }, [v]);
}

/** "A → B" read as "From A to B"; anything else as it is */
export const placeOf = (shown: string): string => (shown.includes(" → ") ? P2_WORDS.placeFrom(...(shown.split(" → ") as [string, string])) : shown);

function Buttons({ palette, name, onGo, onStay }: { palette: Palette; name: string; onGo: () => void; onStay: () => void }) {
  return (
    <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
      <Pressable testID="p2-confirm-stay" onPress={onStay} accessibilityRole="button" accessibilityLabel={P2_WORDS.stay}
                 style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: palette.ink }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{P2_WORDS.stay}</Text>
      </Pressable>
      <Pressable testID="p2-confirm-go" onPress={onGo} accessibilityRole="button" accessibilityLabel={`${P2_WORDS.go}: ${name}`}
                 style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", backgroundColor: palette.accent }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.onAccent }}>{P2_WORDS.go}</Text>
      </Pressable>
    </View>
  );
}

/** a small sheet at the foot of the screen, over a dim */
export function P2Sheet({ palette, onClose, children }: { palette: Palette; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Pressable testID="p2-sheet-scrim" onPress={onClose} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: palette.card, borderTopWidth: 1.5, borderTopColor: palette.ink, padding: SPACE.s4, gap: SPACE.s3 }}>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** the ask as a small sheet */
export function ConfirmSheet({ palette, name, onGo, onStay }: { palette: Palette; name: string; onGo: () => void; onStay: () => void }) {
  return (
    <P2Sheet palette={palette} onClose={onStay}>
      <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink }}>{P2_WORDS.confirmTitle(name)}</Text>
      <Text style={{ ...TYPE.body, color: palette.sub }}>{P2_WORDS.confirmBody}</Text>
      <Buttons palette={palette} name={name} onGo={onGo} onStay={onStay} />
    </P2Sheet>
  );
}

/** the ask in the bar's own place, as tall as the controls it covers (`height`) */
export function ConfirmInPlace({ palette, name, height, onGo, onStay }: { palette: Palette; name: string; height: number; onGo: () => void; onStay: () => void }) {
  return (
    <View testID="p2-confirm-bar" style={{ minHeight: height, marginTop: 6, borderWidth: 1.5, borderColor: palette.ink, padding: SPACE.s3, gap: SPACE.s2, justifyContent: "center" }}>
      <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{P2_WORDS.confirmTitle(name)}</Text>
      <Buttons palette={palette} name={name} onGo={onGo} onStay={onStay} />
    </View>
  );
}
