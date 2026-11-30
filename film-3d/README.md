# Omniscia hardware film (3D)

The team's real SolidWorks assembly (Omniscia Handheld v1 STEP) shown in WebGL. Scroll to take it apart, tour each layer, and watch it rebuilt in the order the macro assembled it. Press Play (or Space) and it runs by itself in about 60 seconds.

- Run: open `dist/omniscia-3d.html` (one file, model included, works offline).
- Words: `src/content.js`. Camera, beats and materials: `src/main.js`. Look: `<style>` in `index.html`.
- Rebuild: `npm install && node build.mjs`.
- Model pipeline (in `tools/`, needs `pip install cadquery-ocp trimesh`):
  1. `python3 tools/parts.py "Omniscia Handheld v1.STEP" parts.glb` exports each assembly component as its own named mesh, in mm.
  2. `python3 tools/colorize.py parts.glb assets/omniscia_v1.glb` colours them to match the SolidWorks renders.
  Re-run both after a CAD change, then rebuild.

CAD concept, not a tested sensing device.
