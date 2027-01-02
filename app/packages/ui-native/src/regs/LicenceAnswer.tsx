/**
 * T35, (T2205, owner 2027-01-02 "A: two cards") THE LICENCE ANSWER AS TWO CARDS, in the look of the Facts page: "You need" (a row a document,
 * then where to buy; what else is said of the water stands in a card before it), and "Also, only if…" (a row a document with its fish, the paper licence, the guiding fold).
 * A row: its name and ⓘ, when, its yearly price at the right and the other prices under the name. What the book adds stands behind a closed line, or
 * open where it limits a visitor's licence. No logic: every word, price, fish and fold is the LicenceVM's.
 */
import type { ReactNode } from "react";
import { Image, View, useWindowDimensions } from "react-native";
import { LIC, classLawSourcesOf, type LicenceBlockVM, type NeedItemVM, type PriceVM } from "@app/core";
import { Divider } from "../Divider";
import { Fold } from "../Fold";
import { FactsCard } from "../info/FactsCard";
import { linkTo } from "../openLink";
import { SourceRow } from "../SourceRow";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { TermText, type KeepActions } from "./LineText";
import { RegsPress } from "./RegsPress";
import type { FishImages } from "./types";

type Acts = Pick<KeepActions, "onSheet">;
type Of<C extends LicenceBlockVM["cls"]> = Extract<LicenceBlockVM, { cls: C }>;

/** the window's width over the text's size, under which the price stands under the name, and under which the fish gives way first */
const PRICE_ROOM = 300, FISH_ROOM = 340;
const PICTURE = { width: 60, height: 32 } as const;
const said = (prices: readonly PriceVM[]): string => prices.map((p) => `${p.amount} ${p.per}`).join(LIC.DOT);

function Terms({ ids, palette, actions }: { ids: readonly string[]; palette: Palette; actions: Acts }) {
  return ids.length ? <><Text>{"\u00a0"}</Text><TermText ids={ids} palette={palette} actions={actions} /></> : null;   // (T2034) the space in its own text
}

/** a document's row; the line over it parts it from what stands before */
function NeedItem({ it, palette, actions, images }: { it: NeedItemVM; palette: Palette; actions: Acts; images?: FishImages }) {
  const { width } = useWindowDimensions(), scale = useCappedScale(), room = width === 0 ? Infinity : width / scale, roomy = room >= PRICE_ROOM;   // 0: a page built with no window, its width not known yet
  const prices = it.prices ?? [], [main, ...rest] = prices, when = it.short === undefined ? it.when : it.short ?? "";
  const art = room >= FISH_ROOM && it.fish ? images?.[it.fish]?.[0]?.thumb : undefined, under = roomy ? rest : prices;
  const meta = { ...TYPE.meta, color: palette.sub };
  return (
    <View testID="need-item" style={{ borderTopWidth: 1, borderTopColor: palette.line, paddingTop: SPACE.s3, gap: SPACE.s1 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: SPACE.s3 }}>
        {art && <Image testID="need-fish" source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={{ ...PICTURE, marginTop: SPACE.s1 }} />}
        <View style={{ flex: 1, gap: 2 }}>
          <Text testID="need-name" style={{ ...TYPE.regsBodyBold, color: palette.ink }}>
            {it.each ? it.when : it.name}
            <Terms ids={it.terms} palette={palette} actions={actions} />
          </Text>
          {!it.each && when !== "" && <Text testID="need-when" style={meta}>{when}</Text>}
          {it.each?.map((d) => (
            <Text key={d.name} testID="need-each" style={{ ...TYPE.meta, color: palette.ink }}>
              {d.name}{d.prices.length > 0 && <Text style={{ ...TYPE.metaSemi, color: palette.ink }}>{"\n"}{said(d.prices)}</Text>}
            </Text>
          ))}
          {under.length > 0 && <Text testID="need-price" style={{ ...TYPE.metaSemi, color: palette.ink }}>{said(under)}</Text>}
        </View>
        {roomy && main && (
          <Text testID="need-main-price" style={{ ...TYPE.value, color: palette.ink, textAlign: "right" }}>
            {main.amount}<Text style={meta}>{"\n"}{main.per}</Text>
          </Text>
        )}
      </View>
      {it.book.length > 0 && (it.bookFold
        ? <View style={{ marginBottom: -SPACE.s2 }}><Fold plain label={it.bookFold} palette={palette} testID="need-book-fold"><Book book={it.book} palette={palette} /></Fold></View>
        : <Book book={it.book} palette={palette} head />)}
      <Why why={it.why} palette={palette} />
      <ClassLaw law={it.law} palette={palette} />
    </View>
  );
}

/** (T670 G7, RULINGS Li13) the book's terms that apply here, in the book's words; under their heading where no fold names them */
function Book({ book, palette, head = false }: { book: readonly string[]; palette: Palette; head?: boolean }) {
  return (
    <View testID="need-book" style={{ gap: SPACE.s1 }}>
      {head && <Text style={{ ...TYPE.metaBold, color: palette.sub }}>{LIC.BOOK_TERMS}</Text>}
      {book.map((t) => <Text key={t} testID="need-book-term" style={{ ...TYPE.meta, color: palette.ink }}>{t}</Text>)}
    </View>
  );
}

/** (T973, owner 2026-11-20 13:22) a carried Classified Waters unit's why, behind the card's fold; nothing on any other row */
function Why({ why, palette }: { why: string | undefined; palette: Palette }) {
  return why ? (
    <Fold plain label={LIC.MAY_WHY_FOLD} palette={palette} testID="licence-why-fold">
      <Text testID="licence-why" style={{ ...TYPE.meta, color: palette.ink }}>{why}</Text>
    </Fold>
  ) : null;
}

