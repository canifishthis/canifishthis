# Regs audit: Region 5 (Cariboo)

Read-only audit. What the app shows (staging release, the `regs-5` file) against the synopsis
(`data/source/bc_copyright/fishing_synopsis.pdf`, Region 5 water pages, printed pp.43-47, PDF pp.49-53).
The synopsis is read first; the app is checked against it. Unsure counts as ✗. Nothing under `data/` changes.

Status: synopsis side read (all waters, pp.43-47, tributary and stocked marks from the page images).
The app side is blocked: this cloud session's network refuses `data-staging.canifishthis.ca`, so the
staging manifest and `regs-5` file cannot be fetched yet.

## Findings

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
