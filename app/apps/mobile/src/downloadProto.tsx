/** PROTOTYPE for a picture choice only (never merged): the first download's parts, driven by `?dl=<look>-<state>`. */
import { useState } from "react";
import { Text, View } from "react-native";
import { DOWNLOAD_NOTE_WORDS, INSTALL_WORDS, installLine, megabytes, MOBILE_DATA_WORDS } from "@app/core";
import { Button, CAPPED_SCALE, Icon, SPACE, StageBar, TYPE, type Palette } from "@app/ui-native";

import { Card } from "../../../packages/ui-native/src/Card";
import { Disclosure } from "../../../packages/ui-native/src/Disclosure";

const q = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("dl");
export type Look = "today" | "a" | "b" | "c";
export type Case = "run" | "stopped" | "again" | "wifi";
export const PROTO = q ? { look: q.split("-")[0] as Look, state: q.split("-")[1] as Case } : null;

const F = DOWNLOAD_NOTE_WORDS.files;
const MAP = 138_027_840, BASE = 118_462_773, BOOK = 10_583_181, DATA = 50_205_243;    // tiles + mask + icons; production's r-b533cb47afd5
export const OF = MAP + BASE + BOOK + DATA;
const HAD: Record<Case, readonly number[]> = {
  run: [96_400_000, 71_200_000, BOOK, 24_100_000], stopped: [MAP, BASE, BOOK, 37_900_000],
  again: [MAP, 22_600_000, BOOK, 37_900_000], wifi: [MAP, 84_300_000, BOOK, 37_900_000],
};
export const bytesOf = (s: Case) => HAD[s].reduce((a, b) => a + b, 0);
const W = {
  left: (n: number) => `${megabytes(n)} left`,
  stopped: "The download stopped. The app will try again by itself.",
  again: "The base map did not finish. It is downloading again.",
  tryNow: "Try again now",
  details: "What is downloading",
  done: "Done", next: "Stopped", running: "Downloading", restarted: "Downloading again", wifi: "Waiting for Wi-Fi",
};
const small = (palette: Palette) => ({ ...TYPE.small, color: palette.sub, textAlign: "center" as const });

function Why({ palette, state }: { palette: Palette; state: Case }) {
  const line = state === "stopped" ? W.stopped : state === "again" ? W.again : state === "wifi" ? MOBILE_DATA_WORDS.waiting : null;
  if (!line) return null;
  return (
    <View style={{ alignItems: "center", gap: SPACE.s2, paddingHorizontal: 24 }}>
      <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ ...TYPE.bodyStrong, color: palette.ink, textAlign: "center" }}>{line}</Text>
      {state === "stopped" && <Button palette={palette} label={W.tryNow} grow={false} onPress={() => {}} />}
      {state === "wifi" && <Button palette={palette} label={MOBILE_DATA_WORDS.now} kind="ghost" grow={false} onPress={() => {}} />}
    </View>
  );
}

function Parts({ palette, state }: { palette: Palette; state: Case }) {
  const rows = [["tiles", MAP], ["basemap", BASE], ["synopsis", BOOK], ["data", DATA]] as const;
  return (
    <View style={{ gap: SPACE.s2 }}>
      {rows.map(([k, of], i) => {
        const had = HAD[state][i]!, done = had >= of;
        const word = done ? megabytes(of) : `${(had / 1e6).toFixed(1)} of ${megabytes(of)}`;
        const say = done ? W.done : state === "stopped" ? W.next : state === "wifi" ? W.wifi : state === "again" && k === "basemap" ? W.restarted : W.running;
        return (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
            <View style={{ width: 20 }}>{done ? <Icon name="check" size={20} colour={palette.accent} /> : <Icon name={state === "stopped" || state === "wifi" ? "pause" : "download"} size={20} colour={palette.sub} />}</View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{F[k]}</Text>
              <Text style={{ ...TYPE.small, color: palette.sub }}>{done ? `${say} · ${word}` : `${say} · ${word}`}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function DownloadProto({ palette, look, state }: { palette: Palette; look: Look; state: Case }) {
  const [open, setOpen] = useState(true);
  const bytes = bytesOf(state);
  const today = look === "today";
  return (
    <View style={{ alignSelf: "stretch", alignItems: "center", gap: 10 }}>
      <StageBar palette={palette} value={bytes / OF} />
      <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 13 }}>{installLine({ bytes, of: OF })}{today ? "" : ` · ${W.left(OF - bytes)}`}</Text>
      {today && <Text style={{ color: palette.faint, fontSize: 12, textAlign: "center", paddingHorizontal: 24 }}>{MOBILE_DATA_WORDS.closeOk}</Text>}
      {today && state !== "run" && <Text style={{ color: palette.sub, fontSize: 13, textAlign: "center", paddingHorizontal: 24 }}>{INSTALL_WORDS.still}</Text>}
      {!today && state === "run" && <Text style={small(palette)}>{MOBILE_DATA_WORDS.closeOk}</Text>}
      {look !== "today" && <Why palette={palette} state={state} />}
      {look === "b" && <View style={{ alignSelf: "stretch", paddingHorizontal: 24 }}><Card palette={palette}><Parts palette={palette} state={state} /></Card></View>}
      {look === "c" && <View style={{ alignSelf: "stretch", paddingHorizontal: 24 }}>
        <Disclosure palette={palette} title={W.details} look="strong" open={open && state === "stopped"} onToggle={() => setOpen(!open)}><Parts palette={palette} state={state} /></Disclosure></View>}
    </View>
  );
}