/** (T1940, owner 2026-12-24, q-words-97) where the class comes from, when the law says it: a closed line; a tap opens the
 *  words and the law's page */
function ClassLaw({ law, palette }: { law: string | undefined; palette: Palette }) {
  return law ? (
    <Fold plain label={LIC.LAW_FOLD} palette={palette} testID="licence-law-fold">
      <Text testID="licence-law" style={{ ...TYPE.meta, color: palette.ink }}>{law}</Text>
      <SourceRow vm={classLawSourcesOf()} palette={palette} testID="licence-law-source" />
    </Fold>
  ) : null;
}

/** what is said of the water or the angler, over the list: a class box no row says, a closure to visitors, a part the map does not show */
function Note({ b, palette, actions }: { b: LicenceBlockVM; palette: Palette; actions: Acts }): ReactNode {
  const ink = { ...TYPE.meta, color: palette.ink };
  switch (b.cls) {
    case "classbox":
    case "classbox youth":
      return b.onRow ? null : (
        <View testID="licence-classbox">
          <Text style={{ ...TYPE.regsBodyBold, color: palette.ink }}>
            {b.head}
            <Terms ids={b.terms} palette={palette} actions={actions} />
          </Text>
          <Text style={ink}>{b.body}</Text>
          {b.cls === "classbox" && <><Why why={b.why} palette={palette} /><ClassLaw law={b.law} palette={palette} /></>}
        </View>
      );
    case "flag":
      return <Text style={ink}><Text testID="st:contested" style={{ ...TYPE.metaBold, color: palette.restricted }}>{LIC.FLAG}</Text> {b.text}</Text>;
    case "scopenote":
    case "muted":
      return <Text style={ink}>{b.text}</Text>;
    case "nymbox":
      return (
        <View>
          <Text style={{ ...TYPE.metaBold, color: palette.sub }}>{b.label}</Text>
          <Text style={{ ...TYPE.regsBody, color: palette.ink }}>{b.says}</Text>
          <Text style={{ ...TYPE.meta, color: palette.sub }}>{b.note}</Text>
        </View>
      );
    default:
      return null;   // the list, the paper line and the guiding fold have places of their own below
  }
}

/** (T2144) where to buy it and today's prices, and what the prices are, at the card's foot */
function Buy({ needs, palette }: { needs: Of<"needs">; palette: Palette }) {
  const buy = [...needs.items, ...(needs.onlyIf?.items ?? [])].find((it) => it.buy)?.buy;
  if (!buy && needs.priceNote === null) return null;
  return (
    <View>
      <Divider palette={palette} />
      {buy && (
        <RegsPress testID="need-buy" accessibilityRole="link" onPress={linkTo(buy.url)} box={{ w: 44, h: 44 }}
                   style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{buy.label}</Text>
        </RegsPress>
      )}
      {needs.priceNote !== null && <Text style={{ ...TYPE.meta, color: palette.sub }}>{needs.priceNote}</Text>}
    </View>
  );
}

const isA = <C extends LicenceBlockVM["cls"]>(cls: C) => (b: LicenceBlockVM): b is Of<C> => b.cls === cls;
const isGuiding = (b: LicenceBlockVM): b is Extract<LicenceBlockVM, { cards: unknown }> => "cards" in b;
const isNote = (b: LicenceBlockVM): boolean => b.cls !== "needs" && b.cls !== "paper" && !isGuiding(b) && !("onRow" in b && b.onRow);

export function LicenceAnswer({ blocks, palette, actions, images }: { blocks: readonly LicenceBlockVM[]; palette: Palette; actions: Acts; images?: FishImages }) {
  const needs = blocks.find(isA("needs")), paper = blocks.find(isA("paper")), guiding = blocks.find(isGuiding), notes = blocks.filter(isNote);
  const only = needs?.onlyIf ?? null;
  const row = (it: NeedItemVM, i: number) => <NeedItem key={i} it={it} palette={palette} actions={actions} images={images} />;
  return (
    <View testID="licence-answer" style={{ gap: SPACE.s4 }}>
      {notes.length > 0 && (
        <FactsCard testID="licence-notes" palette={palette}>{notes.map((b, i) => <Note key={i} b={b} palette={palette} actions={actions} />)}</FactsCard>
      )}
      {needs && (
        <FactsCard testID="licence-needs" title={needs.label} palette={palette}>
          {needs.items.map(row)}
          <Buy needs={needs} palette={palette} />
        </FactsCard>
      )}
      {(only || paper || guiding) && (
        <FactsCard testID="licence-only-if" title={only?.label ?? null} palette={palette}>
          {only?.items.map(row)}
          {paper && (
            <View style={{ gap: SPACE.s3 }}>
              {only && <Divider palette={palette} />}
              <Text testID="note:paper" style={{ ...TYPE.meta, color: palette.ink }}>
                {paper.lead}<Text style={{ fontFamily: TYPE.metaBold.fontFamily }}>{paper.strong}</Text>{paper.tail}
              </Text>
            </View>
          )}
          {/* (owner 2026-11-04) guiding concerns almost no reader: folded, closed by default ("If you are guiding other anglers") */}
          {guiding && (
            <View style={{ marginBottom: -SPACE.s2 }}>
              {(only || paper) && <Divider palette={palette} />}
              <Fold plain label={guiding.label} palette={palette} testID="licence-guiding-fold">
                {guiding.cards.map((c) => (
                  <View key={c.forWho + c.label}>
                    <Text style={{ ...TYPE.meta, color: palette.sub }}>{c.forWho}</Text>
                    <Text style={{ ...TYPE.regsBody, color: palette.ink }}>{c.label}</Text>
                  </View>
                ))}
              </Fold>
            </View>
          )}
        </FactsCard>
      )}
    </View>
  );
}
