// (T1445 spike) decode-only zstd + dictionary for the browser: zstd 1.5.7's decoder, freestanding, one DDict.
#define ZSTD_STATIC_LINKING_ONLY
#include "zstd.h"
#define EXPORT __attribute__((visibility("default")))
extern unsigned char __heap_base;
static unsigned char *brk;
static void *bump(size_t n) {
  if (!brk) brk = &__heap_base;
  brk = (unsigned char *)(((size_t)brk + 15) & ~(size_t)15);
  unsigned char *p = brk; brk += n;
  size_t need = ((size_t)brk + 65535) >> 16;
  size_t have = __builtin_wasm_memory_size(0);
  if (need > have && __builtin_wasm_memory_grow(0, need - have) == (size_t)-1) return 0;
  return p;
}
void *malloc(size_t n) { __builtin_trap(); return 0; }   // static contexts only: any malloc is a bug
void *calloc(size_t a, size_t b) { __builtin_trap(); return 0; }
void free(void *p) {}
static ZSTD_DCtx *dctx; static ZSTD_DDict *ddict;
EXPORT void *reserve(unsigned n) { return bump(n); }     // JS asks for in/out buffers (bump, never freed)
EXPORT int init_dict(const void *dict, unsigned len) {
  void *w = bump(ZSTD_estimateDDictSize(len, ZSTD_dlm_byCopy));
  void *c = bump(ZSTD_estimateDCtxSize());
  if (!w || !c) return -1;
  ddict = (ZSTD_DDict *)ZSTD_initStaticDDict(w, ZSTD_estimateDDictSize(len, ZSTD_dlm_byCopy), dict, len, ZSTD_dlm_byCopy, ZSTD_dct_auto);
  dctx = ZSTD_initStaticDCtx(c, ZSTD_estimateDCtxSize());
  return ddict && dctx ? (int)ZSTD_getDictID_fromDDict(ddict) : -2;
}
EXPORT long content_size(const void *src, unsigned n) { return (long)ZSTD_getFrameContentSize(src, n); }
EXPORT long decode(void *dst, unsigned cap, const void *src, unsigned n) {
  size_t r = ZSTD_decompress_usingDDict(dctx, dst, cap, src, n, ddict);
  return ZSTD_isError(r) ? -(long)ZSTD_getErrorCode(r) : (long)r;
}
