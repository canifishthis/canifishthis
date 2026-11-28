/**
 * The Keep tab ("What you can keep", T21): every block of `KeepVM.order`, in order, each drawn by its component. No
 * logic — which blocks, in which order, with which words, is core `keepOf`'s.
 *
 * (T221, owner 2026-10-28 — a try) `glance`: THE AT-A-GLANCE TABLE. The species list (Other fish) also carries Salmon and
 * each quota group as a folded row (`@app/core` `salmonGlance` / `groupGlance`), drawn where the first group or the list
 * would be; each opens its full card in place. Absent: every card in full, as before.
 *
 * (T227, owner 2026-10-28) `salmonStrip`: DFO's salmon year at the top of the tab, beside the provincial year bar (the
 * two named). A tab with no rows for the table (a closed water) draws the table after the leading blocks.
 *
 * (owner 2026-11-12, "Why is salmon under trout table now? Instead of on top when salmon rules exist") The Salmon (DFO)
 * block — its bar or bare status, and its rows — is drawn FIRST, where the game-fish calendar would start, whenever it is
 * drawn; the game-fish calendar and its rows follow. This is the order of the T531 mockup the owner approved 2026-11-09
 * (the owner's own sketch); cb1e01549 had kept game fish first, which put salmon under the trout table.
 *
 * (T531, owner 2026-11-09; replaced by T879) Each calendar owned its species' rows.
 *
 * (T879, owner 2026-11-18 ~20:53 "Two headers, one table", approved ~22:58) Both status blocks first — SALMON [DFO] (its big
 * word and year bar), then GAME FISH [B.C.] (its big word, year bar and timed lines) — then ONE species list under
 * "Species and limits": the Salmon fold first, then trout and char, the quota groups and the other fish. (T907, owner
 * 2026-11-19 ~06:50: "the bc/dfo tag in the table can go … the tag next to the calendar … are fine still") the rows wear
 * no tag; the two block heads keep theirs (`TaggedTitle`, `SourceTag`). The salmon card's extras (hours, gear lead, Source (DFO) fold) stay in the Salmon row's
 * fold. A page with no DFO block draws no tags and keeps its "Game fish (B.C. rules)" title.
 */
