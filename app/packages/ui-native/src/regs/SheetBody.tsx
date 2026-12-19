/**
 * T37 — a sheet's body: one component per `SheetBlock` kind (core T36 builds the blocks; this draws them and never
 * computes). A press inside opens the next sheet IN THIS ONE'S PLACE (`onOpen`: the prototype replaces, there is no back
 * stack); a Rule book page opens the synopsis (D6 a); "Steelhead stamp ›" goes to the Licence tab (`onTab`). Folds
 * start closed.
 *
 * Ports (regs-v11.html @ 7fb6809f): the sheet CSS (`.sbody`, `.glsays`, `.glex`, `.bookw`, `.exact`, `.lbl`, `.prule`,
 * `.appl`, `.srow`, `.lvh`, `.cred`, `.tips`, `.wkstat`, `.ladder2`) as tokens.md §5 `Sheet · title|says|example|fold`;
 * the global click handler's `data-open` / `data-rule` / `data-gl` / `data-fish` / `data-howtell` (here each a run or a
 * block carrying its `SheetKey`).
 */
import { SwipePages } from "./SwipePages";
import { View } from "react-native";
import { Text } from "../Text";
import { lineSourcesOf, type SheetBlock, type SourceBox, type SheetKey, type SheetVM, type Tab } from "@app/core";
import { TYPE } from "../type";
import { GUTTER, type Palette } from "../theme";
import { GroupCard, Pictures } from "./GroupCard";
import { LineText, type KeepActions } from "./LineText";
import { openBook } from "./openBook";
import type { FishImages } from "./types";
import { Fold } from "./sheet/Fold";
import { Example, Head, List, Para, Quote } from "./sheet/Para";
import { RuleRow } from "./sheet/RuleRow";
import { LadderView } from "./sheet/LadderView";
import { SourcesView } from "./sheet/SourcesView";
import { FlowView } from "./sheet/FlowView";
import { WeekBox } from "./sheet/WeekBox";
import { FishImage, FishLooks } from "./sheet/FishImage";
import { AdiposeArt } from "./AdiposeArt";
import type { LayoutClass } from "@app/ui";
import { TermSection } from "./sheet/TermSection";
import { SourceRow } from "../SourceRow";

export interface SheetBodyProps {
  palette: Palette; fish?: FishImages;
  onOpen: (k: SheetKey) => void; onTab?: (t: Tab) => void;
  /** a Rule book page (default: open the synopsis at that page, D6 a) */
  onBook?: (pdf: number, box?: readonly SourceBox[]) => void;
}

/** The actions a Line's runs take inside a sheet. */
const actionsOf = (p: SheetBodyProps): KeepActions =>
  ({ onSheet: p.onOpen, onTab: (t) => p.onTab?.(t), onBook: p.onBook ?? ((pdf, box) => { void openBook(pdf, box); }) });

