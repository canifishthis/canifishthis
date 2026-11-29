# shellcheck shell=bash
# (T1271) Write `<name>.js.br` (brotli, quality 11) beside every app script of an assembled site folder: the site worker
# (app/tools/seo/legacy.ts `script`) answers a browser that takes brotli with those stored bytes. Without it the edge
# compresses the script itself (zstd for a modern browser: ~20% larger than brotli 11 on the 1.1 MB entry bundle).
#   source deploy/lib/precompress-js.sh; precompress_js "site.sh" app/dist/staging-site
precompress_js() {
  local who=$1 O=$2 dir="$2/_expo/static/js/web" n=0 f
  [[ -d $dir ]] || { echo "$who: $dir is missing: no app scripts to compress" >&2; return 1; }
  for f in "$dir"/*.js; do
    [[ -e $f ]] || { echo "$who: $dir holds no script" >&2; return 1; }
    node -e '
const fs = require("fs"), z = require("zlib"), f = process.argv[1], raw = fs.readFileSync(f);
const br = z.brotliCompressSync(raw, { params: { [z.constants.BROTLI_PARAM_QUALITY]: 11, [z.constants.BROTLI_PARAM_LGWIN]: 24, [z.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
// read back: the stored bytes must decode to the script, byte for byte
if (!z.brotliDecompressSync(br).equals(raw)) { console.error("precompress-js: " + f + ".br does not decode to the script"); process.exit(1); }
fs.writeFileSync(f + ".br", br);
console.log("  " + f.replace(/^.*\//, "") + ": " + raw.length + " -> " + br.length + " (brotli 11)");' "$f" || return 1
    n=$((n + 1))
  done
  echo "$who: $n script(s) stored as brotli"
}
