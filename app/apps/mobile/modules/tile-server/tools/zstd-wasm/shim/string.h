#pragma once
#include <stddef.h>
static inline int memcmp(const void*a,const void*b,size_t n){const unsigned char*x=a,*y=b;while(n--){if(*x!=*y)return *x-*y;x++;y++;}return 0;}
#define memcpy(d,s,n) __builtin_memcpy((d),(s),(n))
#define memmove(d,s,n) __builtin_memmove((d),(s),(n))
#define memset(d,v,n) __builtin_memset((d),(v),(n))
