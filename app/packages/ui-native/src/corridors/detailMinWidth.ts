/** (T1411, review of #656) A detail's picture's least width in the save window: its name ("Standard", "Close-up") whole on
 *  one line at the largest text (`LABEL_SCALE`), with the picture's border and inner padding (T1201's rule: the control
 *  grows before its label is cut). */
import { SPACE } from "../theme";
import { LABEL_SCALE, labelMinWidth, TYPE } from "../type";

export const detailMinWidth = (name: string): number => labelMinWidth(name, TYPE.bodyStrong, LABEL_SCALE, 2 * (2 + 3 + SPACE.s1));
