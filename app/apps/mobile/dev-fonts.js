/**
 * (T1523) THE WEB FONTS IN THE DEV SERVER. The web app draws its faces from `/assets/fonts/<Face>.<sha12>.woff2`
 * (`fonts.web.ts`). An export carries those files (`tools/web-shell.mjs` `shellFonts`), but Metro answers `/assets/...`
 * itself (its asset route) and found no file, so `expo start --web` returned 404 for every face and the page fell back to
 * the system serif face: every web picture from `scripts/app-dev.sh` was drawn in the wrong face.
 *
 * This middleware answers exactly the paths `webFonts.generated.ts` names, from `tools/seo/fonts/` (the file `fonts.json`
 * records, checked by sha256), before Metro's own route. Every other path goes on to Metro. Plain CommonJS: Metro's
 * config is loaded by Node before any TypeScript exists. Dev server only; an export never runs it.
 */
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const PREFIX = "/assets/fonts/";
const FONT_DIR = path.resolve(__dirname, "../../tools/seo/fonts");

/** `{ "/assets/fonts/<Face>.<sha12>.woff2": <face> }` from the committed `fonts.json` (the same paths `servedPath` makes). */
function fontRoutes(dir = FONT_DIR) {
  const record = JSON.parse(readFileSync(path.join(dir, "fonts.json"), "utf8"));
  return Object.fromEntries(Object.entries(record).map(([face, made]) =>
    [`${PREFIX}${face}.${made.woff2_sha256.slice(0, 12)}.woff2`, { face, sha: made.woff2_sha256 }]));
}

/** Connect-style middleware: serves a named face, passes everything else on. */
function fontMiddleware(dir = FONT_DIR) {
  const routes = fontRoutes(dir);
  return (req, res, next) => {
    const url = (req.url || "").split("?")[0];
    const hit = routes[url];
    if (!hit) return next();
    const body = readFileSync(path.join(dir, `${hit.face}.woff2`));
    if (createHash("sha256").update(body).digest("hex") !== hit.sha) {
      res.statusCode = 500;
      res.end(`dev-fonts: ${hit.face}.woff2 is not the file fonts.json records (rerun node tools/emit-web-fonts.mjs)`);
      return;
    }
    res.setHeader("Content-Type", "font/woff2");
    res.setHeader("Cache-Control", "no-cache");
    res.end(body);
  };
}

/** Metro's `server.enhanceMiddleware`: fonts first, then Metro. */
function enhanceWithFonts(previous) {
  const fonts = fontMiddleware();
  return (middleware, server) => {
    const inner = previous ? previous(middleware, server) : middleware;
    return (req, res, next) => fonts(req, res, () => inner(req, res, next));
  };
}

module.exports = { PREFIX, fontRoutes, fontMiddleware, enhanceWithFonts };
