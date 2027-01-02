/**
 * (T2171, owner 2027-01-02 "if someone saves a visit ... they could send clarity to us") A SAVED VISIT'S CLARITY, SENT ONLY WHEN ASKED: a link under the visit's
 * drops, for a visit of the last days on a river. It opens the same menu with the visit's day and the spot's place in it (drawn, so the reader sees what
 * goes); the place can be taken off, and its notes, stars and photos never go. Nothing leaves before Send.
 */
import { useContext, useEffect, useMemo, useState, type ContextType } from "react";
import { clarityBack, CLARITY_ASK_WORDS as W, localDate, now, type SectionKey } from "@app/core";
import type { ItemId, WaterSource } from "@app/data";
import type { TileEndpoints } from "@app/map";
import { clarityTold, useClaritySend, useWater, type ClaritySender } from "@app/ui";
import { Button } from "../Button";
import { Text } from "../Text";
import type { Palette } from "../theme";
import { TYPE } from "../type";
import { ClaritySendContext } from "./ClarityAsk";
import { ClarityMenu, type ClarityMap } from "./ClarityMenu";

/** the last answer sent of each visit in this run of the app: a visit opened again is not offered a second time, unless its clarity or its day is another by now (T2210) */
const told = new Map<string, { readonly said: string; readonly id: string }>();

export function ClarityTell({ palette, visit, source, clarity, visitedAt, spot, tiles, theme }: {
  palette: Palette; visit: string; source: Pick<WaterSource, "water">; clarity: number | null; visitedAt: number; spot: { readonly item: ItemId | null; readonly lat: number; readonly lon: number }; tiles?: TileEndpoints; theme: string;
}) {
  const to = useContext(ClaritySendContext);
  const water = useWater(source as WaterSource, spot.item);   // a lake is not asked about, as its page does not ask
  const day = localDate(visitedAt), back = clarityBack(day, now());
  if (!to || clarity === null || back === null || spot.item === null || water.state !== "ready" || water.value?.kind !== "stream") return null;
  const said = `${clarity} ${day}`, here = { lat: spot.lat, lon: spot.lon };
  return <Tell key={`${visit} ${said}`} palette={palette} visit={visit} said={said} clarity={clarity} day={day} item={spot.item} to={to} here={here}
               map={tiles ? { tiles, theme, sections: water.value.sections as readonly SectionKey[], box: null, here } : null} />;
}

/** one answer of one visit */
function Tell({ palette, visit, said, clarity, day, item, to, here, map }: {
  palette: Palette; visit: string; said: string; clarity: number; day: string; item: ItemId; to: NonNullable<ContextType<typeof ClaritySendContext>>; here: { readonly lat: number; readonly lon: number }; map: ClarityMap | null;
}) {
  const [open, setOpen] = useState(false), [started, setStarted] = useState(false);
  const box = to.sender, last = told.get(visit);
  // noted from the press, also when the page is left before it is answered
  const sender = useMemo((): ClaritySender => ({ held: box.held, refused: box.refused, subscribe: box.subscribe, send: async (p) => {
    told.set(visit, { said, id: p.id });
    const r = await box.send(p);
    if (r.kind === "refused" && told.get(visit)?.id === p.id) told.delete(visit);
    return r;
  } }), [box, visit, said]);
  const sending = useClaritySend(sender, { water: item, section: null, release: to.release, app: to.app }, last?.said === said ? last.id : null);
  const { kind } = sending.state;
  const taken = kind === "sent" || kind === "queued", words = clarityTold(sending.state);
  useEffect(() => { if (taken) { setOpen(false); setStarted(false); } }, [taken]);
  if (taken) return <Text testID="clarity-thanks" accessibilityLiveRegion="polite" style={{ ...TYPE.metaBold, color: palette.ink }}>{words}</Text>;
  return (
    <>
      {/* refused after the thanks: said here, as the menu is closed by then */}
      {words !== null && !open && <Text testID="clarity-thanks" accessibilityRole="alert" style={{ ...TYPE.metaBold, color: palette.ink }}>{words}</Text>}
      <Button palette={palette} kind="link" label={W.tell} a11yLabel={`${W.ask} ${W.tell}`} testID="clarity-tell" onPress={() => { setStarted(true); setOpen(true); }} />
      {/* made at the first press, so it starts from the visit as it is then */}
      {started && <ClarityMenu palette={palette} open={open} picked={clarity} sending={sending} takePhoto={to.photo ?? null} map={map} start={{ day, mark: { ...here, section: null } }} onClose={() => setOpen(false)} />}
    </>
  );
}
