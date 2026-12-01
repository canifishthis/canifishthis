"""The GENERATORS (AGENTS 40): a value on both sides of the Python/TypeScript boundary is written from its one Python
source, never typed twice.

    python -m pipeline.tools.emit            # write every generated file
    python -m pipeline.tools.emit --check    # fail if any is stale or hand-edited (CI, pnpm check, test-full.sh)

    gauge_policy   app/packages/core/src/gauge-policy.generated.{ts,json}   (the gauge consume/feed policy)
    calendar       app/packages/core/src/calendar.generated.{ts,json} + the reference page's JS (`calendar_spec`)
    pack           app/packages/data/src/pack.generated.ts                  (the release contract)
                   + app/packages/core/src/regsCell.generated.ts            (its `cell` columns, `CellIds`, for core)
    answers model  the answers schema + TypeScript (`pipeline.deliver.answers.model`, which owns its own emit)
    feed_formats   app/packages/core/src/feedFormats.generated.ts           (every live feed's format string, T556)
    dfo_vectors    app/workers/feeds/test/fixtures/dfo/python-vectors.generated.json  (what the Python reads on the saved DFO
                   pages — the feeds worker's test reproduces it, T556)
    closure_oracle app/workers/feeds/test/fixtures/dfo/closure-oracle.generated.json  (the live feed's closed-area pieces
                   on sample rows — the worker's T757 port reproduces it, T573)
    trout_vectors  app/fixtures/trout/trout-vectors.generated.json  (the trout table cells of the case waters, decoded from
                   the committed trout fixture release — the app's trout reader reproduces them, T810 V-py)
    gear_words     app/packages/core/src/gearWords.generated.ts            (what a terminal-attachment count is called: the
                   labels', the Gear tab's and the Methods tab's one noun, T1085)
    depth_fine     app/packages/core/src/depthFine.generated.ts            (the shallow lakes' colour steps and the
                   depth under which a lake takes them, T1296)
    water_facts    app/packages/core/src/waterFacts.generated.ts            (the water facts contract, T1332)
                   + app/fixtures/water-facts/                             (its one shared fixture: input -> the three
                   release files the encoder writes + the decoded values both sides must reach)
    notice         NOTICE + data/LICENSE-ODbL.md                            (the third-party notices, from the one source
                   registry `pipeline/common/sources.py`, T1333)
    sources        app/packages/core/src/sources.generated.ts             (the same registry for the app: licences,
                   publishers and the Sources and licences page's rows, T1333)
    access_vectors app/fixtures/access/                                 (T1357: the access tags of the case waters,
                   composed from input.json -> expected.json + access-tags.bin, both sides held to them)

Each still runs alone: `python -m pipeline.tools.emit.<name> [--check]`.
"""
