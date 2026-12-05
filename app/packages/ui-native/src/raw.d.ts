/** Vite's `?raw` import: a file's text (T1419: the page-scroll test reads page sources). */
declare module "*?raw" {
  const text: string;
  export default text;
}
