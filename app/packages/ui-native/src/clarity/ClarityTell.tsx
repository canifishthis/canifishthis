/**
 * (T2171, owner 2027-01-02 "if someone saves a visit ... they could send clarity to us") A SAVED VISIT'S CLARITY, SENT ONLY WHEN ASKED: a link under the visit's
 * drops, for a visit of the last days on a river. It opens the same menu with the visit's day and the spot's place in it (drawn, so the reader sees what
 * goes); its notes, stars and photos never go. Nothing leaves before Send.
 */
import { useContext, useState } from "react";
import { clarityBack, CLARITY_ASK_WORDS as W, now } from "@app/core";
import type { ItemId, WaterSource } from "@app/data";
import type { TileEndpoints } from "@app/map";
import { useWater } from "@app/ui";
import { Button } from "../Button";
import { Text } from "../Text";
import type { Palette } from "../theme";
import { TYPE } from "../type";
import { ClaritySendContext } from "./ClarityAsk";
import { ClarityMenu } from "./ClarityMenu";

export function ClarityTell({ palette, source, clarity, visitedAt, spot, tiles, theme }: {
  palette: Palette; source: Pick<WaterSource, "water">; clarity: number | null; visitedAt: number; spot: { readonly item: ItemId | null; readonly lat: number; readonly lon: number }; tiles?: TileEndpoints; theme: string;
}) {
  const to = useContext(ClaritySendContext), [open, setOpen] = useState(false), [thanks, setThanks] = useState<string | null>(null);
  const water = useWater(source as WaterSource, spot.item);   // a lake is not asked about, as its page does not ask
  const back = clarityBack(visitedAt, now());
  if (!to || clarity === null || back === null || spot.item === null || water.state !== "ready" || water.value?.kind !== "stream") return null;
  if (thanks !== null) return <Text testID="clarity-thanks" accessibilityLiveRegion="polite" style={{ ...TYPE.metaBold, color: palette.ink }}>{thanks}</Text>;
  const here = { lat: spot.lat, lon: spot.lon };
  return (
    <>
      <Button palette={palette} kind="link" label={W.tell} a11yLabel={`${W.title} ${W.tell}`} testID="clarity-tell" onPress={() => setOpen(true)} />
      <ClarityMenu palette={palette} open={open} picked={clarity} sender={to.sender} place={{ water: spot.item, section: null, release: to.release, app: to.app }} takePhoto={to.photo ?? null}
                   map={tiles ? { tiles, theme, sections: [], box: null, here } : null} start={{ back, mark: { ...here, section: null } }} onClose={() => setOpen(false)} onSent={setThanks} />
    </>
  );
}
