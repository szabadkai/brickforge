import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { PART_CATALOG } from '../../data/catalog';
import { DEFAULT_FIT_SETTINGS, encodeFitCode, decodeFitCode } from '../../data/fitProfiles';
import { PRINTER_PRESETS } from '../../data/printers';
import { DEFAULT_FILAMENT_SHELF } from '../../data/colors';
import { generateBrickMesh } from '../brickGenerator';
import {
  exportBinarySTL,
  exportSinglePart3MF,
  exportPlates3MF,
  exportProjectZip,
} from '../exporters';
import { parseRebrickableCsv, SAMPLE_REBRICKABLE_CSVS } from '../rebrickableCsv';
import { packBuildQueue, DEFAULT_PACKING_OPTIONS } from '../platePacker';
import { parseStlForRefit, applyStlRefit, DEFAULT_REFIT_SETTINGS } from '../stlRefit';

describe('Watertight Manifold Brick Geometry Engine', () => {
  it('generates 100% manifold, positive-volume meshes for EVERY part in the catalog', () => {
    const failures: string[] = [];

    for (const part of PART_CATALOG) {
      const mesh = generateBrickMesh(part, DEFAULT_FIT_SETTINGS, 100);
      if (
        !mesh.stats.isManifold ||
        mesh.stats.boundaryEdges !== 0 ||
        mesh.stats.nonManifoldEdges !== 0 ||
        mesh.stats.volumeCm3 <= 0 ||
        mesh.stats.triangles === 0
      ) {
        failures.push(
          `${part.id} (${part.name}, family=${part.family}): manifold=${mesh.stats.isManifold}, boundary=${mesh.stats.boundaryEdges}, nonManifold=${mesh.stats.nonManifoldEdges}, vol=${mesh.stats.volumeCm3.toFixed(4)}`
        );
      }
    }

    expect(failures).toEqual([]);
  });

  it('matches real LEGO 3001 Brick 2x4 dimensions and applies fit compensation accurately', () => {
    const brick2x4 = PART_CATALOG.find((p) => p.id === '3001')!;
    const nominal = generateBrickMesh(
      brick2x4,
      { ...DEFAULT_FIT_SETTINGS, studs: 0, outerWalls: 0, innerWalls: 0, tubes: 0 },
      100
    );
    // Nominal 2x4 brick: 15.80 x 31.80 x (9.60 + 1.70 = 11.30) mm
    expect(nominal.stats.sizeX).toBeCloseTo(15.8, 2);
    expect(nominal.stats.sizeY).toBeCloseTo(31.8, 2);
    expect(nominal.stats.sizeZ).toBeCloseTo(11.3, 2);
    expect(nominal.stats.isManifold).toBe(true);

    // Default Bricklo-tuned fit: outerWalls = -0.05 -> 15.75 x 31.75 mm
    const tuned = generateBrickMesh(brick2x4, DEFAULT_FIT_SETTINGS, 100);
    expect(tuned.stats.sizeX).toBeCloseTo(15.75, 2);
    expect(tuned.stats.sizeY).toBeCloseTo(31.75, 2);
    expect(tuned.stats.filamentGrams).toBeGreaterThan(2.0);
    expect(tuned.stats.filamentGrams).toBeLessThan(4.5);
    expect(tuned.stats.zonesPresent).toContain('studs');
    expect(tuned.stats.zonesPresent).toContain('outerWalls');
    expect(tuned.stats.zonesPresent).toContain('innerWalls');
    expect(tuned.stats.zonesPresent).toContain('tubes');
  });

  it('supports print scaling up to 300% while staying watertight', () => {
    const brick = PART_CATALOG.find((p) => p.id === '3001')!;
    const giant = generateBrickMesh(brick, DEFAULT_FIT_SETTINGS, 300);
    expect(giant.stats.isManifold).toBe(true);
    expect(giant.stats.sizeY).toBeGreaterThan(95);
    expect(giant.stats.sizeZ).toBeGreaterThan(33);
  });

  it('encodes and decodes shareable Fit Codes losslessly', () => {
    const code = encodeFitCode(DEFAULT_FIT_SETTINGS);
    expect(code.startsWith('BF1-')).toBe(true);
    const decoded = decodeFitCode(code);
    expect(decoded).not.toBeNull();
    expect(decoded?.studs).toBeCloseTo(DEFAULT_FIT_SETTINGS.studs, 3);
    expect(decoded?.tubes).toBeCloseTo(DEFAULT_FIT_SETTINGS.tubes, 3);
    expect(decoded?.axleHoles).toBeCloseTo(DEFAULT_FIT_SETTINGS.axleHoles, 3);
  });
});

