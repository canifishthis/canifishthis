// PRODUCTION feeds worker PLACEHOLDER (T404 prep, owner 2026-11-05): the name exists so its secrets can be set ahead of
// the prod switch. No bindings, no crons, no feed code: every request answers 503. T404 replaces it with
// app/workers/feeds (a production wrangler config), keeping the secrets.
// (T1478) and no crawler indexes it: /robots.txt disallows all, every answer says noindex, nofollow.
export default {
  async fetch(request) {
    const noindex = { "X-Robots-Tag": "noindex, nofollow" };
    if (new URL(request.url).pathname === "/robots.txt")
      return new Response("User-agent: *\nDisallow: /\n", { status: 200, headers: { ...noindex, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
    return new Response("feeds (production) is not live yet\n", { status: 503, headers: { ...noindex, "Cache-Control": "no-store" } });
  },
};
