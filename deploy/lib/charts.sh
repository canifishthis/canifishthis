# The depth charts' files (T1910), `charts/` in a data bucket: which goes up how. Sourced by deploy/{staging,prod}/charts.sh.
# They are no part of a release: no manifest names them, both releases' clears leave them alone. The index goes LAST, so it
# never names a file that is not there. A file keeps its name when it is made again: 7 days in a browser's cache, never "immutable";
# a region's pack is checked against the index's sha256, so a cached old one would be refused: it is asked for again each time.
CHART_FOLDERS="pdf:application/pdf map:image/webp far:image/webp thumb:image/webp lake:image/webp region:"

# charts_copy <from> <to> [rclone flags…]: <from> and <to> each hold (or will hold) index.json and the folders above
charts_copy() {
  local from=$1 to=$2 f dir type keep; shift 2
  for f in $CHART_FOLDERS; do
    dir=${f%%:*}; type=${f#*:}
    keep="public, max-age=604800"; [[ $dir != region ]] || keep=no-cache
    rclone copy "$from/$dir" "$to/$dir" --s3-no-check-bucket --checksum --transfers 16 \
      --header-upload "Cache-Control: $keep" ${type:+--header-upload "Content-Type: $type"} "$@"
  done
  rclone copyto "$from/index.json" "$to/index.json" --s3-no-check-bucket --checksum \
    --header-upload "Cache-Control: no-cache" --header-upload "Content-Type: application/json" "$@"
}
