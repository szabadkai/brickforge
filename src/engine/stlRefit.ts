import type { BrickMeshData, FitZone, MeshStats } from '../types/brick';

export interface RefitSettings {
  studOffsetMm: number;      // radial expansion on detected stud surfaces (+ = fatter)
  outerWallOffsetMm: number; // perimeter shift on outer wall faces (- = thinner)
  innerWallOffsetMm: number; // cavity shift on inner wall faces (+ = tighter)
  tubeOffsetMm: number;      // radial shift on underside tubes (+ = fatter)
  uniformScale: number;      // e.g. 1.0 = 100%
}

export const DEFAULT_REFIT_SETTINGS: RefitSettings = {
  studOffsetMm: 0.085,
  outerWallOffsetMm: -0.05,
  innerWallOffsetMm: 0.015,
  tubeOffsetMm: 0.1,
  uniformScale: 1.0,
};

export interface ParsedStlMesh {
  filename: string;
  basePositions: Float32Array;
  indices: Uint32Array;
  triangleZones: FitZone[];
  bbox: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };
}

function isLikelyBinaryStl(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 84) return false;
  const view = new DataView(buffer);
  const triCount = view.getUint32(80, true);
  const expectedSize = 84 + triCount * 50;
  if (expectedSize === buffer.byteLength) return true;
  // Fallback ASCII check
  const head = new TextDecoder('ascii').decode(new Uint8Array(buffer, 0, Math.min(256, buffer.byteLength)));
  return !head.trimStart().startsWith('solid');
}

/**
 * Parse binary or ASCII STL into welded indexed geometry centered on XY and resting on z=0,
 * and classify triangles into LEGO fit zones heuristically!
 */
