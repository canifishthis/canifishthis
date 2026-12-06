/** (T1411 step 2, PR 2) Saving a satellite corridor on a phone. See `./useCorridorSave.d.ts`. */
import { now, reportFailure } from "@app/core";
import { CORRIDOR_SAVE_WORDS, corridorEstimate, corridorNoun, corridorOf, corridorPartOf, corridorPartWords, corridorPiece,
         corridorSaveVM, partOfSid, partsBetween, wholeKm, type CorridorPiece } from "@app/core/corridor-save";
import type { CorridorDetail } from "@app/core/corridors";
import { corridorLines } from "@app/map/corridors";
import { useBackLayer } from "@app/ui";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Linking, View } from "react-native";
import { Button } from "../Button";
import { Card } from "../Card";
import { Icon } from "../icons";
import { OptionRow } from "../OptionRow";
import { Pressable } from "../Pressable";
import { SectionHead } from "../SectionHead";
import { Sheet } from "../Sheet";
import { Text } from "../Text";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { CORRIDORS, saver } from "./native/store";
import type { CorridorSaveUI, CorridorWater } from "./useCorridorSave";

/**
 * The test bed's seed (`./native/bench.ts`), in the test bed's build only: Metro inlines EXPO_PUBLIC_PAN_PROBE, so any
 * other build's bundle need not carry the seed (and app.config.js refuses the flag in production; build-apk.sh `--prod`
 * and build-ios-testflight.sh unset it).
 */
const seedLink: typeof import("./native/bench").seedLink | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  process.env.EXPO_PUBLIC_PAN_PROBE === "1" ? require("./native/bench").seedLink : null;

/** The two details' pictures: the same spot at each (`../../assets/README.md`). */
const PICTURES: Record<CorridorDetail, number> = {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  standard: require("../../assets/corridor-standard.jpg"),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  closeup: require("../../assets/corridor-closeup.jpg"),
};

/** Where the reader is in choosing: the window, or the first or second end being tapped on the map. */
type Stage = "closed" | "window" | "first" | "second";
/** The lines read for a choice of sections: the piece, or why not (reported). */
type Read = { readonly key: string; readonly piece: CorridorPiece | null } | { readonly key: string; readonly unread: true };

