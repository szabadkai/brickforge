import type { BrickMeshData, FitZone, MeshStats } from '../types/brick';

/**
 * Watertight indexed B-Rep MeshBuilder with micron-level vertex welding,
 * fit-zone triangle tagging, exact signed volume calculation, and
 * full topological manifold verification.
 */
export class MeshBuilder {
  private coords: number[] = [];
  private indices: number[] = [];
  private zones: FitZone[] = [];
  private vertMap = new Map<string, number>();

  /** Weld precision: 1e-4 mm (0.1 micron) */
  private static readonly QUANT = 10000;

  addVertex(x: number, y: number, z: number): number {
    const qx = Math.round(x * MeshBuilder.QUANT);
    const qy = Math.round(y * MeshBuilder.QUANT);
    const qz = Math.round(z * MeshBuilder.QUANT);
    // Avoid -0 keys
    const key = `${qx === 0 ? 0 : qx},${qy === 0 ? 0 : qy},${qz === 0 ? 0 : qz}`;
    const existing = this.vertMap.get(key);
    if (existing !== undefined) return existing;
    const idx = this.coords.length / 3;
    this.coords.push(qx / MeshBuilder.QUANT, qy / MeshBuilder.QUANT, qz / MeshBuilder.QUANT);
    this.vertMap.set(key, idx);
    return idx;
  }

  addTri(a: number, b: number, c: number, zone: FitZone): void {
    if (a === b || b === c || c === a) return;
    // Reject zero-area degenerate triangles
    const ax = this.coords[a * 3], ay = this.coords[a * 3 + 1], az = this.coords[a * 3 + 2];
    const bx = this.coords[b * 3], by = this.coords[b * 3 + 1], bz = this.coords[b * 3 + 2];
    const cx = this.coords[c * 3], cy = this.coords[c * 3 + 1], cz = this.coords[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-12) return;
    this.indices.push(a, b, c);
    this.zones.push(zone);
  }

  /** Add CCW quad (a, b, c, d) as two triangles */
  addQuad(a: number, b: number, c: number, d: number, zone: FitZone): void {
    this.addTri(a, b, c, zone);
    this.addTri(a, c, d, zone);
  }

  /**
   * Build a CCW vertex loop around a horizontal rectangle [x0,x1] x [y0,y1] at z,
   * subdivided into `segsPerSide` segments on each edge (4 * segsPerSide vertices).
   * Starts at bottom-left (x0, y0).
   */
  rectLoopXY(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z: number,
    segsPerSide: number
  ): number[] {
    const loop: number[] = [];
    for (let i = 0; i < segsPerSide; i++) {
      const t = i / segsPerSide;
      loop.push(this.addVertex(x0 + (x1 - x0) * t, y0, z));
    }
    for (let i = 0; i < segsPerSide; i++) {
      const t = i / segsPerSide;
      loop.push(this.addVertex(x1, y0 + (y1 - y0) * t, z));
    }
    for (let i = 0; i < segsPerSide; i++) {
      const t = i / segsPerSide;
      loop.push(this.addVertex(x1 - (x1 - x0) * t, y1, z));
    }
    for (let i = 0; i < segsPerSide; i++) {
      const t = i / segsPerSide;
      loop.push(this.addVertex(x0, y1 - (y1 - y0) * t, z));
    }
    return loop;
  }

