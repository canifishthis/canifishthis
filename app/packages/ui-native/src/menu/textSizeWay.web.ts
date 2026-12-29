/** (T2144, AGENTS 34a) A browser cannot open the phone's settings; the row that would ask is a phone's (`MORE_WHERE.settings.textSize`). */
import { openAppSettings } from "../openLink";

export const openTextSize = (): Promise<void> => openAppSettings();
