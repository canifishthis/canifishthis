#!/bin/bash
# T1589 side build (scratch only): atlas z0-10 as today, z11 rebuilt from today's z12 tiles (children merged), 4096 grid.
set -euo pipefail
A=/Users/dawson.horvath/dev/personal/canifishthis/data/generated/tiles/atlas.pmtiles
S=/private/tmp/claude-502/s/933146254675/scratchpad/a4
cd $S; rm -rf mb; mkdir -p mb/l
layers="depth_band depth_contour eco_reserve indigenous_land lake lake_label mu no_access not_fishing_water obstacle parcel park park_label sign_zone stream stream_name tidal_water tidal_water_label under_lake watershed wetland wma"
one() { L=$1
  tippecanoe-decode -c -Z12 -z12 -l $L $A | sed -E 's/"tippecanoe": \{ [^}]* \}, //' | tippecanoe -o mb/l/$L.mbtiles -Z11 -z11 --full-detail=12 --low-detail=12 \
    --no-line-simplification --no-tiny-polygon-reduction --no-feature-limit --no-tile-size-limit -l $L --force --quiet
  echo "$L done $(date +%T)"; }
export -f one; export A
echo $layers | tr ' ' '\n' | xargs -P 4 -I{} bash -c 'one {}'
tile-join -f -o mb/low.mbtiles -Z4 -z10 $A
tile-join -f -o mb/keep11.mbtiles -Z11 -z11 -l region -l basin -l lake_name $A
tile-join -f -o mb/joined.mbtiles mb/low.mbtiles mb/keep11.mbtiles mb/l/*.mbtiles
ls -l mb/joined.mbtiles
