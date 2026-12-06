# Blender tooling for the office

## Project skills (`.claude/skills/`)
Seven skills from [arjun988/blender-skills](https://github.com/arjun988/blender-skills) v1.3.0 (MIT,
`LICENSE-blender-skills`), reviewed 2026-12-05 — Markdown only, no scripts or network calls:
asset-optimization, lod-pipeline, lighting, archviz, export-pipeline, qa-review, set-dressing, plus their
shared `references/`. The rest of the 94 (game genres, art styles) were left out to avoid noisy triggering.
`office-web-export` is ours and fills the pack's gap (glTF/Meshopt/three.js and the office contract).

## Blender MCP (`.mcp.json`)
Runs `blender-mcp==2.0.0` (pinned — the upstream config installs whatever is newest). Blender must be
running with the BlenderMCP add-on connected on localhost:9876. The add-on lets the agent run arbitrary
Python inside Blender by design: only connect it to scenes you have backed up.

## BlenderGIS (not installed here — GPL-3.0, keep it out of this repo)
Useful for 3D parcel/terrain views and placing the office on a real site.
Safe setup:
1. **TLS fix (required).** `__init__.py` lines 131–134 disable HTTPS certificate checks for the whole Blender
   Python process unless `PYTHONHTTPSVERIFY` is set. Launch Blender with `PYTHONHTTPSVERIFY=1`
   (Windows: `setx PYTHONHTTPSVERIFY 1`, then restart Blender), or delete those four lines in your copy.
2. **Basemaps.** Use OpenStreetMap or public-domain imagery only. Do not use the Google or Bing sources
   (the Google one spoofs a referer; both breach the providers' terms for business use).
3. **Elevation.** For Pennsylvania parcels prefer USGS 3DEP 1 m lidar (import the GeoTIFF) over the
   built-in 30 m SRTM. OpenTopography needs a free API key; keep it in Blender preferences, never in git.
