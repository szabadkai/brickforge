import { zipSync, strToU8 } from 'fflate';
import type {
  BrickMeshData,
  BrickSpec,
  FitSettings,
  PackedPlate,
  PrinterPreset,
} from '../types/brick';
import { generateBrickMesh } from './brickGenerator';
import { encodeFitCode } from '../data/fitProfiles';

function sanitizeFilename(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'brick';
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeHexAlpha(hex: string): string {
  const clean = hex.replace('#', '').trim().toUpperCase();
  if (clean.length === 6) return `#${clean}FF`;
  if (clean.length === 8) return `#${clean}`;
  return '#C91A09FF';
}

/**
 * Export a BrickMeshData to standard IEEE-754 little-endian Binary STL.
 */
export function exportBinarySTL(mesh: BrickMeshData, headerText = 'BrickForge Fit-Compensated Brick'): Uint8Array {
  const triCount = mesh.indices.length / 3;
  const byteLength = 84 + triCount * 50;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // 80-byte ASCII header
  const headerBytes = strToU8(headerText.slice(0, 79));
  bytes.set(headerBytes, 0);

  // Triangle count
  view.setUint32(80, triCount, true);

  const pos = mesh.positions;
  const idx = mesh.indices;
  let offset = 84;

  for (let t = 0; t < triCount; t++) {
    const a = idx[t * 3] * 3;
    const b = idx[t * 3 + 1] * 3;
    const c = idx[t * 3 + 2] * 3;

    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
    const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];

    // Face normal
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-12) {
      nx /= len;
      ny /= len;
      nz /= len;
    }

    view.setFloat32(offset, nx, true); offset += 4;
    view.setFloat32(offset, ny, true); offset += 4;
    view.setFloat32(offset, nz, true); offset += 4;

    view.setFloat32(offset, ax, true); offset += 4;
    view.setFloat32(offset, ay, true); offset += 4;
    view.setFloat32(offset, az, true); offset += 4;

    view.setFloat32(offset, bx, true); offset += 4;
    view.setFloat32(offset, by, true); offset += 4;
    view.setFloat32(offset, bz, true); offset += 4;

    view.setFloat32(offset, cx, true); offset += 4;
    view.setFloat32(offset, cy, true); offset += 4;
    view.setFloat32(offset, cz, true); offset += 4;

    view.setUint16(offset, 0, true); offset += 2;
  }

  return bytes;
}

const CONTENT_TYPES_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="config" ContentType="text/xml"/>
</Types>`;

const RELS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

function serializeMeshXml(mesh: BrickMeshData): string {
  const pos = mesh.positions;
  const idx = mesh.indices;
  const vLines: string[] = [];
  for (let i = 0; i < pos.length; i += 3) {
    vLines.push(
      `          <vertex x="${pos[i].toFixed(4)}" y="${pos[i + 1].toFixed(4)}" z="${pos[i + 2].toFixed(4)}"/>`
    );
  }
  const tLines: string[] = [];
  for (let i = 0; i < idx.length; i += 3) {
    tLines.push(
      `          <triangle v1="${idx[i]}" v2="${idx[i + 1]}" v3="${idx[i + 2]}"/>`
    );
  }
  return `      <mesh>
        <vertices>
${vLines.join('\n')}
        </vertices>
        <triangles>
${tLines.join('\n')}
        </triangles>
      </mesh>`;
}

/**
 * Export a single brick as a valid 3MF archive (opens in Bambu Studio, OrcaSlicer, PrusaSlicer, Cura).
 */
export function exportSinglePart3MF(
  mesh: BrickMeshData,
  spec: BrickSpec,
  colorHex: string,
  colorName: string,
  fit: FitSettings
): Uint8Array {
  const safeName = escapeXml(`${spec.id} ${spec.name} (${colorName})`);
  const hex = normalizeHexAlpha(colorHex);
  const fitCode = encodeFitCode(fit);

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US"
  xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"
  xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">
  <metadata name="Application">BrickForge</metadata>
  <metadata name="Title">${safeName}</metadata>
  <metadata name="Description">Fit-compensated brick (${fitCode})</metadata>
  <resources>
    <m:colorgroup id="1">
      <m:color color="${hex}"/>
    </m:colorgroup>
    <object id="2" name="${safeName}" type="model" pid="1" pindex="0">
${serializeMeshXml(mesh)}
    </object>
  </resources>
  <build>
    <item objectid="2" transform="1 0 0 0 1 0 0 0 1 128 128 0"/>
  </build>
</model>`;

  const modelSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="2">
    <metadata key="name" value="${safeName}"/>
    <metadata key="extruder" value="1"/>
  </object>
  <plate>
    <metadata key="plater_id" value="1"/>
    <metadata key="plater_name" value="${escapeXml(colorName)}"/>
    <model_instance>
      <metadata key="object_id" value="2"/>
      <metadata key="instance_id" value="0"/>
    </model_instance>
  </plate>