  /**
   * Build a CCW circle loop at (cx, cy, z) with radius `r` and `N` vertices,
   * starting at `startAngle` (default -3π/4 so indices align 1:1 with `rectLoopXY`).
   */
  circleLoopXY(
    cx: number,
    cy: number,
    z: number,
    r: number,
    segments: number,
    startAngle = -Math.PI * 0.75
  ): number[] {
    const loop: number[] = [];
    for (let i = 0; i < segments; i++) {
      const a = startAngle + (i / segments) * Math.PI * 2;
      loop.push(this.addVertex(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
    }
    return loop;
  }

  /**
   * Connect two equal-length CCW loops `loopA` -> `loopB`.
   * If `flip` is false: quads (A[i], A[i+1], B[i+1], B[i]).
   * - For horizontal rings where A is outer and B is inner: normal is +Z (if flip=false), -Z (if flip=true).
   * - For vertical cylinders where A is lower z and B is upper z: normal is OUTWARD (if flip=false), INWARD (if flip=true).
   */
  stitchLoops(loopA: number[], loopB: number[], zone: FitZone, flip = false): void {
    const n = loopA.length;
    if (n !== loopB.length || n < 3) {
      throw new Error(`stitchLoops length mismatch: ${n} vs ${loopB.length}`);
    }
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      if (!flip) {
        this.addQuad(loopA[i], loopA[next], loopB[next], loopB[i], zone);
      } else {
        this.addQuad(loopA[i], loopB[i], loopB[next], loopA[next], zone);
      }
    }
  }

  /** Cap a CCW loop with a triangle fan from `centerVert`. Normal +Z if flip=false, -Z if flip=true. */
  capLoop(loop: number[], centerVert: number, zone: FitZone, flip = false): void {
    const n = loop.length;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      if (!flip) {
        this.addTri(centerVert, loop[i], loop[next], zone);
      } else {
        this.addTri(centerVert, loop[next], loop[i], zone);
      }
    }
  }

  /**
   * Zipper-stitch two open polyline chains `outerChain` and `innerChain` (with different vertex counts)
   * between matching start/end corners, consuming every edge exactly once.
   * When outerChain goes CCW on outside and innerChain goes CCW on inside:
   * flip=false gives +Z normal, flip=true gives -Z normal.
   */
  stitchOpenChains(
    outerChain: number[],
    innerChain: number[],
    zone: FitZone,
    flip = false
  ): void {
    const aLen = outerChain.length - 1;
    const bLen = innerChain.length - 1;
    let i = 0;
    let j = 0;
    while (i < aLen || j < bLen) {
      const advanceOuter =
        j === bLen || (i < aLen && (i + 0.5) / aLen <= (j + 0.5) / bLen);
      if (advanceOuter) {
        const v0 = outerChain[i];
        const v1 = outerChain[i + 1];
        const v2 = innerChain[j];
        if (!flip) this.addTri(v0, v1, v2, zone);
        else this.addTri(v0, v2, v1, zone);
        i++;
      } else {
        const v0 = outerChain[i];
        const v1 = innerChain[j + 1];
        const v2 = innerChain[j];
        if (!flip) this.addTri(v0, v1, v2, zone);
        else this.addTri(v0, v2, v1, zone);
        j++;
      }
    }
  }

  /**
   * Add a watertight standalone closed axis-aligned box [x0,x1] x [y0,y1] x [z0,z1]
   * with individual face zones.
   */
  addBox(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    zones: {
      top?: FitZone;
      bottom?: FitZone;
      sides?: FitZone;
      front?: FitZone;
      back?: FitZone;
      left?: FitZone;
      right?: FitZone;
    }
  ): void {
    const zTop = zones.top ?? 'body';
    const zBot = zones.bottom ?? 'body';
    const zSides = zones.sides ?? 'body';
    const v000 = this.addVertex(x0, y0, z0);
    const v100 = this.addVertex(x1, y0, z0);
    const v110 = this.addVertex(x1, y1, z0);
    const v010 = this.addVertex(x0, y1, z0);
    const v001 = this.addVertex(x0, y0, z1);
    const v101 = this.addVertex(x1, y0, z1);
    const v111 = this.addVertex(x1, y1, z1);
    const v011 = this.addVertex(x0, y1, z1);

    // Bottom (-Z)
    this.addQuad(v000, v010, v110, v100, zBot);
    // Top (+Z)
    this.addQuad(v001, v101, v111, v011, zTop);
    // Front (-Y)
    this.addQuad(v000, v100, v101, v001, zones.front ?? zSides);
    // Back (+Y)
    this.addQuad(v110, v010, v011, v111, zones.back ?? zSides);
    // Left (-X)
    this.addQuad(v010, v000, v001, v011, zones.left ?? zSides);
    // Right (+X)
    this.addQuad(v100, v110, v111, v101, zones.right ?? zSides);
  }

