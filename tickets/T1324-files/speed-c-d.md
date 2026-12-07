# T1324 phone speed, C and D (Android), 2026-12-06

Android emulator (Mac GPU), SurfaceFlinger frame times, scratch look APK, variant picked by the look link. 2 interleaved
rounds x 5 spots, n=10 per cell, every sample reached a full render. Other heavy jobs shared the Mac: compare
variants within this table only. No iOS run (the Swift tile server is not changed yet).

 platform | zoom | variant | n | first full ms (med) | p50 ms | p95 ms | jank>20ms % | jank>50ms % 
---|---|---|---|---|---|---|---|---
 android | z11 | today | 10 | 639.0 | 16.7 | 21.6 | 8.4 | 0.6 
 android | z11 | b | 10 | 645.5 | 16.8 | 31.3 | 14.4 | 2.9 
 android | z11 | c | 10 | 413.0 | 16.7 | 20.6 | 6.0 | 0.5 
 android | z11 | d | 10 | 638.5 | 16.7 | 19.9 | 4.5 | 0.5 
 android | z13 | today | 10 | 677.5 | 16.8 | 28.1 | 13.0 | 1.9 
 android | z13 | b | 10 | 676.0 | 16.8 | 31.5 | 17.1 | 1.9 
 android | z13 | c | 10 | 650.0 | 16.7 | 20.3 | 5.8 | 0.3 
 android | z13 | d | 10 | 678.5 | 16.7 | 19.7 | 4.2 | 0.5 
 android | z16 | today | 10 | 377.5 | 16.8 | 33.6 | 12.7 | 2.4 
 android | z16 | b | 10 | 407.0 | 16.8 | 31.1 | 14.9 | 1.4 
 android | z16 | c | 10 | 373.0 | 16.7 | 20.4 | 5.8 | 0.0 
 android | z16 | d | 10 | 397.0 | 16.7 | 20.1 | 5.2 | 0.8 


Reading: C and D (raster forest) are the smoothest at every zoom: 4-6% of frame intervals over 20 ms, p95 ~20 ms;
today and B 8-17%, p95 28-34 ms. First full render is unchanged. B vs today differs from the earlier A/B run
(`speed-a-b.md`), so that gap is noise on this emulator.
