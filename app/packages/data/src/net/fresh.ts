/**
 * (T2129) "NO KEPT COPY" SAID SO THE PHONE HEARS IT. A read that must not be answered from a kept copy asks with `cache: "no-store"`; the browser
 * obeys, the phone's fetch (Expo) drops the option, and the phone's own HTTP cache then answers for the 5 minutes our server allows. So a new
 * closure was in the list while the file that places it on its river came back old, for up to an hour. The same wish as a request header is
 * heard by both phones' caches. Phones only: in a browser the header would make it ask the server for permission first (CORS).
 */
export function freshFetch(inner: typeof fetch): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.cache !== "no-store") return inner(input, init);
    const h = new Headers(init.headers);
    if (!h.has("cache-control")) h.set("Cache-Control", "no-cache");
    return inner(input, { ...init, headers: h });
  }) as typeof fetch;
}