  /**
   * Extrude a horizontal stud UP (+Z) starting from an existing CCW base circle `baseLoop` at `zBase`.
   * Seamlessly stitches into the parent top cell without self-intersections!
   */
  extrudeStudFromLoop(
    baseLoop: number[],
    cx: number,
    cy: number,
    zBase: number,
    radius: number,
    height: number,
    chamfer: number,
    hollow: boolean,
    hollowInnerRadius: number,
    zone: FitZone = 'studs',
    startAngle = -Math.PI * 0.75
  ): void {
    const segs = baseLoop.length;
    const ch = Math.min(chamfer, height * 0.45, radius * 0.25);
    const zTop = zBase + height;

    let topOuterLoop: number[];
    if (ch > 0.01) {
      const shoulderLoop = this.circleLoopXY(cx, cy, zTop - ch, radius, segs, startAngle);
      this.stitchLoops(baseLoop, shoulderLoop, zone, false);
      topOuterLoop = this.circleLoopXY(cx, cy, zTop, radius - ch, segs, startAngle);
      this.stitchLoops(shoulderLoop, topOuterLoop, zone, false);
    } else {
      topOuterLoop = this.circleLoopXY(cx, cy, zTop, radius, segs, startAngle);
      this.stitchLoops(baseLoop, topOuterLoop, zone, false);
    }

    if (hollow && hollowInnerRadius > 0.3 && hollowInnerRadius < radius - ch - 0.15) {
      const topInnerLoop = this.circleLoopXY(cx, cy, zTop, hollowInnerRadius, segs, startAngle);
      this.stitchLoops(topOuterLoop, topInnerLoop, zone, false);
      const botInnerLoop = this.circleLoopXY(cx, cy, zBase, hollowInnerRadius, segs, startAngle);
      this.stitchLoops(topInnerLoop, botInnerLoop, 'tubeInner', false);
      const cBot = this.addVertex(cx, cy, zBase);
      this.capLoop(botInnerLoop, cBot, 'body', false);
    } else {
      const cTop = this.addVertex(cx, cy, zTop);
      this.capLoop(topOuterLoop, cTop, zone, false);
    }
  }

  /**
   * Extrude a hollow underside anti-stud tube DOWN (-Z) from an existing CCW loop `ceilOuterLoop` on the -Z ceiling at `zCeil`.
   * Pairs seamlessly with the ceiling face!
   */
  extrudeUndersideTubeFromLoop(
    ceilOuterLoop: number[],
    cx: number,
    cy: number,
    zCeil: number,
    zBot: number,
    outerRadius: number,
    innerRadius: number
  ): void {
    const segs = ceilOuterLoop.length;
    const botOuterLoop = this.circleLoopXY(cx, cy, zBot, outerRadius, segs);
    // Outer wall: lower ring botOuterLoop -> upper ring ceilOuterLoop, outward normal (flip=false)
    this.stitchLoops(botOuterLoop, ceilOuterLoop, 'tubes', false);

    if (innerRadius > 0.3 && innerRadius < outerRadius - 0.15) {
      const botInnerLoop = this.circleLoopXY(cx, cy, zBot, innerRadius, segs);
      // Bottom annulus facing -Z (flip=true)
      this.stitchLoops(botOuterLoop, botInnerLoop, 'tubes', true);
      const ceilInnerLoop = this.circleLoopXY(cx, cy, zCeil, innerRadius, segs);
      // Inner bore wall facing INWARD: botInnerLoop -> ceilInnerLoop with flip=true
      this.stitchLoops(botInnerLoop, ceilInnerLoop, 'tubeInner', true);
      // Bore ceiling cap at zCeil facing -Z (flip=true)
      const cTop = this.addVertex(cx, cy, zCeil);
      this.capLoop(ceilInnerLoop, cTop, 'body', true);
    } else {
      // Solid underside pin (for 1xN bricks)
      const cBot = this.addVertex(cx, cy, zBot);
      this.capLoop(botOuterLoop, cBot, 'tubes', true);
    }
  }

