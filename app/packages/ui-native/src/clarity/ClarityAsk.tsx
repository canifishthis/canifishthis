/**
 * (T2171, owner 2027-01-01) HOW CLEAR THE WATER IS, ASKED OF A READER WHO SAW IT: the five answers of a visit as drops on a river's Conditions page, in a build
 * that has somewhere to send one (`ClaritySendContext`, set by the Shell). A press opens the menu (`ClarityMenu`) that asks the rest and sends it.
 */
import { createContext, useContext, useRef, useState } from "react";
import { View } from "react-native";
import { CLARITY_ASK_WORDS as W } from "@app/core";
import type { ClaritySender } from "@app/ui";
import { SoftCard } from "../Soft";
import { Text } from "../Text";
import { useStackedRows } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { ClarityMenu, Drops, type ClarityMap, type ClarityPhotoPort } from "./ClarityMenu";

export type { ClarityPhotoPort } from "./ClarityMenu";
/** who takes an answer, and what this build and its data are called; null: nowhere to send one, the question is not asked. `photo` null: none is offered */
export const ClaritySendContext = createContext<{ readonly sender: ClaritySender; readonly release: string; readonly app: string | null; readonly photo?: ClarityPhotoPort | null } | null>(null);

export function ClarityAsk({ palette, water, section, map }: {
  palette: Palette; water: string | null; /** the stretch tapped; null: the water was opened by its name, so which stretch is not known */ section: number | null;
  /** the river's map, to mark the place on; null: none can be drawn here */ map: ClarityMap | null;
}) {
  const to = useContext(ClaritySendContext), under = useStackedRows();
  // `n`: one menu an answer. Closed without sending it keeps what was filled in, for the next drop pressed
  const [picked, setPicked] = useState<number | null>(null), [open, setOpen] = useState(false), [n, setN] = useState(0), [thanks, setThanks] = useState<string | null>(null);
  const busy = useRef(false);   // an answer is on its way: a drop pressed now would stand over the thanks for another one
  if (!to) return null;
  return (
    <SoftCard palette={palette} testID="clarity-ask">
      <View style={{ gap: SPACE.s2 }}>
        {/* the thanks stands where the question stood, so the card keeps its size */}
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" testID="clarity-title" style={{ ...TYPE.name, color: palette.ink }}>{thanks ?? W.title}</Text>
        <Drops palette={palette} picked={open || thanks !== null ? picked : null} under={under} onPick={(c) => { if (busy.current) { setOpen(true); return; } setThanks(null); setPicked(c); setOpen(true); }} />
      </View>
      {picked !== null && <ClarityMenu key={n} palette={palette} open={open} picked={picked} sender={to.sender} place={{ water, section, release: to.release, app: to.app }} takePhoto={to.photo ?? null} map={map}
                                       onClose={() => setOpen(false)} onBusy={(b) => { busy.current = b; }} onSent={(words) => { setThanks(words); setOpen(false); setN((k) => k + 1); }} />}
    </SoftCard>
  );
}
