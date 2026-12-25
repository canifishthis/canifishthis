/** (T1910) Is it the file it is named? A sign-in page of a public wifi answers 200 too: "%PDF", or a WebP's "RIFF". */
export function isChartFile(name: string, b: Uint8Array): boolean {
  const head = String.fromCharCode(...b.subarray(0, 4));
  return head === (name.endsWith(".pdf") ? "%PDF" : "RIFF");
}
