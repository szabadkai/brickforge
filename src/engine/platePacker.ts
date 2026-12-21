import type {
  BuildQueueItem,
  FilamentSpool,
  FitSettings,
  PackedPlate,
  PlacedPart,
  PrinterPreset,
} from '../types/brick';
import { generateBrickMesh } from './brickGenerator';
import { findClosestSpool, getLegoColor } from '../data/colors';

export interface PackingOptions {
  onePlatePerColor: boolean;
  useFilamentShelf: boolean;
  onlyMissingPieces: boolean;
  partSpacingMm: number;  // default 4 mm gap between parts
  bedMarginMm: number;    // default 10 mm safety margin from bed edge
  allowRotation: boolean; // default true
}

export const DEFAULT_PACKING_OPTIONS: PackingOptions = {
  onePlatePerColor: true,
  useFilamentShelf: false,
  onlyMissingPieces: false,
  partSpacingMm: 4,
  bedMarginMm: 10,
  allowRotation: true,
};

interface PackCandidate {
  uid: string;
  itemUid: string;
  spec: BuildQueueItem['spec'];
  colorId: number;
  colorHex: string;
  colorName: string;
  groupKey: string;
  groupLabel: string;
  groupHex: string;
  spoolName?: string;
  widthMm: number;
  lengthMm: number;
  heightMm: number;
  filamentGrams: number;
  printMinutes: number;
}

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Pack a list of parts onto one or more printer beds using Guillotine Best-Short-Side-Fit 2D bin packing!
 */
function packGroupOntoPlates(
  candidates: PackCandidate[],
  printer: PrinterPreset,
  options: PackingOptions,
  startPlateIndex: number
): PackedPlate[] {
  const margin = options.bedMarginMm;
  const gap = options.partSpacingMm;
  const usableW = Math.max(40, printer.bedX - 2 * margin);
  const usableH = Math.max(40, printer.bedY - 2 * margin);

  // Sort tallest/largest footprint first for tighter packing!
  const remaining = [...candidates].sort((a, b) => {
    const areaDiff = b.widthMm * b.lengthMm - a.widthMm * a.lengthMm;
    if (Math.abs(areaDiff) > 1) return areaDiff;
    return Math.max(b.widthMm, b.lengthMm) - Math.max(a.widthMm, a.lengthMm);
  });

  const plates: PackedPlate[] = [];
  let plateIdx = startPlateIndex;

  while (remaining.length > 0) {
    const freeRects: FreeRect[] = [{ x: margin, y: margin, w: usableW, h: usableH }];
    const placed: PlacedPart[] = [];
    const leftover: PackCandidate[] = [];

    for (const part of remaining) {
      const pw = part.widthMm + gap;
      const ph = part.lengthMm + gap;

      let bestRectIdx = -1;
      let bestRotated = false;
      let bestScore = Infinity;

      for (let r = 0; r < freeRects.length; r++) {
        const rect = freeRects[r];
        // Normal orientation
        if (part.widthMm <= rect.w + 0.01 && part.lengthMm <= rect.h + 0.01) {
          const shortSide = Math.min(rect.w - part.widthMm, rect.h - part.lengthMm);
          if (shortSide < bestScore) {
            bestScore = shortSide;
            bestRectIdx = r;
            bestRotated = false;
          }
        }
        // Rotated 90 deg
        if (options.allowRotation && part.lengthMm <= rect.w + 0.01 && part.widthMm <= rect.h + 0.01) {
          const shortSide = Math.min(rect.w - part.lengthMm, rect.h - part.widthMm);
          if (shortSide < bestScore) {
            bestScore = shortSide;
            bestRectIdx = r;
            bestRotated = true;
          }
        }
      }

      if (bestRectIdx === -1) {
        // Handle oversized single part that exceeds usable bed (place centered on fresh plate if plate is empty)
        if (placed.length === 0) {
          placed.push({
            uid: part.uid,
            itemUid: part.itemUid,
            spec: part.spec,
            colorId: part.colorId,
            colorHex: part.colorHex,
            colorName: part.colorName,
            x: printer.bedX / 2,
            y: printer.bedY / 2,
            widthMm: part.widthMm,
            lengthMm: part.lengthMm,
            heightMm: part.heightMm,
            rotated: false,
            filamentGrams: part.filamentGrams,
            printMinutes: part.printMinutes,
          });
        } else {
          leftover.push(part);
        }
        continue;
      }

      const rect = freeRects[bestRectIdx];
      const usedW = bestRotated ? part.lengthMm : part.widthMm;
      const usedH = bestRotated ? part.widthMm : part.lengthMm;
      const padW = Math.min(rect.w, usedW + gap);
      const padH = Math.min(rect.h, usedH + gap);

      placed.push({
        uid: part.uid,
        itemUid: part.itemUid,
        spec: part.spec,
        colorId: part.colorId,
        colorHex: part.colorHex,
        colorName: part.colorName,
        x: rect.x + usedW / 2,
        y: rect.y + usedH / 2,
        widthMm: usedW,
        lengthMm: usedH,
        heightMm: part.heightMm,
        rotated: bestRotated,
        filamentGrams: part.filamentGrams,
        printMinutes: part.printMinutes,
      });

      // Guillotine split the used rectangle into up to 2 smaller free rectangles
      freeRects.splice(bestRectIdx, 1);
      const remRight = rect.w - padW;
      const remTop = rect.h - padH;

      // Split along shorter leftover axis to keep larger contiguous space!
      if (remRight >= remTop) {
        if (remRight > 2) {
          freeRects.push({ x: rect.x + padW, y: rect.y, w: remRight, h: rect.h });
        }
        if (remTop > 2) {
          freeRects.push({ x: rect.x, y: rect.y + padH, w: padW, h: remTop });
        }
      } else {
        if (remTop > 2) {
          freeRects.push({ x: rect.x, y: rect.y + padH, w: rect.w, h: remTop });
        }
        if (remRight > 2) {
          freeRects.push({ x: rect.x + padW, y: rect.y, w: remRight, h: padH });
        }
      }

      // Suppress unused vars warning
      void pw;
      void ph;
    }

    const first = placed[0];
    const plateGrams = placed.reduce((s, p) => s + p.filamentGrams, 0);
    // Multi-part plate amortizes warm-up/homing overhead (~5 min per plate + adjusted print time)
    const rawMins = placed.reduce((s, p) => s + p.printMinutes * 0.85, 0);
    const plateMins = Math.max(4, Math.round(rawMins / printer.speedFactor + 5));
    const usedArea = placed.reduce((s, p) => s + p.widthMm * p.lengthMm, 0);
    const bedUsagePercent = Math.min(100, Math.round((usedArea / (printer.bedX * printer.bedY)) * 100));

    const firstCand = candidates[0];
    plates.push({
      plateIndex: plateIdx++,
      label: options.onePlatePerColor
        ? `${firstCand.groupLabel}`
        : `Mixed Plate ${plateIdx - 1}`,
      colorId: options.onePlatePerColor ? first.colorId : null,
      colorHex: options.onePlatePerColor ? firstCand.groupHex : '#46535D',
      colorName: options.onePlatePerColor ? firstCand.groupLabel : 'Mixed Colors',
      spoolName: options.onePlatePerColor ? firstCand.spoolName : undefined,
      parts: placed,
      filamentGrams: plateGrams,
      printMinutes: plateMins,
      bedUsagePercent,
    });

    remaining.length = 0;
    remaining.push(...leftover);
  }

  return plates;
}