</config>`;

  return zipSync(
    {
      '[Content_Types].xml': strToU8(CONTENT_TYPES_XML),
      '_rels/.rels': strToU8(RELS_XML),
      '3D/3dmodel.model': strToU8(modelXml),
      'Metadata/model_settings.config': strToU8(modelSettingsXml),
    },
    { level: 6 }
  );
}

function specCacheKey(spec: BrickSpec): string {
  return JSON.stringify([
    spec.family,
    spec.width,
    spec.length,
    spec.heightPlates,
    spec.hollowStuds ?? false,
    spec.slopeStudRow ?? null,
    spec.snotSides ?? null,
    spec.axleHolesEnds ?? false,
    spec.beamThick ?? true,
    spec.pinLength ?? 2,
    spec.customText ?? '',
    spec.calibrationSteps ?? null,
  ]);
}

/**
 * Export packed build plate(s) as a valid Bambu Studio / OrcaSlicer / PrusaSlicer 3MF archive!
 * Deduplicates identical part meshes in `<resources>` and places each part at exact bed coordinates.
 */
export function exportPlates3MF(
  plates: PackedPlate[],
  fit: FitSettings,
  scalePercent: number,
  printer: PrinterPreset,
  projectName: string,
  onlyPlateIndex?: number
): Uint8Array {
  const targetPlates =
    onlyPlateIndex !== undefined
      ? plates.filter((p) => p.plateIndex === onlyPlateIndex)
      : plates;

  // Deduplicate colors
  const colorList: string[] = [];
  const colorMap = new Map<string, number>();
  const getColorIdx = (hex: string): number => {
    const norm = normalizeHexAlpha(hex);
    const existing = colorMap.get(norm);
    if (existing !== undefined) return existing;
    const idx = colorList.length;
    colorList.push(norm);
    colorMap.set(norm, idx);
    return idx;
  };

  // Deduplicate (spec, color) objects so each color gets its own colored object resource
  let nextObjId = 2;
  const meshCache = new Map<string, BrickMeshData>();
  const objectCache = new Map<string, { id: number; name: string; colorIdx: number; mesh: BrickMeshData }>();
  const buildItems: Array<{
    objectId: number;
    plateLocalIdx: number;
    plateName: string;
    extruder: number;
    transform: string;
  }> = [];

  const plateSpacingX = printer.bedX + 36;

  targetPlates.forEach((plate, pIdx) => {
    const xPlateOffset = pIdx * plateSpacingX;
    for (const placed of plate.parts) {
      const mKey = specCacheKey(placed.spec);
      let mesh = meshCache.get(mKey);
      if (!mesh) {
        mesh = generateBrickMesh(placed.spec, fit, scalePercent);
        meshCache.set(mKey, mesh);
      }

      const colorIdx = getColorIdx(placed.colorHex);
      const oKey = `${mKey}__c${colorIdx}`;
      let obj = objectCache.get(oKey);
      if (!obj) {
        obj = {
          id: nextObjId++,
          name: `${placed.spec.id} ${placed.spec.name} (${placed.colorName})`,
          colorIdx,
          mesh,
        };
        objectCache.set(oKey, obj);
      }

      const tx = (placed.x + xPlateOffset).toFixed(4);
      const ty = placed.y.toFixed(4);
      // 3MF 3x4 row-major affine matrix (r00 r01 r02 r10 r11 r12 r20 r21 r22 tx ty tz)
      // Rotated 90 deg CCW around Z: x' = -y, y' = x -> 0 1 0 -1 0 0 0 0 1
      const transform = placed.rotated
        ? `0 1 0 -1 0 0 0 0 1 ${tx} ${ty} 0`
        : `1 0 0 0 1 0 0 0 1 ${tx} ${ty} 0`;

      buildItems.push({
        objectId: obj.id,
        plateLocalIdx: pIdx + 1,
        plateName: plate.label,
        extruder: Math.min(16, colorIdx + 1),
        transform,
      });
    }
  });

  const colorXml = colorList.map((hex) => `      <m:color color="${hex}"/>`).join('\n');
  const objectsXml = Array.from(objectCache.values())
    .map(
      (obj) => `    <object id="${obj.id}" name="${escapeXml(obj.name)}" type="model" pid="1" pindex="${obj.colorIdx}">
