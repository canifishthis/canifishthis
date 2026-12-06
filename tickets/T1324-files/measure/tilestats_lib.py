"""Bytes per zoom and per layer of a pmtiles file (unique tile contents only).
usage: tilestats.py file.pmtiles out.json"""
import sys, gzip, json, hashlib, collections
from pmtiles.reader import Reader, MmapSource, all_tiles

def varint(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1
        r |= (c & 0x7F) << s; s += 7
        if c < 0x80: return r, i

def varint_(b,i): return varint(b,i)
def fields(b):
    i = 0
    while i < len(b):
        k, i = varint(b, i); f, w = k >> 3, k & 7
        if w == 2:
            n, i = varint(b, i); yield f, b[i:i + n]; i += n
        elif w == 0:
            v, i = varint(b, i); yield f, v
        elif w == 5: yield f, b[i:i+4]; i += 4
        elif w == 1: yield f, b[i:i+8]; i += 8
        else: raise ValueError(w)

