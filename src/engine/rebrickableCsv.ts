import type { BrickSpec } from '../types/brick';
import { PART_ALIASES, PART_BY_ID } from '../data/catalog';
import { resolveRebrickableColor } from '../data/colors';

export type CsvMatchKind =
  | 'exact'
  | 'alias'
  | 'baseMold'
  | 'synthesized'
  | 'manual'
  | 'unsupported';

export interface RebrickableCsvRow {
  rowKey: string;          // unique key `${partNum}__${colorId}`
  rawPartNum: string;
  rawPartName: string;
  colorId: number;
  colorName: string;
  colorHex: string;
  quantity: number;
  spareQuantity: number;
  matchKind: CsvMatchKind;
  matchNote: string;
  spec: BrickSpec | null;
  included: boolean;       // user can toggle individual rows on/off
}

export interface RebrickableCsvImportResult {
  sourceName: string;
  detectedFormat: 'rebrickable-csv' | 'bricklink-xml';
  rows: RebrickableCsvRow[];
  totalRows: number;
  matchedPartsCount: number;
  matchedPieceCount: number;
  unsupportedPartsCount: number;
  unsupportedPieceCount: number;
  sparePieceCount: number;
  warnings: string[];
}

/**
 * RFC-4180 CSV parser (handles quoted commas, escaped quotes, BOM, CRLF/LF)
 */
function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',' || ch === ';' || ch === '\t') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r') {
        if (clean[i + 1] === '\n') i++;
        row.push(field.trim());
        if (row.some((cell) => cell.length > 0)) rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell.length > 0)) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

/**
 * Try to synthesize a parametric BrickSpec directly from a part name/description
 * (e.g. "Plate 3 x 6", "Brick 1 x 5", "Tile 2 x 8", "Slope 45 2 x 4", "Technic Beam 1 x 13 Thick")
 */