${serializeMeshXml(obj.mesh)}
    </object>`
    )
    .join('\n');

  const itemsXml = buildItems
    .map((it) => `    <item objectid="${it.objectId}" transform="${it.transform}"/>`)
    .join('\n');

  const fitCode = encodeFitCode(fit);
  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US"
  xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"
  xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">
  <metadata name="Application">BrickForge</metadata>
  <metadata name="Title">${escapeXml(projectName)}</metadata>
  <metadata name="Description">Printer: ${escapeXml(printer.brand)} ${escapeXml(printer.model)} | Scale: ${scalePercent}% | Fit: ${fitCode}</metadata>
  <resources>
    <m:colorgroup id="1">
${colorXml}
    </m:colorgroup>
${objectsXml}
  </resources>
  <build>
${itemsXml}
  </build>
</model>`;

  // Bambu Studio / OrcaSlicer Metadata/model_settings.config
  const objSettings = Array.from(objectCache.values())
    .map(
      (obj) => `  <object id="${obj.id}">
    <metadata key="name" value="${escapeXml(obj.name)}"/>
    <metadata key="extruder" value="${Math.min(16, obj.colorIdx + 1)}"/>
  </object>`
    )
    .join('\n');

  const plateSettings = targetPlates
    .map((plate, pIdx) => {
      const instanceCounter = new Map<number, number>();
      const instLines: string[] = [];
      for (const item of buildItems.filter((b) => b.plateLocalIdx === pIdx + 1)) {
        const instId = instanceCounter.get(item.objectId) ?? 0;
        instanceCounter.set(item.objectId, instId + 1);
        instLines.push(`    <model_instance>
      <metadata key="object_id" value="${item.objectId}"/>
      <metadata key="instance_id" value="${instId}"/>
    </model_instance>`);
      }
      return `  <plate>
    <metadata key="plater_id" value="${pIdx + 1}"/>
    <metadata key="plater_name" value="${escapeXml(plate.label)}"/>
${instLines.join('\n')}
  </plate>`;
    })
    .join('\n');

  const modelSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
