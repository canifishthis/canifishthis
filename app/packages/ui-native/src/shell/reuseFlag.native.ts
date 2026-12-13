/** (T1506, trial) the phone's switch: the build's `EXPO_PUBLIC_T1506_REUSE=1`, read once. Off unless set. See `reuseFlag.d.ts`. */
export const FACTS_REUSE: boolean = process.env.EXPO_PUBLIC_T1506_REUSE === "1";
export const FACTS_DEBUG: boolean = process.env.EXPO_PUBLIC_T1506_DEBUG === "1";
