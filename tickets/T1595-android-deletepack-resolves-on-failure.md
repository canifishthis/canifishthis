# T1595 — Android Remove can drop the row while the area stays on disk (rnmapbox deletePack resolves on failure)

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1595 | Android `deletePack` resolves even when `removeTileRegion` failed: the row goes, the region stays on disk | OPEN | (none) | patch `deletePack` to resolve only on a value and reject (named) on an error; unit test of the saver's path already exists (T1581: a failed remove keeps the row) |

Source: the second Opus review of T1581 (#947, 2026-12-15), confirmed in the code.

rnmapbox 10.3.19, `android/.../modules/RNMBXOfflineModule.kt` `deletePack`:

```kotlin
tileStore.removeTileRegion(name, object: TileRegionCallback {
    override fun run(expected: Expected<TileRegionError, TileRegion>) {
        expected.value.also {
            tileRegionPacks[name]!!.state = TileRegionPackState.INVALID
            promise.resolve(null);
        } ?: run {
            promise.reject("deletePack", expected.error?.message ?: "n/a")
        }
```

`expected.value.also { … }` runs its block whether the value is there or not (`also`, not `?.also`), so on an error the
promise resolves first and the reject after it is ignored. The saver (`saver.ts` `drop`) then removes the row and frees,
while the region and its pictures stay in `files/.mapbox/tile_store/`, listed nowhere on screen. Not hit in any T1581 run.

## Work
1. In the rnmapbox patch: `expected.value?.also { … } ?: run { reject }` (resolve only on a value), the reject named.
2. W46: the saver already reports a failed remove and keeps the row (T1581 test "a remove that fails frees nothing").
3. Deletes user data: W69 review as T1581.