function synthesizeFromName(partNum: string, partName: string): BrickSpec | null {
  if (!partName) return null;
  const n = partName.toLowerCase();

  // Exclude clearly non-brick / organic / minifig / sticker items
  if (/(minifig|hair|headgear|helmet|torso|legs|animal|sticker|decal|cape|cloth|string|rubber|tyre|tire|wheel|windscreen|window|door|plant|foliage|weapon|sword)/i.test(n)) {
    return null;
  }

  // Technic Axle N
  const axleM = /technic\s+axle\s+(\d{1,2})\b/i.exec(n);
  if (axleM) {
    const len = Math.max(2, Math.min(12, parseInt(axleM[1], 10)));
    return {
      id: partNum,
      name: partName,
      category: 'Technic Axles & Pins',
      family: 'technicAxle',
      width: 1,
      length: len,
      heightPlates: 1,
    };
  }

  // Technic Beam / Liftarm 1 x L
  const beamM = /(?:technic\s+)?(?:beam|liftarm).*?(\d+)\s*[x×]\s*(\d+)/i.exec(n);
  if (beamM && !/bent|angle|l-shape|triangle/i.test(n)) {
    const a = parseInt(beamM[1], 10);
    const b = parseInt(beamM[2], 10);
    const len = Math.max(2, Math.min(15, Math.max(a, b)));
    const thin = /thin|half/i.test(n);
    return {
      id: partNum,
      name: partName,
      category: 'Technic Beams',
      family: 'technicBeam',
      width: 1,
      length: len,
      heightPlates: thin ? 1 : 2,
      beamThick: !thin,
      axleHolesEnds: /axle/i.test(n),
    };
  }

  // Match W x L dimensions
  const dimM = /(\d{1,2})\s*[x×]\s*(\d{1,2})(?:\s*[x×]\s*(\d{1,2}))?/i.exec(n);
  if (!dimM) return null;
  const d1 = Math.max(1, Math.min(16, parseInt(dimM[1], 10)));
  const d2 = Math.max(1, Math.min(16, parseInt(dimM[2], 10)));
  const d3 = dimM[3] ? Math.max(1, Math.min(15, parseInt(dimM[3], 10))) : undefined;
  const w = Math.min(d1, d2);
  const l = Math.max(d1, d2);

  if (/technic\s+brick/i.test(n) && w === 1) {
    return {
      id: partNum,
      name: partName,
      category: 'Technic Bricks',
      family: 'technicBrick',
      width: 1,
      length: l,
      heightPlates: 3,
    };
  }
  if (/baseplate/i.test(n)) {
    return {
      id: partNum,
      name: partName,
      category: 'Baseplates',
      family: 'baseplate',
      width: Math.min(16, w),
      length: Math.min(16, l),
      heightPlates: 1,
    };
  }
  if (/slope/i.test(n) && /invert/i.test(n) && l >= 2) {
    return {
      id: partNum,
      name: partName,
      category: 'Slopes',
      family: 'invertedSlope',
      width: Math.min(6, w),
      length: Math.min(6, l),
      heightPlates: 3,
    };
  }
  if (/slope/i.test(n)) {
    return {
      id: partNum,
      name: partName,
      category: 'Slopes',
      family: 'slope',
      width: Math.min(8, w),
      length: Math.min(6, l),
      heightPlates: /2\/3|curved/i.test(n) ? 2 : 3,
      slopeStudRow: l >= 2 && !/2\/3/i.test(n) ? 1 : 0,
    };
  }
  if (/round/i.test(n) && /plate/i.test(n)) {
    const rw = w >= 4 ? 4 : w >= 2 ? 2 : 1;
    return {
      id: partNum,
      name: partName,
      category: 'Round & Curved',
      family: /opening|hole/i.test(n) && rw === 4 ? 'roundOpenPlate' : 'roundPlate',
      width: rw,
      length: rw,
      heightPlates: 1,
    };
  }
  if (/round/i.test(n) && /brick/i.test(n)) {
    const rw = w >= 2 ? 2 : 1;
    return {
      id: partNum,
      name: partName,
      category: 'Round & Curved',
      family: 'roundBrick',
      width: rw,
      length: rw,
      heightPlates: 3,
    };
  }
  if (/jumper/i.test(n)) {
    return {
      id: partNum,
      name: partName,
      category: 'Plates',
      family: 'jumper',
      width: Math.min(2, w),
      length: Math.min(3, l),
      heightPlates: 1,
      hollowStuds: true,
    };
  }
  if (/tile/i.test(n)) {
    return {
      id: partNum,
      name: partName,
      category: 'Tiles',
      family: 'tile',
      width: w,
      length: l,
      heightPlates: 1,
    };
  }
  if (/corner/i.test(n) && w === 2 && l === 2) {
    const isPlate = /plate/i.test(n);
    return {
      id: partNum,
      name: partName,
      category: isPlate ? 'Plates' : 'Bricks',
      family: isPlate ? 'cornerPlate' : 'cornerBrick',
      width: 2,
      length: 2,
      heightPlates: isPlate ? 1 : 3,
    };
  }
  if (/plate/i.test(n)) {
    return {
      id: partNum,
      name: partName,
      category: 'Plates',
      family: 'plate',
      width: w,
      length: l,
      heightPlates: 1,
    };
  }
  if (/brick/i.test(n)) {
    return {
      id: partNum,
      name: partName,
      category: 'Bricks',
      family: 'brick',
      width: w,
      length: l,
      heightPlates: d3 ? d3 * 3 : 3,
    };
  }

  return null;
}

/**
 * Resolve any Rebrickable part number (+ optional part name) through our 4-tier resolver!
 */