export function SheetBlockView(p: { b: SheetBlock; layout?: LayoutClass;
  /** (T868) the sheet's first block: a group card there sits under the sheet's title rule and draws no rule of its own */
  first?: boolean;
  /** (T1031 item 3) the sheet's title: what its Source line's links are spoken for (T60) */
  title: string;
  /** (T1380) the Glossary page's term: its Synopsis page line one text step bigger (owner 2026-12-07), still the one inline link */
  bigPages?: boolean } & SheetBodyProps) {
  const { b, palette } = p, actions = actionsOf(p);
  const body = (bs: readonly SheetBlock[]) => bs.map((x, i) => <SheetBlockView key={i} {...p} first={false} b={x} />);
  switch (b.k) {
    case "para": return <Para text={b.text} tone={b.tone} palette={palette} actions={actions} />;
    case "example": return <Example text={b.text} palette={palette} actions={actions} />;
    case "head": return <Head text={b.text} palette={palette} />;
    case "quote": return <Quote text={b.text} palette={palette} />;
    case "list": return <List items={b.items} tone={b.tone} palette={palette} actions={actions} />;
    case "fold": return <Fold summary={b.summary} palette={palette}>{body(b.body)}</Fold>;
    case "term": return <TermSection title={b.title} palette={palette}>{body(b.body)}</TermSection>;
    case "rule": return <RuleRow title={b.title} level={b.level} applies={b.applies} book={b.book} open={b.open} quote={b.quote} palette={palette} actions={actions} />;
    case "value": return <View style={{ marginTop: 8 }}><LineText line={b.text} style={TYPE.regsBodyBold} color={palette.ink} palette={palette} actions={actions} /></View>;
    case "weekBox": return <WeekBox day={b.day} scope={b.scope} status={b.status} says={b.says} palette={palette} />;
    case "ladder": return <LadderView q={b.q} result={b.result} steps={b.steps} palette={palette} actions={actions} />;
    case "flow": return <FlowView flow={b.flow} palette={palette} actions={actions} />;
    case "sources": return <SourcesView groups={b.groups} overruled={b.overruled} palette={palette} actions={actions} />;
    case "pictures": return <Pictures pics={b.pics} palette={palette} actions={actions} images={p.fish} />;
    case "image": return <FishImage code={b.code} file={b.file} alt={b.alt} credit={b.credit} width={b.width} height={b.height} fish={p.fish} palette={palette} />;
    // (T344) a group's fish, one page each: each page is the member's own sheet body (its looks, then what to look for)
    case "swipe": return (
      <SwipePages titles={b.pages.map((x) => x.title)} palette={palette}>
        {(i) => <SheetBody {...p} vm={b.pages[i]!} />}
      </SwipePages>);
    case "adipose": return <AdiposeArt figures={b.figures} palette={palette} layout={p.layout} />;
    // (T1031 item 3) a sheet's source block is the one Source line: "Source  B.C. Synopsis p.21 ↗  Who says so ›"
    case "source":
      return <SourceRow vm={lineSourcesOf(b.line, p.title)} palette={palette} onBook={actions.onBook} onSheet={actions.onSheet} testID="sheet-source" />;
    case "pages": case "link":
      return <View style={{ marginTop: 8 }}><LineText line={b.line} style={p.bigPages ? TYPE.body : TYPE.meta} color={palette.sub} palette={palette} actions={actions}
                                                      linkStyle={p.bigPages ? TYPE.bodyStrong : TYPE.metaBold} /></View>;
    case "group": return <View style={{ marginHorizontal: -GUTTER }}><GroupCard g={b.group} titled={b.titled} ruled={!p.first} more={b.more !== false} palette={palette} actions={actions} images={p.fish} /></View>;
    case "rowTitle":
      return (
        <Text style={[TYPE.lead, { color: palette.ink, marginTop: 8 }]}>
          {b.title}{b.scope ? <Text style={[TYPE.kicker, { color: palette.sub }]}>{`  ${b.scope}`}</Text> : null}
        </Text>);
  }
}

type ImageBlock = Extract<SheetBlock, { k: "image" }>;

/** (T46) The blocks with each run of consecutive pictures (a fish's looks) as one group, in order. */
function grouped(blocks: readonly SheetBlock[]): (SheetBlock | ImageBlock[])[] {
  const out: (SheetBlock | ImageBlock[])[] = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (b.k === "image" && Array.isArray(last)) last.push(b);
    else out.push(b.k === "image" ? [b] : b);
  }
  return out;
}

export function SheetBody(p: { vm: SheetVM; layout?: LayoutClass } & SheetBodyProps) {
  const { vm, layout = "phone", ...rest } = p;
  return (
    <View testID="sheet-body">
      {grouped(vm.blocks).map((b, i) => Array.isArray(b)
        ? <FishLooks key={i} looks={b} layout={layout} fish={rest.fish} palette={rest.palette} />
        : <SheetBlockView key={i} {...rest} layout={layout} b={b} first={i === 0} title={vm.title} />)}
    </View>
  );
}
