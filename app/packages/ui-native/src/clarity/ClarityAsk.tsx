/**
 * (T2171, owner 2027-01-01) HOW CLEAR THE WATER IS, ASKED OF A READER WHO SAW IT: the five answers of a visit as drops on a river's Conditions page, in a build
 * that has somewhere to send one (`ClaritySendContext`, set by the Shell). A press opens the menu (`ClarityMenu`) that asks the rest and sends it.
 */
import { createContext, useContext, useEffect, useState } from "react";
import { View } from "react-native";
import { CLARITY_ASK_WORDS as W } from "@app/core";
import { clarityTold, useClaritySend, type ClaritySender } from "@app/ui";
import { SoftCard } from "../Soft";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { ClarityDrops } from "./ClarityDrops";
import { ClarityMenu, type ClarityMap, type ClarityPhotoPort } from "./ClarityMenu";

export type { ClarityPhotoPort } from "./ClarityMenu";
interface ClarityTo { readonly sender: ClaritySender; readonly release: string; readonly app: string | null; readonly photo?: ClarityPhotoPort | null }
/** who takes an answer, and what this build and its data are called; null: nowhere to send one, the question is not asked. `photo` null: none is offered */
export const ClaritySendContext = createContext<ClarityTo | null>(null);

export function ClarityAsk({ palette, water, section, map }: {
  palette: Palette; water: string | null; /** the stretch tapped; null: the water was opened by its name, so which stretch is not known */ section: number | null;
  /** the river's map, to mark the place on; null: none can be drawn here */ map: ClarityMap | null;
}) {
  const to = useContext(ClaritySendContext);
  return to && <Asked palette={palette} water={water} section={section} map={map} to={to} />;
}

function Asked({ palette, water, section, map, to }: Parameters<typeof ClarityAsk>[0] & { to: ClarityTo }) {
  // `n`: one menu an answer. Closed without sending it keeps what was filled in, for the next drop pressed
  const [picked, setPicked] = useState<number | null>(null), [open, setOpen] = useState(false), [n, setN] = useState(0), [room, setRoom] = useState(0);
  const sending = useClaritySend(to.sender, { water, section, release: to.release, app: to.app }), { state, reset } = sending;
  const thanks = clarityTold(state), taken = state.kind === "sent" || state.kind === "queued";
  useEffect(() => { if (taken) { setOpen(false); setN((k) => k + 1); } }, [taken]);
  // an answer on its way: a drop pressed now would stand over the thanks for another one
  const pick = (c: number) => { if (state.kind !== "sending") { reset(); setPicked(c); } setOpen(true); };
  return (
    <SoftCard palette={palette} testID="clarity-ask">
      <View style={{ gap: SPACE.s2 }}>
        {/* the thanks stands where the question stood, and takes its height, so the card keeps its size */}
        <View style={{ minHeight: room }} onLayout={thanks === null ? (e) => setRoom(e.nativeEvent.layout.height) : undefined}>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" testID="clarity-title" style={{ ...TYPE.name, color: palette.ink }}>{thanks ?? W.title}</Text>
        </View>
        <ClarityDrops palette={palette} picked={open || thanks !== null ? picked : null} onPick={pick} label={W.title} id="clarity-pick" />
      </View>
      {picked !== null && <ClarityMenu key={n} palette={palette} open={open} picked={picked} sending={sending} takePhoto={to.photo ?? null} map={map} onClose={() => setOpen(false)} />}
    </SoftCard>
  );
}
