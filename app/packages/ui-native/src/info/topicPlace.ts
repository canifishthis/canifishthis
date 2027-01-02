/**
 * (T2211) THE FACTS PAGE THAT IS OPEN (Salmon, Insect hatches) AS THE ADDRESS KEEPS IT: the Shell hands the one the link named and is
 * told of each that opens or closes. With no Shell round it (a test, a page drawn ahead) it is the page's own state alone.
 */
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ItemId } from "@app/data";
import type { FactsTopicAt } from "@app/ui";

export interface TopicPlace { start(): FactsTopicAt | null; tell(t: FactsTopicAt | null): void }
export const TopicPlaceContext = createContext<TopicPlace | null>(null);

export function useTopicPlace(item: ItemId | null): readonly [string | null, (key: string | null) => void] {
  const place = useContext(TopicPlaceContext);
  const [at, setAt] = useState<FactsTopicAt | null>(() => { const s = place?.start() ?? null; return s && s.item === item ? s : null; });
  const open = useRef(at);
  const choose = (key: string | null) => { const t = key === null ? null : { item, key }; open.current = t; setAt(t); place?.tell(t); };
  // another water shows its facts first
  useEffect(() => { if (open.current && open.current.item !== item) choose(null); }, [item]);   // eslint-disable-line react-hooks/exhaustive-deps
  // leaving the water leaves its page
  useEffect(() => () => { if (open.current) place?.tell(null); }, [place]);
  return [at && at.item === item ? at.key : null, choose];
}