export function parseStlForRefit(buffer: ArrayBuffer, filename: string): ParsedStlMesh {
  const rawVerts: number[] = [];

  if (isLikelyBinaryStl(buffer)) {
    const view = new DataView(buffer);
    const triCount = view.getUint32(80, true);
    let offset = 84;
    for (let t = 0; t < triCount; t++) {
      if (offset + 50 > buffer.byteLength) break;
      offset += 12; // skip normal
      for (let v = 0; v < 3; v++) {
        rawVerts.push(
          view.getFloat32(offset, true),
          view.getFloat32(offset + 4, true),
          view.getFloat32(offset + 8, true)
        );
        offset += 12;
      }
      offset += 2; // attribute byte count
    }
  } else {
    const text = new TextDecoder('utf-8').decode(buffer);
    const re = /vertex\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      rawVerts.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
    }
  }

  // Compute raw bbox to center XY and ground Z=0
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < rawVerts.length; i += 3) {
    const x = rawVerts[i], y = rawVerts[i + 1], z = rawVerts[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const cx = Number.isFinite(minX) ? (minX + maxX) * 0.5 : 0;
  const cy = Number.isFinite(minY) ? (minY + maxY) * 0.5 : 0;
  const z0 = Number.isFinite(minZ) ? minZ : 0;

  // Weld vertices at 1e-4 mm precision
  const vertMap = new Map<string, number>();
  const coords: number[] = [];
  const indices: number[] = [];

  const getVert = (x: number, y: number, z: number): number => {
    const qx = Math.round(x * 10000);
    const qy = Math.round(y * 10000);
    const qz = Math.round(z * 10000);
    const key = `${qx},${qy},${qz}`;
    const found = vertMap.get(key);
    if (found !== undefined) return found;
    const idx = coords.length / 3;
    coords.push(qx / 10000, qy / 10000, qz / 10000);
    vertMap.set(key, idx);
    return idx;
  };

  for (let i = 0; i + 8 < rawVerts.length; i += 9) {
    const a = getVert(rawVerts[i] - cx, rawVerts[i + 1] - cy, rawVerts[i + 2] - z0);
    const b = getVert(rawVerts[i + 3] - cx, rawVerts[i + 4] - cy, rawVerts[i + 5] - z0);
    const c = getVert(rawVerts[i + 6] - cx, rawVerts[i + 7] - cy, rawVerts[i + 8] - z0);
    if (a !== b && b !== c && c !== a) {
      indices.push(a, b, c);
    }
  }

  const basePositions = new Float32Array(coords);
  const idxArr = new Uint32Array(indices);
  const halfX = (maxX - minX) * 0.5;
  const halfY = (maxY - minY) * 0.5;
  const heightZ = maxZ - minZ;

  // Classify each triangle heuristically into LEGO FitZones!
  const triCount = idxArr.length / 3;
  const triangleZones: FitZone[] = new Array(triCount);

  for (let t = 0; t < triCount; t++) {
    const a = idxArr[t * 3] * 3;
    const b = idxArr[t * 3 + 1] * 3;
    const c = idxArr[t * 3 + 2] * 3;
    const ax = basePositions[a], ay = basePositions[a + 1], az = basePositions[a + 2];
    const bx = basePositions[b], by = basePositions[b + 1], bz = basePositions[b + 2];
    const cxp = basePositions[c], cyp = basePositions[c + 1], czp = basePositions[c + 2];

    const mx = (ax + bx + cxp) / 3;
    const my = (ay + by + cyp) / 3;
    const mz = (az + bz + czp) / 3;

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cxp - ax, vy = cyp - ay, vz = czp - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    const isVertical = Math.abs(nz) < 0.35;
    const isNearOuterWall =
      (Math.abs(Math.abs(mx) - halfX) < 0.35 && Math.abs(nx) > 0.7 && Math.sign(nx) === Math.sign(mx)) ||
      (Math.abs(Math.abs(my) - halfY) < 0.35 && Math.abs(ny) > 0.7 && Math.sign(ny) === Math.sign(my));

    if (heightZ > 2.4 && mz > heightZ - 1.85 && !isNearOuterWall) {
      // Top stud zone: vertical stud barrel, chamfered shoulder (nz < 0.85), OR stud top cap near heightZ!
      const isStudCap = nz > 0.85 && mz > heightZ - 0.25;
      const isStudWallOrChamfer = Math.abs(nz) < 0.85;
      const insetX = halfX - Math.abs(mx);
      const insetY = halfY - Math.abs(my);
      if ((isStudCap || isStudWallOrChamfer) && insetX > 0.8 && insetY > 0.8) {
        triangleZones[t] = 'studs';
        continue;
      }
    }

    if (isVertical && isNearOuterWall) {
      triangleZones[t] = 'outerWalls';
      continue;
    }

    if (isVertical && mz < heightZ - 2.0) {
      // Check if planar inner wall (axis-aligned normal pointing toward center) vs curved underside tube
      const axisAligned = Math.abs(nx) > 0.94 || Math.abs(ny) > 0.94;
      const nearInnerWall =
        (Math.abs(Math.abs(mx) - (halfX - 1.5)) < 0.6 && Math.sign(nx) === -Math.sign(mx)) ||
        (Math.abs(Math.abs(my) - (halfY - 1.5)) < 0.6 && Math.sign(ny) === -Math.sign(my));
      if (axisAligned && nearInnerWall) {
        triangleZones[t] = 'innerWalls';
      } else {
        triangleZones[t] = 'tubes';
      }
      continue;
    }

    triangleZones[t] = 'body';
  }

  return {
    filename,
    basePositions,
    indices: idxArr,
    triangleZones,
    bbox: {
      minX: -halfX,
      maxX: halfX,
      minY: -halfY,
      maxY: halfY,
      minZ: 0,
      maxZ: heightZ,
    },
  };
}

/**
 * Apply zone-weighted normal compensation to a parsed STL without tearing seams!
 */
export function applyStlRefit(parsed: ParsedStlMesh, settings: RefitSettings): BrickMeshData {
  const nVerts = parsed.basePositions.length / 3;
  const offsetX = new Float32Array(nVerts);
  const offsetY = new Float32Array(nVerts);
  const weightSum = new Float32Array(nVerts);

  const pos = parsed.basePositions;
  const idx = parsed.indices;
  const triCount = idx.length / 3;

  const zoneDelta = (z: FitZone): number => {
    switch (z) {
      case 'studs':
        return settings.studOffsetMm * 0.5;
      case 'outerWalls':
        return settings.outerWallOffsetMm * 0.5;
      case 'innerWalls':
        return settings.innerWallOffsetMm;
      case 'tubes':
        return settings.tubeOffsetMm * 0.5;
      default:
        return 0;
    }
  };

  for (let t = 0; t < triCount; t++) {
    const delta = zoneDelta(parsed.triangleZones[t]);
    if (Math.abs(delta) < 1e-6) continue;
    const ia = idx[t * 3], ib = idx[t * 3 + 1], ic = idx[t * 3 + 2];
    const ax = pos[ia * 3], ay = pos[ia * 3 + 1], az = pos[ia * 3 + 2];
    const bx = pos[ib * 3], by = pos[ib * 3 + 1], bz = pos[ib * 3 + 2];
    const cx = pos[ic * 3], cy = pos[ic * 3 + 1], cz = pos[ic * 3 + 2];

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const area2 = Math.hypot(nx, ny, nz);
    if (area2 < 1e-10) continue;

    // Horizontal radial/wall displacement only (preserve exact layer Z heights!)
    const hLen = Math.hypot(nx, ny);
    if (hLen < 1e-5) continue;
    const dnx = (nx / hLen) * delta;
    const dny = (ny / hLen) * delta;

    for (const v of [ia, ib, ic]) {
      offsetX[v] += dnx * area2;
      offsetY[v] += dny * area2;
      weightSum[v] += area2;
    }
  }

  const outPos = new Float32Array(pos.length);
  const s = settings.uniformScale;
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (let v = 0; v < nVerts; v++) {
    const w = weightSum[v];
    const dx = w > 1e-10 ? offsetX[v] / w : 0;
    const dy = w > 1e-10 ? offsetY[v] / w : 0;
    const x = pos[v * 3] * s + dx;
    const y = pos[v * 3 + 1] * s + dy;
    const z = pos[v * 3 + 2] * s;
    outPos[v * 3] = x;
    outPos[v * 3 + 1] = y;
    outPos[v * 3 + 2] = z;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  // Compute volume & manifold audit
  let signedVol6 = 0;
  const edgeCounts = new Map<string, number>();
  const zoneSet = new Set<FitZone>();
  for (let t = 0; t < triCount; t++) {
    zoneSet.add(parsed.triangleZones[t]);
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const ax = outPos[a * 3], ay = outPos[a * 3 + 1], az = outPos[a * 3 + 2];
    const bx = outPos[b * 3], by = outPos[b * 3 + 1], bz = outPos[b * 3 + 2];
    const cx = outPos[c * 3], cy = outPos[c * 3 + 1], cz = outPos[c * 3 + 2];
    signedVol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    edgeCounts.set(`${a}:${b}`, (edgeCounts.get(`${a}:${b}`) ?? 0) + 1);
    edgeCounts.set(`${b}:${c}`, (edgeCounts.get(`${b}:${c}`) ?? 0) + 1);
    edgeCounts.set(`${c}:${a}`, (edgeCounts.get(`${c}:${a}`) ?? 0) + 1);
  }
  let boundaryEdges = 0;
  let nonManifoldEdges = 0;
  for (const [k, count] of edgeCounts.entries()) {
    const [u, v] = k.split(':');
    const rev = edgeCounts.get(`${v}:${u}`) ?? 0;
    if (count > 1) nonManifoldEdges += count - 1;
    if (rev === 0) boundaryEdges++;
    else if (rev > 1) nonManifoldEdges++;
  }

  const volumeCm3 = Math.abs(signedVol6) / 6000;
  const filamentGrams = Math.max(0.15, volumeCm3 * 1.24 * 1.05);
  const printMinutes = Math.max(2, Math.round(filamentGrams * 3.8 + 1.2));

  const stats: MeshStats = {
    triangles: triCount,
    vertices: nVerts,
    sizeX: Number.isFinite(maxX - minX) ? maxX - minX : 0,
    sizeY: Number.isFinite(maxY - minY) ? maxY - minY : 0,
    sizeZ: Number.isFinite(maxZ - minZ) ? maxZ - minZ : 0,
    volumeCm3,
    filamentGrams,
    printMinutes,
    isManifold: boundaryEdges === 0 && nonManifoldEdges === 0 && signedVol6 > 0,
    boundaryEdges,
    nonManifoldEdges,
    zonesPresent: Array.from(zoneSet),
  };

  return {
    positions: outPos,
    indices: idx,
    triangleZones: [...parsed.triangleZones],
    stats,
  };
}
