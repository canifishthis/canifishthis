// T1588 speed lane (scratch): per-tile decode time, today's gzip vs deflate + preset dictionary vs zstd-19 + 32 KB dictionary.
// usage: bench <prefix> <reps>   reads <prefix>.{raw,gz,zst,dfl,zdict,ddict}; prints "fmt idx rawlen clen ns_per_decode"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <time.h>
#include <zlib.h>
#include "zstd.h"
typedef struct { uint8_t *buf; size_t n; uint32_t cnt; } File;
static File rd(const char *p, const char *ext) {
  char path[1024]; snprintf(path, sizeof path, "%s.%s", p, ext);
  FILE *f = fopen(path, "rb"); if (!f) { perror(path); exit(2); }
  fseek(f, 0, SEEK_END); long n = ftell(f); fseek(f, 0, SEEK_SET);
  File r = { malloc(n), (size_t)n, 0 }; if (fread(r.buf, 1, n, f) != (size_t)n) exit(3); fclose(f);
  if (strcmp(ext, "zdict") && strcmp(ext, "ddict")) memcpy(&r.cnt, r.buf, 4);
  return r;
}
static void ent(File *f, uint32_t i, uint8_t **p, uint32_t *len) { uint32_t o, l; memcpy(&o, f->buf + 4 + 8 * i, 4); memcpy(&l, f->buf + 8 + 8 * i, 4); *p = f->buf + o; *len = l; }
static double now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1e9 + t.tv_nsec; }
static File DD;
static size_t dec_gz(const uint8_t *s, uint32_t sl, uint8_t *d, size_t dl) {
  z_stream z; memset(&z, 0, sizeof z); inflateInit2(&z, 31);
  z.next_in = (Bytef *)s; z.avail_in = sl; z.next_out = d; z.avail_out = dl;
  int r = inflate(&z, Z_FINISH); size_t n = z.total_out; inflateEnd(&z); return r == Z_STREAM_END ? n : 0; }
static size_t dec_dfl(const uint8_t *s, uint32_t sl, uint8_t *d, size_t dl) {
  z_stream z; memset(&z, 0, sizeof z); inflateInit2(&z, 15);
  z.next_in = (Bytef *)s; z.avail_in = sl; z.next_out = d; z.avail_out = dl;
  int r = inflate(&z, Z_FINISH);
  if (r == Z_NEED_DICT) { inflateSetDictionary(&z, DD.buf, DD.n); r = inflate(&z, Z_FINISH); }
  size_t n = z.total_out; inflateEnd(&z); return r == Z_STREAM_END ? n : 0; }
static ZSTD_DCtx *dctx; static ZSTD_DDict *ddict;
static size_t dec_zst(const uint8_t *s, uint32_t sl, uint8_t *d, size_t dl) {
  size_t r = ZSTD_decompress_usingDDict(dctx, d, dl, s, sl, ddict); return ZSTD_isError(r) ? 0 : r; }
int main(int argc, char **argv) {
  const char *p = argv[1]; int reps = atoi(argv[2]);
  File raw = rd(p, "raw"), gz = rd(p, "gz"), zs = rd(p, "zst"), df = rd(p, "dfl"), zd = rd(p, "zdict"); DD = rd(p, "ddict");
  dctx = ZSTD_createDCtx(); ddict = ZSTD_createDDict(zd.buf, zd.n);
  size_t cap = 4 << 20; uint8_t *out = malloc(cap);
  struct { const char *name; File *f; size_t (*fn)(const uint8_t *, uint32_t, uint8_t *, size_t); } F[] = {
    { "gzip", &gz, dec_gz }, { "deflate_dict", &df, dec_dfl }, { "zstd_dict", &zs, dec_zst } };
  int bad = 0;
  for (int k = 0; k < 3; k++) for (uint32_t i = 0; i < raw.cnt; i++) {
    uint8_t *rp, *cp; uint32_t rl, cl; ent(&raw, i, &rp, &rl); ent(F[k].f, i, &cp, &cl);
    size_t n = F[k].fn(cp, cl, out, cap); if (n != rl || memcmp(out, rp, rl)) { bad++; } }
  fprintf(stderr, "verify: %d mismatches of %u x 3\n", bad, raw.cnt);
  for (int pass = 0; pass < 2; pass++)      // pass 0 warms caches; pass 1 prints
  for (uint32_t i = 0; i < raw.cnt; i++) for (int k = 0; k < 3; k++) {
    uint8_t *cp; uint32_t cl, rl; uint8_t *rp; ent(F[k].f, i, &cp, &cl); ent(&raw, i, &rp, &rl);
    double t0 = now(); for (int r = 0; r < reps; r++) F[k].fn(cp, cl, out, cap); double t1 = now();
    if (pass) printf("%s %u %u %u %.0f\n", F[k].name, i, rl, cl, (t1 - t0) / reps); }
  return bad ? 1 : 0; }
