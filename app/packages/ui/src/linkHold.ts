/**
 * (T2090) A TAPPED LINK OR ALERT IS OPENING. It comes with a return from the background, and that return is where a downloaded update restarts
 * the app: the restart came back to the water that was open before, and the link was lost. So the return asks here too, beside `draftOpen`.
 * A return that brought a tap (`tapsArrived` moved) does not restart, nor does one while a link is still being read or waits for Try again
 * (`linkOpening`). The next return does.
 */
let taps = 0;
const reading = new Set<object>();

/** A tap that opens something has come: a link, or an alert. */
export const tapArrived = (): void => { taps += 1; };
/** How many have come, for a reader that compares two moments. */
export const tapsArrived = (): number => taps;

/** A link has come and is read from now on, until the answer is called: it opened, it cannot open, or it was let go. */
export function holdLink(): () => void {
  const link = {};
  tapArrived();
  reading.add(link);
  return () => { reading.delete(link); };
}
/** Is a link being read, or waiting for its Try again? */
export const linkOpening = (): boolean => reading.size > 0;