describe('Rebrickable CSV Import & Resolution', () => {
  it('parses standard Rebrickable Part,Color,Quantity,Is Spare CSV and excludes spares by default', () => {
    const sample = SAMPLE_REBRICKABLE_CSVS[0];
    const noSpares = parseRebrickableCsv(sample.csv, sample.filename, false);
    const withSpares = parseRebrickableCsv(sample.csv, sample.filename, true);

    expect(noSpares.detectedFormat).toBe('rebrickable-csv');
    expect(noSpares.matchedPartsCount).toBeGreaterThan(15);
    expect(noSpares.unsupportedPartsCount).toBe(0);
    expect(noSpares.sparePieceCount).toBe(3);
    expect(withSpares.matchedPieceCount).toBe(noSpares.matchedPieceCount + 3);

    // Printed tile 3069bpr0042 should map automatically to base mold 3069b
    const printedRow = noSpares.rows.find((r) => r.rawPartNum === '3069bpr0042');
    expect(printedRow).toBeDefined();
    expect(printedRow?.matchKind).toBe('baseMold');
    expect(printedRow?.spec?.family).toBe('tile');
  });

  it('parses Rebrickable inventory_parts.csv format and named CSVs with parametric synthesis + minifig exclusion', () => {
    const technic = parseRebrickableCsv(SAMPLE_REBRICKABLE_CSVS[1].csv, 'inv.csv', false);
    expect(technic.matchedPartsCount).toBeGreaterThan(10);
    expect(technic.unsupportedPartsCount).toBe(0);

    const cottage = parseRebrickableCsv(SAMPLE_REBRICKABLE_CSVS[2].csv, 'cottage.csv', false);
    // 99901 "Plate 3 x 5" should be auto-synthesized!
    const synthRow = cottage.rows.find((r) => r.rawPartNum === '99901');
    expect(synthRow?.matchKind).toBe('synthesized');
    expect(synthRow?.spec?.width).toBe(3);
    expect(synthRow?.spec?.length).toBe(5);
    expect(synthRow?.spec?.family).toBe('plate');

    // 973c22 Minifig Torso should be cleanly reported as unsupported
    const minifigRow = cottage.rows.find((r) => r.rawPartNum === '973c22');
    expect(minifigRow?.matchKind).toBe('unsupported');
    expect(minifigRow?.spec).toBeNull();
  });
});

describe('Plate Packing & STL / 3MF / ZIP Export Pipeline', () => {
  it('packs a Rebrickable CSV onto color-sorted build plates and exports valid 3MF & ZIP bundles', () => {
    const parsed = parseRebrickableCsv(SAMPLE_REBRICKABLE_CSVS[2].csv, 'cottage.csv', false);
    const queue = parsed.rows
      .filter((r) => r.spec && r.included)
      .map((r, i) => ({
        uid: `q_${i}`,
        spec: r.spec!,
        colorId: r.colorId,
        quantity: r.quantity,
        ownedQty: 0,
      }));

    const printer = PRINTER_PRESETS[0]; // Bambu Lab P1S 256x256
    const plates = packBuildQueue(
      queue,
      DEFAULT_FIT_SETTINGS,
      100,
      printer,
      DEFAULT_FILAMENT_SHELF,
      DEFAULT_PACKING_OPTIONS
    );
    expect(plates.length).toBeGreaterThan(1);
    const totalPlaced = plates.reduce((s, p) => s + p.parts.length, 0);
    expect(totalPlaced).toBe(parsed.matchedPieceCount);

    // Export combined 3MF and inspect its internal XML
    const bytes3mf = exportPlates3MF(plates, DEFAULT_FIT_SETTINGS, 100, printer, 'Cottage');
    const unzipped3mf = unzipSync(bytes3mf);
    expect(unzipped3mf['[Content_Types].xml']).toBeDefined();
    expect(unzipped3mf['_rels/.rels']).toBeDefined();
    expect(unzipped3mf['3D/3dmodel.model']).toBeDefined();
    expect(unzipped3mf['Metadata/model_settings.config']).toBeDefined();
    const modelXml = strFromU8(unzipped3mf['3D/3dmodel.model']);
    expect(modelXml).toContain('unit="millimeter"');
    expect(modelXml).toContain('<m:colorgroup');

    // Export full ZIP bundle with skipped_parts_rebrickable.csv
    const skipped = parsed.rows
      .filter((r) => !r.spec)
      .map((r) => ({
        partNum: r.rawPartNum,
        partName: r.rawPartName,
        colorId: r.colorId,
        colorName: r.colorName,
        quantity: r.quantity,
        reason: r.matchNote,
      }));

    const zipBytes = exportProjectZip(
      plates,
      DEFAULT_FIT_SETTINGS,
      100,
      printer,
      'Cottage',
      skipped
    );
    const unzippedBundle = unzipSync(zipBytes);
    expect(unzippedBundle['BOM.csv']).toBeDefined();
    expect(unzippedBundle['fit_profile.json']).toBeDefined();
    expect(unzippedBundle['skipped_parts_rebrickable.csv']).toBeDefined();
    expect(unzippedBundle['README_PRINT_GUIDE.txt']).toBeDefined();
    expect(Object.keys(unzippedBundle).some((k) => k.endsWith('.stl'))).toBe(true);
    expect(Object.keys(unzippedBundle).some((k) => k.startsWith('plates/plate_01'))).toBe(true);
  });

  it('round-trips a binary STL through the STL Refit normal-compensation engine cleanly', () => {
    const brick = PART_CATALOG.find((p) => p.id === '3001')!;
    const original = generateBrickMesh(
      brick,
      { ...DEFAULT_FIT_SETTINGS, studs: 0, outerWalls: 0, innerWalls: 0, tubes: 0 },
      100
    );
    const stlBytes = exportBinarySTL(original);
    expect(stlBytes.byteLength).toBe(84 + original.stats.triangles * 50);

    const parsed = parseStlForRefit(stlBytes.buffer as ArrayBuffer, '3001.stl');
    const refitted = applyStlRefit(parsed, DEFAULT_REFIT_SETTINGS);
    expect(refitted.stats.isManifold).toBe(true);
    expect(refitted.stats.zonesPresent).toContain('studs');
    expect(refitted.stats.zonesPresent).toContain('outerWalls');

    // Also test single-part 3MF export
    const single3mf = exportSinglePart3MF(original, brick, '#C91A09', 'Bright Red', DEFAULT_FIT_SETTINGS);
    expect(unzipSync(single3mf)['3D/3dmodel.model']).toBeDefined();
  });
});