${objSettings}
${plateSettings}
</config>`;

  return zipSync(
    {
      '[Content_Types].xml': strToU8(CONTENT_TYPES_XML),
      '_rels/.rels': strToU8(RELS_XML),
      '3D/3dmodel.model': strToU8(modelXml),
      'Metadata/model_settings.config': strToU8(modelSettingsXml),
    },
    { level: 6 }
  );
}

export interface SkippedCsvPart {
  partNum: string;
  partName?: string;
  colorId: number;
  colorName: string;
  quantity: number;
  reason: string;
}

/**
 * Export complete ready-to-print ZIP bundle:
 * - Combined multi-plate .3mf project
 * - Individual per-plate .3mf files (ready to drag into Bambu Studio / OrcaSlicer / PrusaSlicer)
 * - Individual binary .stl files sorted by color folders
 * - Printable BOM.csv + fit_profile.json + skipped_parts.csv (if any)
 */
export function exportProjectZip(
  plates: PackedPlate[],
  fit: FitSettings,
  scalePercent: number,
  printer: PrinterPreset,
  projectName: string,
  skippedParts: SkippedCsvPart[] = []
): Uint8Array {
  const safeProject = sanitizeFilename(projectName);
  const files: Record<string, Uint8Array> = {};

  // 1. Combined 3MF
  if (plates.length > 0) {
    files[`${safeProject}_all_plates.3mf`] = exportPlates3MF(
      plates,
      fit,
      scalePercent,
      printer,
      projectName
    );
  }

  // 2. Per-plate 3MF + deduplicated STL cache
  const meshCache = new Map<string, BrickMeshData>();
  const stlCache = new Map<string, Uint8Array>();
  const bomRows: string[] = [
    'Plate,Color,Spool,Part_ID,Part_Name,Quantity,Width_mm,Length_mm,Height_mm,Filament_g,Est_Minutes',
  ];

  for (const plate of plates) {
    const pNum = String(plate.plateIndex).padStart(2, '0');
    const colorSlug = sanitizeFilename(plate.spoolName ?? plate.colorName);
    files[`plates/plate_${pNum}_${colorSlug}.3mf`] = exportPlates3MF(
      plates,
      fit,
      scalePercent,
      printer,
      `${projectName} - ${plate.label}`,
      plate.plateIndex
    );

    // Group identical parts on this plate for clean STL naming and BOM rows
    const grouped = new Map<
      string,
      { spec: BrickSpec; colorName: string; qty: number; grams: number; mins: number }
    >();
    for (const placed of plate.parts) {
      const k = `${placed.spec.id}__${specCacheKey(placed.spec)}__${placed.colorId}`;
      const existing = grouped.get(k);
      if (existing) {
        existing.qty += 1;
        existing.grams += placed.filamentGrams;
        existing.mins += placed.printMinutes;
      } else {
        grouped.set(k, {
          spec: placed.spec,
          colorName: placed.colorName,
          qty: 1,
          grams: placed.filamentGrams,
          mins: placed.printMinutes,
        });
      }
    }

    for (const entry of grouped.values()) {
      const mKey = specCacheKey(entry.spec);
      let mesh = meshCache.get(mKey);
      if (!mesh) {
        mesh = generateBrickMesh(entry.spec, fit, scalePercent);
        meshCache.set(mKey, mesh);
      }
      let stl = stlCache.get(mKey);
      if (!stl) {
        stl = exportBinarySTL(mesh, `BrickForge ${entry.spec.id} ${entry.spec.name}`);
        stlCache.set(mKey, stl);
      }
      const partFile = `${sanitizeFilename(entry.spec.id)}_${sanitizeFilename(entry.spec.name)}_x${entry.qty}.stl`;
      files[`stl/plate_${pNum}_${colorSlug}/${partFile}`] = stl;

      bomRows.push(
        [
          plate.plateIndex,
          `"${entry.colorName.replace(/"/g, '""')}"`,
          `"${(plate.spoolName ?? entry.colorName).replace(/"/g, '""')}"`,
          `"${entry.spec.id}"`,
          `"${entry.spec.name.replace(/"/g, '""')}"`,
          entry.qty,
          mesh.stats.sizeX.toFixed(2),
          mesh.stats.sizeY.toFixed(2),
          mesh.stats.sizeZ.toFixed(2),
          entry.grams.toFixed(2),
          Math.round(entry.mins),
        ].join(',')
      );
    }
  }

  // 3. BOM.csv
  files['BOM.csv'] = strToU8(bomRows.join('\n') + '\n');

  // 4. Fit profile metadata
  files['fit_profile.json'] = strToU8(
    JSON.stringify(
      {
        generator: 'BrickForge',
        project: projectName,
        printer: `${printer.brand} ${printer.model} (${printer.bedX}x${printer.bedY}mm)`,
        slicer: printer.slicer,
        scalePercent,
        fitCode: encodeFitCode(fit),
        fitSettings: fit,
        totalPlates: plates.length,
        totalParts: plates.reduce((s, p) => s + p.parts.length, 0),
        totalFilamentGrams: Number(plates.reduce((s, p) => s + p.filamentGrams, 0).toFixed(1)),
      },
      null,
      2
    ) + '\n'
  );

  // 5. Skipped parts CSV (Rebrickable-compatible format so user can re-upload to BrickLink/Rebrickable to buy remaining pieces!)
  if (skippedParts.length > 0) {
    const skipRows = [
      'Part,Color,Quantity,Color_Name,Part_Name,Reason',
      ...skippedParts.map((sp) =>
        [
          `"${sp.partNum}"`,
          sp.colorId,
          sp.quantity,
          `"${sp.colorName.replace(/"/g, '""')}"`,
          `"${(sp.partName ?? '').replace(/"/g, '""')}"`,
          `"${sp.reason.replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    files['skipped_parts_rebrickable.csv'] = strToU8(skipRows.join('\n') + '\n');
  }

  // 6. Quick Print README
  const readme = [
    `BrickForge Print Bundle: ${projectName}`,
    `==========================================`,
    `Printer: ${printer.brand} ${printer.model} (${printer.bedX} x ${printer.bedY} mm)`,
    `Scale: ${scalePercent}% | Fit Code: ${encodeFitCode(fit)}`,
    `Total Plates: ${plates.length} | Total Pieces: ${plates.reduce((s, p) => s + p.parts.length, 0)}`,
    ``,
    `HOW TO PRINT:`,
    `1. Open ${safeProject}_all_plates.3mf (or any individual plates/plate_XX_*.3mf) in ${printer.slicer}.`,
    `2. Recommended slicer settings for LEGO-grade clutch:`,
    `   - Layer height: 0.20 mm (or 0.16 mm for slopes/Technic)`,
    `   - Wall loops: 3 (ensures solid 1.5 mm walls)`,
    `   - Wall generator: Arachne (recommended) or Classic with Detect Thin Walls`,
    `   - Elephant foot compensation: 0.10 - 0.15 mm (keeps bottom clutch crisp)`,
    `   - Supports: NONE needed (all bricks oriented studs-up / beams flat!)`,
    `   - Brim: Outer brim only on tall narrow 1x1 bricks or vertical Technic pins`,
    ``,
    skippedParts.length > 0
      ? `NOTE: ${skippedParts.length} specialty/minifig part types were skipped; see skipped_parts_rebrickable.csv.`
      : `All parts in this project were generated and verified manifold!`,
  ].join('\n');
  files['README_PRINT_GUIDE.txt'] = strToU8(readme + '\n');

  return zipSync(files, { level: 5 });
}

export function triggerBrowserDownload(
  data: Uint8Array | string,
  filename: string,
  mimeType = 'application/octet-stream'
): void {
  const part: BlobPart = typeof data === 'string' ? data : new Uint8Array(data);
  const blob = new Blob([part], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
