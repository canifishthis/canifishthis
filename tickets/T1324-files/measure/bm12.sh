#!/bin/bash
# Experimental basemap: z0-11 as today, z12 rebuilt from today's z13 content at the same ground precision.
set -euo pipefail
B=/Users/dawson.horvath/dev/personal/canifishthis/data/generated/tiles/basemap.pmtiles
S=${SCRATCH:?set SCRATCH to a scratch folder}
cd $S; mkdir -p bm; rm -f bm/*.mbtiles
for spec in roads:13 boundaries:13 places:13 water:12 earth:12 landuse:11; do
  L=${spec%%:*}; D=${spec##*:}
  tippecanoe-decode -c -Z13 -z13 -l $L $B | sed -E "s/\"tippecanoe\": \{ [^}]* \}, //" | tippecanoe -o bm/$L.mbtiles -Z12 -z12 --full-detail=$D --low-detail=$D \
    --no-line-simplification --no-tiny-polygon-reduction --no-feature-limit --no-tile-size-limit -l $L --quiet
  echo "$L done"
done
tile-join -f -o bm/low.mbtiles -Z0 -z11 $B
tile-join -f -o $S/basemap-z12.pmtiles bm/low.mbtiles bm/roads.mbtiles bm/boundaries.mbtiles bm/places.mbtiles bm/water.mbtiles bm/earth.mbtiles bm/landuse.mbtiles
ls -l $S/basemap-z12.pmtiles