  /** Scale all vertices uniformly (and re-center XY, keep bottom at z=0) */
  scaleAndGround(scale: number): void {
    if (this.coords.length === 0) return;
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity;
    for (let i = 0; i < this.coords.length; i += 3) {
      const x = this.coords[i] * scale;
      const y = this.coords[i + 1] * scale;
      const z = this.coords[i + 2] * scale;
      this.coords[i] = x;
      this.coords[i + 1] = y;
      this.coords[i + 2] = z;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    for (let i = 0; i < this.coords.length; i += 3) {
      this.coords[i] -= cx;
      this.coords[i + 1] -= cy;
      this.coords[i + 2] -= minZ;
    }
  }

  /** Finalize mesh and run full topological manifold + volume analysis */
  build(scale = 1.0): BrickMeshData {
    if (Math.abs(scale - 1.0) > 1e-6) {
      this.scaleAndGround(scale);
    } else {
      this.scaleAndGround(1.0);
    }

    const positions = new Float32Array(this.coords);
    const indices = new Uint32Array(this.indices);
    const triCount = indices.length / 3;

    // Bounding box
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    // Signed volume & directed half-edge manifold audit
    let signedVol6 = 0;
    const edgeCounts = new Map<string, number>();
    const zoneSet = new Set<FitZone>();

    for (let t = 0; t < triCount; t++) {
      const a = indices[t * 3];
      const b = indices[t * 3 + 1];
      const c = indices[t * 3 + 2];
      zoneSet.add(this.zones[t]);

      const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
      const bx = positions[b * 3], by = positions[b * 3 + 1], bz = positions[b * 3 + 2];
      const cx = positions[c * 3], cy = positions[c * 3 + 1], cz = positions[c * 3 + 2];

      signedVol6 +=
        ax * (by * cz - bz * cy) +
        ay * (bz * cx - bx * cz) +
        az * (bx * cy - by * cx);

      const e1 = `${a}:${b}`;
      const e2 = `${b}:${c}`;
      const e3 = `${c}:${a}`;
      edgeCounts.set(e1, (edgeCounts.get(e1) ?? 0) + 1);
      edgeCounts.set(e2, (edgeCounts.get(e2) ?? 0) + 1);
      edgeCounts.set(e3, (edgeCounts.get(e3) ?? 0) + 1);
    }

    let boundaryEdges = 0;
    let nonManifoldEdges = 0;
    for (const [key, count] of edgeCounts.entries()) {
      const [u, v] = key.split(':');
      const revCount = edgeCounts.get(`${v}:${u}`) ?? 0;
      if (count > 1) {
        nonManifoldEdges += count - 1;
      }
      if (revCount === 0) {
        boundaryEdges++;
      } else if (revCount > 1) {
        nonManifoldEdges++;
      }
    }

    const volumeMm3 = Math.abs(signedVol6) / 6.0;
    const volumeCm3 = volumeMm3 / 1000.0;
    // FDM PLA density = 1.24 g/cm^3; thin-walled bricks print ~95% dense + tiny brim/prime overhead
    const filamentGrams = Math.max(0.15, volumeCm3 * 1.24 * 1.05);
    // Reference Bambu P1S print time estimate (minutes): ~3.8 min/g + 1.2 min fixed overhead
    const printMinutes = Math.max(2, Math.round(filamentGrams * 3.8 + 1.2));

    const stats: MeshStats = {
      triangles: triCount,
      vertices: positions.length / 3,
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
      positions,
      indices,
      triangleZones: [...this.zones],
      stats,
    };
  }
}