export function resolveRebrickablePart(
  rawPartNum: string,
  rawPartName = ''
): { spec: BrickSpec | null; matchKind: CsvMatchKind; matchNote: string } {
  const clean = rawPartNum.trim();
  const lower = clean.toLowerCase();

  // Tier 1: Exact catalog match
  if (PART_BY_ID[lower]) {
    return {
      spec: { ...PART_BY_ID[lower], id: clean },
      matchKind: 'exact',
      matchNote: `Exact catalog match (${PART_BY_ID[lower].name})`,
    };
  }

  // Tier 2a: Direct mold/generation alias
  if (PART_ALIASES[lower]) {
    const target = PART_BY_ID[PART_ALIASES[lower]];
    if (target) {
      return {
        spec: { ...target, id: clean },
        matchKind: 'alias',
        matchNote: `Mold alias → ${target.id} (${target.name})`,
      };
    }
  }

  // Tier 2b: Strip printed / patterned / stickered Rebrickable suffixes
  // e.g., 3069bpr0012 -> 3069b, 3001pat0003 -> 3001, 3070bpb045 -> 3070b, 3039p34 -> 3039
  const baseStripped = lower.replace(/(pr|pb|pat|c|px|p)\d+[a-z0-9]*$/i, '');
  if (baseStripped && baseStripped !== lower) {
    const directBase = PART_BY_ID[baseStripped] ?? (PART_ALIASES[baseStripped] ? PART_BY_ID[PART_ALIASES[baseStripped]] : undefined);
    if (directBase) {
      return {
        spec: { ...directBase, id: clean, name: `${directBase.name} (from ${clean})` },
        matchKind: 'baseMold',
        matchNote: `Printed/patterned variant → base mold ${directBase.id}`,
      };
    }
    // Also try stripping trailing mold revision letter (e.g., 3069b -> 3069)
    const noLetter = baseStripped.replace(/[a-z]+$/, '');
    const letterBase = PART_BY_ID[noLetter] ?? (PART_ALIASES[noLetter] ? PART_BY_ID[PART_ALIASES[noLetter]] : undefined);
    if (letterBase) {
      return {
        spec: { ...letterBase, id: clean, name: `${letterBase.name} (from ${clean})` },
        matchKind: 'baseMold',
        matchNote: `Printed/patterned variant → base mold ${letterBase.id}`,
      };
    }
  }

  // Tier 2c: Strip trailing mold letter (a/b/c/d) on unprinted part IDs (e.g., 3001a -> 3001)
  const strippedLetter = lower.replace(/[a-d]$/, '');
  if (strippedLetter !== lower) {
    const found = PART_BY_ID[strippedLetter] ?? (PART_ALIASES[strippedLetter] ? PART_BY_ID[PART_ALIASES[strippedLetter]] : undefined);
    if (found) {
      return {
        spec: { ...found, id: clean },
        matchKind: 'alias',
        matchNote: `Mold variant → ${found.id} (${found.name})`,
      };
    }
  }

  // Tier 3: Parametric synthesis from Part Name column (if provided in CSV)
  const synthesized = synthesizeFromName(clean, rawPartName);
  if (synthesized) {
    return {
      spec: synthesized,
      matchKind: 'synthesized',
      matchNote: `Parametrically synthesized from name`,
    };
  }

  return {
    spec: null,
    matchKind: 'unsupported',
    matchNote: /(minifig|973|970|3626|upn)/i.test(lower)
      ? 'Minifigure element (not printable as brick)'
      : 'Specialty mold not yet in parametric library — skip or substitute',
  };
}

/**
 * Parse a BrickLink XML parts list (<INVENTORY><ITEM>...)
 */
