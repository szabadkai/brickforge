# BrickForge — Print Bricks That Clutch

A browser-based, local-first **3D-printable LEGO®-compatible brick & set generator** inspired by [Bricklo](https://bricklo.app/), with native **Rebrickable CSV import**, **13-zone clutch-power fit compensation**, **watertight manifold B-Rep mesh synthesis**, and ready-to-slice **Bambu Studio / OrcaSlicer / PrusaSlicer `.3mf`** & **`.zip` STL bundle** exports.

**Live App:** https://szabadkai.github.io/brickforge/

## Features

- **Rebrickable CSV to Printable Files:** Drop any Rebrickable Parts CSV (`Part,Color,Quantity,Is Spare`), `inventory_parts.csv`, custom named CSV, or BrickLink XML. Resolves 134+ official mold IDs, strips printed/patterned suffixes to base molds, parametrically synthesizes named sizes, maps 90+ Rebrickable colors, excludes spares by default, and exports skipped specialty/minifig parts to `skipped_parts_rebrickable.csv`.
- **13 Per-Feature Fit Compensation Settings:** Independently tune studs, underside tubes, inner/outer walls, tube bores, Technic axles, axle holes, pins, pin holes, bars, clips, stud chamfer, and cylinder resolution, plus print scaling from **50% to 1000%**, shareable Fit Codes (`BF1-...`), live Clutch Cross-Section physics preview, and a 1-print 5-zone Calibration Strip (`CAL-5`).
- **100% Watertight Manifold Geometry:** Analytical B-Rep stitching verified by automated topological half-edge & signed-volume tests (`0` boundary edges, `0` non-manifold edges).
- **2D Build Plate Packing & 3D PEI Bed Preview:** Packs parts onto color-sorted build plates across 32 printer presets (Bambu Lab, Prusa, Creality, Elegoo, Anycubic, Qidi, Voron, Flashforge, Sovol, SLA), with Filament Shelf spool mapping and a *Print only missing pieces* mode.
- **STL Refit:** Upload any third-party brick `.stl`, auto-detect fit zones, apply normal-based tolerance compensation, and re-export.

## Development

```bash
npm install
npm run dev      # Start local dev server
npm test         # Run manifold geometry, CSV, packer & 3MF/ZIP export tests
npm run build    # Type-check & build production bundle into dist/
```

## Recommended FDM Slicer Settings (0.4 mm Nozzle)

- **Layer height:** `0.20 mm` (`0.16 mm` for slopes & Technic)
- **Wall loops:** `3` (ensures solid `1.5 mm` walls)
- **Wall generator:** `Arachne`
- **Elephant foot compensation:** `0.10 – 0.15 mm`
- **Supports:** None (all parts oriented studs-up / beams flat)

---

*Disclaimer: BrickForge is an independent open-source tool for personal, non-commercial use and is not affiliated with, endorsed by, or sponsored by the LEGO Group.*