import { Fragment, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { daylightOffsets, groupGlance, troutGlance, familyApplies, familyLines, dfoBlockStatus, SALMON_WORDS, SOURCE_WORDS, WORDS, type TabSourcesVM, type CaveatVM, type DaylightAt, type GlanceRowVM, type KeepVM, type MapFamily, type SalmonFamilyIn, type SalmonStripVM } from "@app/core";
import { GUTTER, type Palette } from "../theme";
import { Text } from "../Text";
import { TYPE } from "../type";
import { ClosedBanner, CaveatBlock, TimedLines, InheritedLine, OtherFish, OutsideFoot, PossessionRow, WhereNot, type GlanceFold } from "./KeepBlocks";
import { GroupCard } from "./GroupCard";
import { PlainRow } from "./PlainRow";
import { TroutCard } from "./TroutCard";
import { SalmonYearStrip, YearStrip } from "./YearStrip";
import { InSeasonPointer } from "./InSeasonYear";
import { CoachSpot } from "../CoachMarks";
import { TaggedTitle } from "./SourceTag";
import { FamilyFold, FamilyLines } from "./FamilyLines";
import type { KeepActions } from "./LineText";
import type { FishImages } from "./types";

export function KeepTab({ keep, dateLabel, palette, actions, images, glance = null, salmonStrip = null, daylight = null, troutSources, family = null, salmonWait = null }: {
  keep: KeepVM; dateLabel: string; palette: Palette; actions: KeepActions; images?: FishImages;
  salmonStrip?: SalmonStripVM | null;
  /** (T473, T898) the open and closed hours of a daylight-only closure on the day at the water, from the rule's own
   *  offsets (`useDaylight`); null: no point */
  daylight?: DaylightAt | null;
  glance?: { salmon: { row: GlanceRowVM; card: () => ReactNode } | null } | null;
  /** (T1031 item 3) the trout table's Source line (core `troutSourcesOf(page)`), handed to the card; null where the page
   *  draws no trout table (a table with none is a programming error, thrown) */
  troutSources: TabSourcesVM | null;
  /** (T1189, owner "S1, slimmer") the family the map shows: with both a DFO salmon bar and a game-fish bar on the page, its line and
   *  block lead and the other family's block is folded; null (a screen mounted alone): both blocks, as before */
  family?: MapFamily | null;
  /** (T1189) the salmon card is still coming or failed (a release that ships salmon): its line says so and `face` (the pending face,
   *  its Try again) stands in the salmon block's place, so the tab does not reflow when the card lands. Null: not waiting. */
  salmonWait?: { readonly state: "loading" | "failed"; readonly face: ReactNode } | null;
}) {
  // (T1189) the reader's own fold choice; null: the block's own default (open when it holds more than its line says), decided
  // ONCE from the first state drawn, so a salmon card landing never collapses what was open while it was coming
  const [otherOpen, setOtherOpen] = useState<boolean | null>(null);
  const firstOpen = useRef<boolean | null>(null);
  // (T810 O, S) the trout and char table, as N built it (null: none drawn: no cell, a closed day, or a refused frame)
  const trout = keep.trout?.kind === "table" ? keep.trout : null;
  if (trout && !troutSources) throw new Error("KeepTab: the page draws a trout table but its host gave no troutSources");
  const troutCard = (kicker: boolean) => trout && troutSources && (
    <TroutCard t={trout} palette={palette} actions={actions} images={images} kicker={kicker}
               todayAt={keep.strip?.todayAt ?? null} months={keep.strip?.months ?? []} sources={troutSources} />
  );
  const folds: GlanceFold[] = !glance ? [] : [
    // (T1052) the closed banner says the salmon's closure too (core `closedWithSalmon`): no Salmon row under it
    ...(glance.salmon && !keep.banner?.salmon ? [{ key: "salmon", row: glance.salmon.row, body: glance.salmon.card, arrow: true }] : []),
    // (T810 O) ONE trout fold for the table (owner 15:47: the existing entry, its short line, the expand arrow); the other
    // fish's quota groups keep their own folds, unchanged
    ...keep.order.flatMap((b): GlanceFold[] => b === "trout" && trout ? [{ key: "trout", row: troutGlance(trout, keep.troutFrom), body: () => troutCard(false), arrow: true }]
      : typeof b === "object" && "group" in b ? [{
      key: `group:${b.group}`, row: groupGlance(keep.groups[b.group]!),
      body: () => <GroupCard g={keep.groups[b.group]!} palette={palette} actions={actions} images={images} />,
    }] : []),
  ];
  const home = !!(glance && keep.strip && keep.order.includes("strip"));   // a game-fish calendar to hang the B.C. species under
  const salmonHome = !!(glance && glance.salmon);   // a DFO block (with or without a calendar) to hang the DFO row under
  // (T879) a DFO block on the page: the two blocks are named with their tags (T907: the rows of the one list wear none)
  const tags = !!(salmonStrip || salmonHome);
  const at = keep.order.findIndex((b) => b === "otherFish" || (b === "trout" && !!trout) || (typeof b === "object" && "group" in b));
  // (T293) the walkthrough's "what you can keep" points at the species table
  const table = (key: number) => (
    <CoachSpot key={key} k="regs:keep">
      <OtherFish rows={keep.otherFish ?? []} keys={keep.otherFishKey} palette={palette} actions={actions} images={images}
                 folds={folds} />
    </CoachSpot>
  );
  // no row for the table: it goes after the leading blocks (strip, inherited line, banner, caveats), never above the bar
  const lead = keep.order.findIndex((b) => !(b === "strip" || b === "inherited" || b === "banner" || (typeof b === "object" && "caveat" in b)));
  const tableAt = at >= 0 ? at : lead >= 0 ? lead : keep.order.length;
  // (T318) the timed closures are lines under the game-fish bar (which they apply to), not a boxed note further down
  const timedAt = keep.order.findIndex((b) => typeof b === "object" && "caveat" in b && keep.caveats[b.caveat]?.kind === "timed");
  const timed = timedAt >= 0 && keep.strip && keep.order.includes("strip") ? keep.caveats[(keep.order[timedAt] as { caveat: number }).caveat]! : null;
  // (T473) a daylight-only closure said as the day's real hours with the status; its rule words stay as a small line
  const off = timed ? [...timed.items, ...(timed.later ?? [])].map(daylightOffsets).find((o) => o !== null) ?? null : null;
  const range = off && daylight ? daylight.open(off.after, off.before) : null;
  const hours = range ? WORDS.DAYLIGHT_HOURS(range) : null;
  // (T879) ONE list under both blocks: the Salmon fold first (DFO), then the B.C. rows, each tagged
  const oneList = home && (folds.length > 0 || (keep.otherFish ?? []).length > 0) && table(-2);
  const bareStatus = glance?.salmon ? dfoBlockStatus(glance.salmon.row) : null;
  // (T1207) ONE status block for both fish where core says so (`banner.schedule`, `closedWithSalmon`'s gate): the game-fish
  // block below carries its name and tag, and no Salmon block is drawn; no schedule: the two blocks, as before
  const sched = keep.banner?.schedule ?? null;
  const salmonBar = !sched && (salmonStrip || salmonHome) && (
    <View key="salmon-block" testID="salmon-block"
          style={keep.strip && glance ? { paddingBottom: 12, marginBottom: 2, borderBottomWidth: 1, borderBottomColor: palette.line2 } : undefined}>
      {salmonStrip ? (
        <SalmonYearStrip strip={salmonStrip} todayAt={keep.strip?.todayAt ?? 0} months={keep.strip?.months ?? []}
                         dateLabel={dateLabel} palette={palette} head={{ text: SOURCE_WORDS.salmon, tag: SOURCE_WORDS.salmonTag[salmonStrip.by] }} />
      ) : (
        <View testID="salmon-bare" style={{ paddingTop: 10, paddingHorizontal: GUTTER, paddingBottom: 2 }}>
          <TaggedTitle text={SOURCE_WORDS.salmon} tag={SOURCE_WORDS.tag.dfo} palette={palette} testID="salmon-strip-title" />
          {bareStatus && <Text testID={`salmon-bare-st:${glance!.salmon!.row.tone}`}
            style={[TYPE.answer, { color: glance!.salmon!.row.tone === "closed" ? palette.closed : glance!.salmon!.row.tone === "release" ? palette.restricted : palette.ink }]}>{bareStatus}</Text>}
        </View>
      )}
    </View>
  );
  return (
    <View testID="keep-tab" style={{ paddingBottom: 24 }}>
      {/* (T1167) a page with no game-fish strip: the in-season pointer above whatever answers here (core `inSeasonKeepOf`) */}
      <InSeasonPointer palette={palette} on="tab" />
      {!keep.strip && salmonBar}
      {keep.order.map((b, i) => {
        const before = glance && !home && at < 0 && folds.length > 0 && i === tableAt ? table(-1) : null;
        const block = ((): ReactNode => {
        if (glance && (b === "otherFish" || b === "trout" || (typeof b === "object" && "group" in b))) return i === at && !home ? table(i) : null;
        if (b === "strip") {
          const gameBar = <YearStrip key={i} strip={keep.strip!} dateLabel={dateLabel} palette={palette} title={sched ? sched.title : tags ? SOURCE_WORDS.game : glance ? SALMON_WORDS.barGeneral : null} tag={sched ? sched.tag : tags ? SOURCE_WORDS.tag.bc : null} one={sched ? sched.label : null} hours={hours} />;
          const timedLines = timed && <TimedLines key="timed" caveat={timed} palette={palette} actions={actions} hoursSaid={!!hours} daylight={daylight} />;
          // (T1189) the two lines, the map's family's block, the other behind a fold; where there is a salmon side to say (its bar, a bare
          // DFO status, or the wait for its card): `familyApplies` says the page has a second block to order
          const salmonIn: SalmonFamilyIn | null = salmonStrip && salmonBar ? { kind: "strip", strip: salmonStrip, issue: glance?.salmon?.row.issue === true }
            : glance?.salmon && salmonBar ? { kind: "bare", row: glance.salmon.row }
            : salmonWait ? { kind: "wait", state: salmonWait.state } : null;
          if (family && salmonIn && familyApplies(keep)) {
            const lines = familyLines(family, { salmon: salmonIn, game: keep.strip!, trout, timed: !!timed });
            // the wait's face wears the salmon block's own key: the same place in the layout before and after the card lands
            const salmonSlot = salmonWait && salmonIn.kind === "wait" ? <View key="salmon-block" testID="salmon-wait" style={{ paddingHorizontal: GUTTER }}>{salmonWait.face}</View> : salmonBar;
            const block = (f: MapFamily) => (f === "salmon" ? [salmonSlot] : [gameBar, timedLines]);
            if (firstOpen.current === null) firstOpen.current = lines[1].more !== null;
            const waiting = lines[1].more === "salmon-wait";   // the Try again lives in that block: never foldable away
            const open = waiting || (otherOpen ?? firstOpen.current);
            return [
              <FamilyLines key="family-lines" lines={lines} palette={palette} />,
              ...block(lines[0].family),
              <FamilyFold key="family-fold" line={lines[1]} open={open} locked={waiting} onToggle={() => setOtherOpen(!open)} palette={palette} />,
              ...(open ? block(lines[1].family) : []),
              oneList,
            ];
          }
          return [salmonBar, gameBar, timedLines, oneList];
        }
        if (b === "inherited") return <InheritedLine key={i} inherited={keep.inherited!} palette={palette} actions={actions} />;
        if (b === "banner") return <ClosedBanner key={i} banner={keep.banner!} palette={palette} actions={actions} />;
        if (b === "otherFish") return <OtherFish key={i} rows={keep.otherFish!} keys={keep.otherFishKey} palette={palette} actions={actions} images={images} />;
        if (b === "possession") return <PossessionRow key={i} possession={keep.possession!} palette={palette} actions={actions} />;
        if (b === "whereNot") return <WhereNot key={i} whereNot={keep.whereNot!} palette={palette} actions={actions} />;
        if (b === "outside") return <OutsideFoot key={i} text={keep.outside!} palette={palette} />;
        // (T810 O) no at-a-glance table: the trout table in full where its block is, named by its kicker
        if (b === "trout") return trout ? <Fragment key={i}>{troutCard(true)}</Fragment> : null;

        if ("caveat" in b && i === timedAt && timed) return null;
        if ("caveat" in b) return <CaveatBlock key={caveatKey(keep.caveats[b.caveat]!, i)} caveat={keep.caveats[b.caveat]!} palette={palette} actions={actions} />;
        if ("group" in b) return <GroupCard key={i} g={keep.groups[b.group]!} palette={palette} actions={actions} images={images} />;
        return <PlainRow key={i} row={keep.plainRows[b.plain]!} palette={palette} actions={actions} images={images} />;
        })();
        return before ? [before, block] : block;
      })}
      {glance && !home && at < 0 && folds.length > 0 && tableAt >= keep.order.length && table(-1)}
    </View>
  );
}

/** (T620 G20) A caveat block's identity, so a part step shows each part's own fold and not the last part's. */
const caveatKey = (c: CaveatVM, i: number) => `${i}:${c.kind}:${c.title}:${c.items.map((x) => x.rule ?? "").join(",")}`;