function parseBrickLinkXml(text: string, sourceName: string): RebrickableCsvImportResult {
  const itemRegex = /<ITEM>([\s\S]*?)<\/ITEM>/gi;
  const tagVal = (block: string, tag: string): string => {
    const m = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(block);
    return m ? m[1].trim() : '';
  };

  const merged = new Map<string, RebrickableCsvRow>();
  let m: RegExpExecArray | null;
  while ((m = itemRegex.exec(text)) !== null) {
    const block = m[1];
    const partNum = tagVal(block, 'ITEMID');
    if (!partNum) continue;
    const rawColor = tagVal(block, 'COLOR') || '71';
    const qty = Math.max(1, parseInt(tagVal(block, 'MINQTY') || tagVal(block, 'QTY') || '1', 10) || 1);
    const color = resolveRebrickableColor(rawColor);
    const key = `${partNum}__${color.id}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += qty;
    } else {
      const resolved = resolveRebrickablePart(partNum, '');
      merged.set(key, {
        rowKey: key,
        rawPartNum: partNum,
        rawPartName: resolved.spec?.name ?? '',
        colorId: color.id,
        colorName: color.name,
        colorHex: color.hex,
        quantity: qty,
        spareQuantity: 0,
        matchKind: resolved.matchKind,
        matchNote: resolved.matchNote,
        spec: resolved.spec,
        included: resolved.spec !== null,
      });
    }
  }

  return summarizeResult(sourceName, 'bricklink-xml', Array.from(merged.values()), []);
}

function summarizeResult(
  sourceName: string,
  detectedFormat: 'rebrickable-csv' | 'bricklink-xml',
  rows: RebrickableCsvRow[],
  warnings: string[]
): RebrickableCsvImportResult {
  // Sort: matched first (descending qty), then unsupported
  rows.sort((a, b) => {
    if ((a.spec !== null) !== (b.spec !== null)) return a.spec ? -1 : 1;
    return b.quantity - a.quantity;
  });

  let matchedPartsCount = 0;
  let matchedPieceCount = 0;
  let unsupportedPartsCount = 0;
  let unsupportedPieceCount = 0;
  let sparePieceCount = 0;

  for (const r of rows) {
    sparePieceCount += r.spareQuantity;
    if (r.spec) {
      matchedPartsCount++;
      matchedPieceCount += r.quantity;
    } else {
      unsupportedPartsCount++;
      unsupportedPieceCount += r.quantity;
    }
  }

  return {
    sourceName,
    detectedFormat,
    rows,
    totalRows: rows.length,
    matchedPartsCount,
    matchedPieceCount,
    unsupportedPartsCount,
    unsupportedPieceCount,
    sparePieceCount,
    warnings,
  };
}

/**
 * Parse ANY Rebrickable CSV (Set Parts CSV, My Parts List CSV, inventory_parts.csv,
 * or BrickLink XML) and resolve every row to ready-to-print BrickSpecs & colors!
 */
export function parseRebrickableCsv(
  rawText: string,
  sourceName = 'rebrickable_parts.csv',
  includeSpares = false
): RebrickableCsvImportResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return summarizeResult(sourceName, 'rebrickable-csv', [], ['Input is empty.']);
  }

  if (trimmed.startsWith('<') && /<INVENTORY>/i.test(trimmed)) {
    return parseBrickLinkXml(trimmed, sourceName);
  }

  const matrix = parseCsvMatrix(trimmed);
  if (matrix.length === 0) {
    return summarizeResult(sourceName, 'rebrickable-csv', [], ['No CSV rows detected.']);
  }

  const warnings: string[] = [];
  const headerRaw = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  // Detect column indices flexibly across all Rebrickable CSV variations
  const findCol = (candidates: string[]): number =>
    headerRaw.findIndex((h) => candidates.includes(h));

  let partCol = findCol(['part', 'partnum', 'partid', 'partno', 'blitemno', 'itemno', 'itemid', 'designid']);
  let colorCol = findCol(['color', 'colorid', 'colour', 'colourid', 'blcolorid', 'colorcode']);
  let colorNameCol = findCol(['colorname', 'colourname']);
  let qtyCol = findCol(['quantity', 'qty', 'count', 'minqty', 'numparts']);
  let spareCol = findCol(['isspare', 'spare', 'isextra']);
  let nameCol = findCol(['partname', 'name', 'description', 'partdesc', 'itemname']);

  let startRow = 1;
  // Support headerless 3-column CSVs (`3001,4,2`)!
  if (partCol === -1) {
    const looksLikeDataRow = /^[0-9a-z]{3,12}$/i.test(matrix[0][0] ?? '') && /^\d+$/.test(matrix[0][2] ?? '');
    if (looksLikeDataRow) {
      partCol = 0;
      colorCol = 1;
      qtyCol = 2;
      spareCol = matrix[0].length >= 4 ? 3 : -1;
      startRow = 0;
      warnings.push('No header row detected — assumed Rebrickable column order: Part, Color, Quantity, Is Spare.');
    } else {
      partCol = 0;
      colorCol = Math.min(1, matrix[0].length - 1);
      qtyCol = Math.min(2, matrix[0].length - 1);
      warnings.push('Unrecognized CSV headers — fell back to columns 1 (Part), 2 (Color), 3 (Quantity).');
    }
  }

  const merged = new Map<string, RebrickableCsvRow>();

  for (let r = startRow; r < matrix.length; r++) {
    const cols = matrix[r];
    const rawPartNum = (cols[partCol] ?? '').trim();
    if (!rawPartNum) continue;

    const rawColorId = colorCol >= 0 ? (cols[colorCol] ?? '').trim() : '';
    const rawColorName = colorNameCol >= 0 ? (cols[colorNameCol] ?? '').trim() : '';
    const color = resolveRebrickableColor(rawColorId || rawColorName || '71');

    const rawQty = qtyCol >= 0 ? parseInt(cols[qtyCol] ?? '1', 10) : 1;
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;

    const spareRaw = spareCol >= 0 ? (cols[spareCol] ?? '').trim().toLowerCase() : '';
    const isSpare = spareRaw === 'true' || spareRaw === 't' || spareRaw === '1' || spareRaw === 'yes';

    const rawPartName = nameCol >= 0 ? (cols[nameCol] ?? '').trim() : '';

    const key = `${rawPartNum}__${color.id}`;
    const existing = merged.get(key);
    if (existing) {
      if (isSpare) {
        existing.spareQuantity += qty;
        if (includeSpares) existing.quantity += qty;
      } else {
        existing.quantity += qty;
      }
    } else {
      const resolved = resolveRebrickablePart(rawPartNum, rawPartName);
      const effectiveQty = isSpare && !includeSpares ? 0 : qty;
      merged.set(key, {
        rowKey: key,
        rawPartNum,
        rawPartName: rawPartName || resolved.spec?.name || '',
        colorId: color.id,
        colorName: color.name,
        colorHex: color.hex,
        quantity: effectiveQty,
        spareQuantity: isSpare ? qty : 0,
        matchKind: resolved.matchKind,
        matchNote: resolved.matchNote,
        spec: resolved.spec,
        included: resolved.spec !== null && effectiveQty > 0,
      });
    }
  }

  // Filter out pure-spare rows with 0 active quantity unless spares are included
  const activeRows = Array.from(merged.values()).filter(
    (r) => r.quantity > 0 || (includeSpares && r.spareQuantity > 0)
  );

  return summarizeResult(sourceName, 'rebrickable-csv', activeRows, warnings);
}

/**
 * Realistic sample Rebrickable CSVs matching exact exports from rebrickable.com!
 */
export const SAMPLE_REBRICKABLE_CSVS: Array<{
  id: string;
  label: string;
  filename: string;
  description: string;
  csv: string;
}> = [
  {
    id: 'creator-race-car',
    label: 'Creator Mini Racer (31160-style)',
    filename: 'rebrickable_parts_mini_racer.csv',
    description: 'Authentic Rebrickable Part,Color,Quantity,Is Spare CSV with slopes, tiles, SNOT, printed tile & spares',
    csv: `Part,Color,Quantity,Is Spare
3032,0,1,False
3020,4,4,False
3023,4,6,False
3022,15,4,False
3039,4,2,False
3040b,4,4,False
3660,0,2,False
3069b,15,4,False
3069bpr0042,14,1,False
2431,4,2,False
54200,14,4,False
54200,14,1,True
87087,72,4,False
3070b,4,2,False
3070b,4,1,True
4073,14,4,False
4073,14,1,True
3700,72,2,False
3705,0,2,False
2780,0,4,False
15573,15,2,False
3004,4,4,False
3005,0,2,False`,
  },
  {
    id: 'technic-arm',
    label: 'Technic Mechanical Linkage',
    filename: 'rebrickable_parts_technic_linkage.csv',
    description: 'Rebrickable inventory_parts.csv with Technic liftarms, axles, friction pins & Technic bricks',
    csv: `inventory_id,part_num,color_id,quantity,is_spare
99042,32524,14,4,f
99042,32316,14,4,f
99042,32523,72,4,f
99042,6632,4,4,f
99042,3701,0,4,f
99042,3702,71,2,f
99042,3705,0,4,f
99042,3706,72,2,f
99042,4519,71,4,f
99042,2780,0,14,f
99042,2780,0,2,t
99042,6558,1,6,f
99042,3020,0,4,f
99042,3031,72,2,f`,
  },
  {
    id: 'classic-house-with-names',
    label: 'Classic Cottage (with Part Names & Minifig)',
    filename: 'rebrickable_parts_cottage_named.csv',
    description: 'Includes Part Name column (auto-synthesizes custom sizes) + 1 skipped minifig torso to demo reporting',
    csv: `Part,Part Name,Color,Quantity,Is Spare
3036,Plate 6 x 8,2,2,False
3001,Brick 2 x 4,15,8,False
3003,Brick 2 x 2,15,6,False
3004,Brick 1 x 2,15,8,False
2357,Brick 2 x 2 Corner,15,4,False
3037,Slope 45 2 x 4,4,4,False
3039,Slope 45 2 x 2,4,4,False
3020,Plate 2 x 4,70,4,False
3068b,Tile 2 x 2,71,4,False
99901,Plate 3 x 5,2,2,False
973c22,Minifig Torso Classic Town,1,1,False`,
  },
];
