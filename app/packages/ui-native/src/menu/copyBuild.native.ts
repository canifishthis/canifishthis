/**
 * (T1493 lane M, PROPOSAL B: About) A phone has no clipboard module in this app (none added for a proposal: rule 30, 34b): the
 * system share sheet takes the build's facts, and it offers Copy, Mail and messages itself. A failure is reported.
 */
import { Share } from "react-native";
import { reportFailure } from "@app/core";

export const BUILD_COPY_WAY = "share" as const;
export async function copyBuild(text: string): Promise<boolean> {
  try { await Share.share({ message: text }); return true; } catch (e) { reportFailure(e); return false; }
}