export function useCorridorSave(w: CorridorWater | null, palette: Palette): CorridorSaveUI {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  const [stage, setStage] = useState<Stage>("closed");
  const [which, setWhich] = useState<"whole" | "part">("whole");
  const [ends, setEnds] = useState<readonly [number, number] | null>(null);
  const [first, setFirst] = useState<number | null>(null);
  const [detail, setDetail] = useState<CorridorDetail>("standard");
  const [read, setRead] = useState<Read | null>(null);

  // the test bed's seed links (its build only)
  const water = useRef(w);
  water.current = w;
  useEffect(() => {
    if (!seedLink) return;
    const sub = Linking.addEventListener("url", ({ url }) => { seedLink(url, water.current); });
    return () => sub.remove();
  }, []);

  // another water opened: start again
  const item = w?.item ?? null;
  useEffect(() => { setStage("closed"); setWhich("whole"); setEnds(null); setFirst(null); setRead(null); }, [item]);

  // the sections chosen, and their lines read from the map's tiles (once per choice)
  const sids = !w ? null : which === "whole" ? w.sections : ends ? partsBetween(w.partSids, ends[0], ends[1]) : null;
  const key = !w || !sids ? null : `${w.item}:${which}:${ends?.join("-") ?? ""}`;
  const open = stage === "window";
  useEffect(() => {
    if (!open || !w || !sids || !key || read?.key === key) return;
    let live = true;
    corridorLines(w.at, sids, w.box).then(
      (lines) => { if (live) setRead({ key, piece: corridorPiece(lines) }); },
      (e) => { reportFailure(e); if (live) setRead({ key, unread: true }); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key]);
  const piece = read && read.key === key && "piece" in read ? read.piece : null;
  const unread = read !== null && read.key === key && "unread" in read;

  const held = snap.corridors;
  const estimate = useMemo(() => piece && {
    standard: corridorEstimate({ ...piece, detail: "standard" }, held),
    closeup: corridorEstimate({ ...piece, detail: "closeup" }, held),
  }, [piece, held]);
  const part = w && ends ? corridorPartOf(ends[0], ends[1], w.partSids.length) : null;
  const partWords = w && part && piece
    ? corridorPartWords({ noun: corridorNoun(w.kind), part, km: w.kind === "stream" ? wholeKm(piece.km) : null })
    : null;
  const vm = w && corridorSaveVM({
    name: w.name, noun: corridorNoun(w.kind), which, part: partWords ? { words: partWords } : null, detail,
    estimate: unread ? "unread" : estimate, wholeKm: w.kind === "stream" && which === "whole" && piece ? piece.km : null,
    parts: w.partSids.length,
  });

  useBackLayer(stage !== "closed", () => setStage(stage === "second" ? "first" : "closed"));

  const download = () => {
    if (!w || !piece) return;
    const c = corridorOf(piece, { id: `${w.item}-${now().toString(36)}`, item: w.item, name: w.name, kind: w.kind,
                                  part: which === "whole" ? "whole" : part!, detail });
    setStage("closed");
    void saver().save(c);
  };

  const W = CORRIDOR_SAVE_WORDS;
  const bar = !w || !vm ? null : (
    <Pressable onPress={() => setStage("window")} accessibilityRole="button" accessibilityLabel={vm.title}
               testID="corridor-save-open"
               style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <Icon name="download" colour={palette.accent} size={20} />
      <Text style={{ ...TYPE.body, flex: 1, color: palette.accent }}>{vm.title}</Text>
    </Pressable>
  );

  const picking = stage === "first" || stage === "second";
  const over = !w || !vm ? null : (
    <>
      {picking && (
        <View testID="corridor-pick" style={{ position: "absolute", left: SPACE.s3, right: SPACE.s3, top: SPACE.s3 }}>
          <Card palette={palette}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3 }}>
              <Text accessibilityLiveRegion="polite" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>
                {stage === "first" ? W.pick.first : W.pick.second}
              </Text>
              <Button palette={palette} kind="ghost" grow={false} label={W.pick.cancel} testID="corridor-pick-cancel"
                      onPress={() => { setFirst(null); setStage("window"); }} />
            </View>
          </Card>
        </View>
      )}
      <Sheet open={open} onClose={() => setStage("closed")} title={vm.title} palette={palette} scroll>
        <View testID="corridor-save" style={{ gap: SPACE.s3 }}>
          <SectionHead palette={palette}>{vm.whichHead}</SectionHead>
          <OptionRow palette={palette} shape="square" label={vm.whichHead} value={which}
                     options={vm.which.map((o) => ({ k: o.k, t: o.t, note: o.note || undefined, disabled: o.disabled }))}
                     onChange={(k) => {
                       if (k === "whole") { setWhich("whole"); return; }
                       setWhich("part"); setFirst(null); setStage("first");   // the two ends, tapped on the map
                     }} />
          <SectionHead palette={palette}>{vm.detailHead}</SectionHead>
          <OptionRow palette={palette} shape="square" label={vm.detailHead} value={detail}
                     options={vm.details.map((o) => ({ k: o.k, t: o.t, note: o.note, picture: PICTURES[o.k] }))}
                     onChange={(k) => setDetail(k as CorridorDetail)} />
          <Card palette={palette} testID="corridor-save-size">
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.size.line}</Text>
            {vm.size.sub && <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.size.sub}</Text>}
          </Card>
          {vm.refused && <Text style={{ ...TYPE.small, color: palette.closed }} testID="corridor-save-refused">{vm.refused}</Text>}
          <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.note}</Text>
          <Button palette={palette} label={vm.download.label} icon="download" testID="corridor-save-download"
                  onPress={vm.download.enabled ? download : undefined} />
        </View>
      </Sheet>
    </>
  );

  const lit = !w ? null
    : stage === "second" && first !== null ? [...w.partSids[first]!]
    : (stage === "window" || stage === "first") && which === "part" && ends ? partsBetween(w.partSids, ends[0], ends[1])
    : null;

  return {
    bar, over, lit,
    tap: (sid) => {
      if (!w || !picking) return false;
      const p = partOfSid(w.partSids, sid);
      if (p === null) return true;                       // another water: nothing while the ends are tapped
      if (stage === "first") { setFirst(p); setStage("second"); return true; }
      setEnds([first!, p]); setFirst(null); setRead(null); setStage("window");
      return true;
    },
  };
}
