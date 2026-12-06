---
name: office-web-export
description: Export or update the AI Agent Land Development office model from Blender for the /office page (glTF + Meshopt + WebP, three.js). Use for any change to office.blend, the robots, lighting, or the GLB the app serves.
---

# Office web export (Blender → /office)

The `/office` page (src/features/office) loads one GLB and relies on a fixed contract.
Breaking it silently breaks robot picking, status discs and animation.

## Contract (must hold after every export)
- Robots are nodes `Agent01` … `Agent22` (two-digit). Node N = catalog agent N.
- 44 animation clips: `AgentXX_Anim` (bones) + `AgentXX_Root` (root motion), all the same length,
  phase offsets baked in. The app plays all of them together, looping.
- Roof sign nodes `RoofSignPanel` / `RoofSignText`, text exactly "AI Agent Land Development", not mirrored.
- Lights: punctual lights exported (KHR_lights_punctual). The app adds only a low hemisphere + key
  (`OFFICE_LIGHTING` in office.config.ts) — light the scene in Blender, not in code.
- Web GLB under 10 MB; Workers static-asset limit is 25 MiB.

## Export
1. Blender glTF exporter: format GLB, +Y up, apply modifiers, include punctual lights,
   animations = "Actions" with all 44 kept, no "Always sample" unless needed.
2. Compress: `npx gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp`
   (pin the gltf-transform version you use and note it in the PR). Do not use Draco — the app
   registers the Meshopt decoder only.
3. Hash and name: `sha256sum out.glb`, name it `office-web-<first8>.glb`, put it in `public/assets/office/`,
   delete the old one, and update `OFFICE_MODEL.url`, `sha256`, `bytes` in
   `src/features/office/office.config.ts` (a unit test checks url ↔ sha prefix).

## Verify before committing
- Node check: `node -e` read the GLB JSON chunk; assert Agent01–22, RoofSignText, 44 animations,
  `EXT_meshopt_compression` in extensionsUsed.
- `npm run build && npm run preview:cf`, open `/office`: model loads, walkers move, sign readable,
  status discs sit on the floor under each robot, zero console errors, phone + desktop.
- Keep the previous .blend and GLB as backups; never overwrite the only good copy.

Related project skills: asset-optimization, lod-pipeline (phone "lite" model), lighting, archviz,
qa-review, set-dressing, export-pipeline (generic; this skill wins for the office).