/**
 * Pack the entire build queue into color-sorted or mixed printer build plates!
 */
export function packBuildQueue(
  queue: BuildQueueItem[],
  fit: FitSettings,
  scalePercent: number,
  printer: PrinterPreset,
  spools: FilamentSpool[],
  options: PackingOptions
): PackedPlate[] {
  const dimCache = new Map<
    string,
    { w: number; l: number; h: number; grams: number; mins: number }
  >();

  const candidates: PackCandidate[] = [];
  let seq = 0;

  for (const item of queue) {
    const qtyToPrint = options.onlyMissingPieces
      ? Math.max(0, item.quantity - item.ownedQty)
      : item.quantity;
    if (qtyToPrint <= 0) continue;

    const cacheKey = JSON.stringify([
      item.spec.family,
      item.spec.width,
      item.spec.length,
      item.spec.heightPlates,
      item.spec.hollowStuds,
      item.spec.slopeStudRow,
      item.spec.beamThick,
      item.spec.pinLength,
      item.spec.snotSides,
      scalePercent,
    ]);
    let dims = dimCache.get(cacheKey);
    if (!dims) {
      // Use fast 16-segment preview mesh solely for bounding box & volume estimation
      const mesh = generateBrickMesh(item.spec, { ...fit, segments: 16 }, scalePercent);
      dims = {
        w: mesh.stats.sizeX,
        l: mesh.stats.sizeY,
        h: mesh.stats.sizeZ,
        grams: mesh.stats.filamentGrams,
        mins: mesh.stats.printMinutes,
      };
      dimCache.set(cacheKey, dims);
    }

    const legoColor = getLegoColor(item.colorId);
    const spool = options.useFilamentShelf ? findClosestSpool(item.colorId, spools) : null;
    const displayHex = spool ? spool.hex : legoColor.hex;
    const displayName = spool ? `${spool.brand} ${spool.name}` : legoColor.name;
    const groupKey = options.onePlatePerColor
      ? spool
        ? `spool_${spool.id}`
        : `color_${item.colorId}`
      : 'mixed';

    for (let q = 0; q < qtyToPrint; q++) {
      candidates.push({
        uid: `inst_${seq++}`,
        itemUid: item.uid,
        spec: item.spec,
        colorId: item.colorId,
        colorHex: displayHex,
        colorName: legoColor.name,
        groupKey,
        groupLabel: displayName,
        groupHex: displayHex,
        spoolName: spool ? `${spool.brand} ${spool.name}` : undefined,
        widthMm: dims.w,
        lengthMm: dims.l,
        heightMm: dims.h,
        filamentGrams: dims.grams,
        printMinutes: dims.mins,
      });
    }
  }

  if (candidates.length === 0) return [];

  // Group candidates by color/spool (or single group if mixed)
  const groups = new Map<string, PackCandidate[]>();
  for (const c of candidates) {
    const arr = groups.get(c.groupKey) ?? [];
    arr.push(c);
    groups.set(c.groupKey, arr);
  }

  // Sort groups by descending piece count so main colors are Plate 1, Plate 2...
  const sortedGroups = Array.from(groups.values()).sort((a, b) => b.length - a.length);

  const allPlates: PackedPlate[] = [];
  let nextPlateIndex = 1;
  for (const group of sortedGroups) {
    const groupPlates = packGroupOntoPlates(group, printer, options, nextPlateIndex);
    // If a single color splits across 2+ plates, label "Bright Red (1/2)", "Bright Red (2/2)"
    if (groupPlates.length > 1 && options.onePlatePerColor) {
      groupPlates.forEach((p, idx) => {
        p.label = `${p.label} (${idx + 1}/${groupPlates.length})`;
      });
    }
    allPlates.push(...groupPlates);
    nextPlateIndex += groupPlates.length;
  }

  return allPlates;
}

export function formatPrintDuration(totalMinutes: number): string {
  const m = Math.max(1, Math.round(totalMinutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h} h` : `${h} h ${rem} m`;
}
