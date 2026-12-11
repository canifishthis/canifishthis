/**
 * (T1509, owner 2026-12-10: "A: own colour and dash"; "when it becomes just a single model, coffee + clever becomes just clever,
 * then it should not have combined color") THE CHANGE CHART'S MODEL MARKS, pure. The thin model lines wear the Hydrograph's own
 * look (colour token + dash, T895). The bold line is the best guess of every model still running; after the last handover, when
 * one model is left, it is that model's line and takes the model's own colour. The view decides nothing.
 */
import { isForecastModel, type ForecastModel } from "./change";

/** The one model the bold line stands for after its last handover (null: still several, or no handover, or a model with no colour). */
export function soleModel(thin: readonly string[], handovers: readonly { readonly model: string }[]): ForecastModel | null {
  if (!handovers.length) return null;
  const left = thin.filter((m) => !handovers.some((h) => h.model === m));
  return left.length === 1 && isForecastModel(left[0]!) ? left[0]! : null;
}

/** The bold path in its pieces: a handover leaves a gap, and each piece starts with an "M". */
export const pathPieces = (d: string): string[] => d.split(/(?=M)/).filter(Boolean);
