import type { BrickMeshData, BrickSpec, FitSettings, FitZone } from '../types/brick';
import { MeshBuilder } from './meshBuilder';

// Standard LEGO mechanical constants (mm)
export const PITCH = 8.0;
export const SIDE_CLEARANCE = 0.1;
export const PLATE_HEIGHT = 3.2;
export const WALL_THICKNESS = 1.5;
export const STUD_DIAMETER = 4.8;
export const STUD_HEIGHT = 1.7;
export const HOLLOW_STUD_ID = 3.2;
export const TUBE_OUTER_DIAMETER = 6.51;
export const TUBE_INNER_DIAMETER = 4.8;
export const PIN_1XN_DIAMETER = 3.18;
export const TECHNIC_PIN_HOLE_D = 4.85;
export const TECHNIC_COUNTERBORE_D = 6.1;
export const TECHNIC_COUNTERBORE_DEPTH = 0.75;
export const TECHNIC_AXLE_WIDTH = 1.8;
export const TECHNIC_AXLE_DIAMETER = 4.8;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeSegments(raw: number): number {
  // Must be multiple of 4, at least 16
  const valid = Math.max(16, Math.round(raw / 4) * 4);
  return valid;
}

/**
 * Compute grid breakpoints for `count` cells spanning `[-halfSpan, +halfSpan]`
 * with interior cuts aligned to LEGO pitch boundaries.
 */
function cellBreakpoints(count: number, halfSpan: number, pitch: number): number[] {
  const pts: number[] = [-halfSpan];
  for (let i = 1; i < count; i++) {
    pts.push((i - count / 2) * pitch);
  }
  pts.push(halfSpan);
  return pts;
}

/**
 * Helper to extract the 4 ordered sides of a CCW rectangle perimeter loop
 * with `nx` segments along bottom/top and `ny` segments along right/left.
 */
function splitRectPerimeter(loop: number[], nx: number, ny: number): [number[], number[], number[], number[]] {
  const total = loop.length;
  const s0: number[] = [];
  for (let i = 0; i <= nx; i++) s0.push(loop[i % total]);
  const s1: number[] = [];
  for (let i = 0; i <= ny; i++) s1.push(loop[(nx + i) % total]);
  const s2: number[] = [];
  for (let i = 0; i <= nx; i++) s2.push(loop[(nx + ny + i) % total]);
  const s3: number[] = [];
  for (let i = 0; i <= ny; i++) s3.push(loop[(2 * nx + ny + i) % total]);
  return [s0, s1, s2, s3];
}

/**
 * Build CCW boundary loop along the perimeter of a grid `xs[0..W] x ys[0..L]`
 * with `sub` equal subdivisions per cell edge, using arbitrary elevation `zFn(x,y)`.
 */
function buildGridPerimeterLoop(
  mb: MeshBuilder,
  xs: number[],
  ys: number[],
  sub: number,
  zFn: (x: number, y: number) => number
): number[] {
  const W = xs.length - 1;
  const L = ys.length - 1;
  const loop: number[] = [];

  // Bottom edge (y = ys[0], x increasing)
  for (let gx = 0; gx < W; gx++) {
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      const x = xs[gx] + (xs[gx + 1] - xs[gx]) * t;
      const y = ys[0];
      loop.push(mb.addVertex(x, y, zFn(x, y)));
    }
  }
  // Right edge (x = xs[W], y increasing)
  for (let gy = 0; gy < L; gy++) {
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      const x = xs[W];
      const y = ys[gy] + (ys[gy + 1] - ys[gy]) * t;
      loop.push(mb.addVertex(x, y, zFn(x, y)));
    }
  }
  // Top edge (y = ys[L], x decreasing)
  for (let gx = W - 1; gx >= 0; gx--) {
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      const x = xs[gx + 1] - (xs[gx + 1] - xs[gx]) * t;
      const y = ys[L];
      loop.push(mb.addVertex(x, y, zFn(x, y)));
    }
  }
  // Left edge (x = xs[0], y decreasing)
  for (let gy = L - 1; gy >= 0; gy--) {
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      const x = xs[0];
      const y = ys[gy + 1] - (ys[gy + 1] - ys[gy]) * t;
      loop.push(mb.addVertex(x, y, zFn(x, y)));
    }
  }
  return loop;
}

/**
 * Add an underside cavity inside `[-ix/2, +ix/2] x [-iy/2, +iy/2]` from `z = 0` up to `zCeil`,
 * complete with exact stitched underside tubes (for >=2x2) or solid pins (for 1xN),
 * and zipper-stitched bottom rim to the provided `outerBotLoop`.
 */
function addRectangularUndersideCavity(
  mb: MeshBuilder,
  W: number,
  L: number,
  ix: number,
  iy: number,
  zCeil: number,
  p: number,
  rTubeOut: number,
  rTubeIn: number,
  rPin1xN: number,
  segs: number,
  outerBotLoop: number[],
  outerNx: number,
  outerNy: number
): void {
  const sub = segs / 4;
  let txs: number[];
  let tys: number[];
  let innerNx: number;
  let innerNy: number;

  if (W >= 2 && L >= 2) {
    // Hollow underside anti-stud tubes at (W-1) x (L-1) interior grid intersections
    txs = cellBreakpoints(W - 1, ix / 2, p);
    tys = cellBreakpoints(L - 1, iy / 2, p);
    innerNx = (W - 1) * sub;
    innerNy = (L - 1) * sub;

    for (let gx = 0; gx < W - 1; gx++) {
      for (let gy = 0; gy < L - 1; gy++) {
        const cx = (gx - (W - 2) / 2) * p;
        const cy = (gy - (L - 2) / 2) * p;
        const cellRect = mb.rectLoopXY(txs[gx], txs[gx + 1], tys[gy], tys[gy + 1], zCeil, sub);
        const maxR = Math.min(
          cx - txs[gx],
          txs[gx + 1] - cx,
          cy - tys[gy],
          tys[gy + 1] - cy
        ) - 0.15;
        const rOut = clamp(rTubeOut, 0.8, Math.max(0.9, maxR));
        const rIn = clamp(rTubeIn, 0.4, rOut - 0.35);
        const tubeTopLoop = mb.circleLoopXY(cx, cy, zCeil, rOut, segs);
        // Ceiling face around tube (-Z normal, flip=true)
        mb.stitchLoops(cellRect, tubeTopLoop, 'body', true);
        // Extrude hollow tube down to z=0
        mb.extrudeUndersideTubeFromLoop(tubeTopLoop, cx, cy, zCeil, 0, rOut, rIn);
      }
    }
  } else if (W === 1 && L >= 2) {
    // 1 x L solid underside pins along Y
    txs = [-ix / 2, ix / 2];
    tys = cellBreakpoints(L - 1, iy / 2, p);
    innerNx = sub;
    innerNy = (L - 1) * sub;

    for (let gy = 0; gy < L - 1; gy++) {
      const cx = 0;
      const cy = (gy - (L - 2) / 2) * p;
      const cellRect = mb.rectLoopXY(txs[0], txs[1], tys[gy], tys[gy + 1], zCeil, sub);
      const maxR = Math.min(ix / 2, cy - tys[gy], tys[gy + 1] - cy) - 0.15;
      const rPin = clamp(rPin1xN, 0.5, Math.max(0.6, maxR));
      const pinTopLoop = mb.circleLoopXY(cx, cy, zCeil, rPin, segs);
      mb.stitchLoops(cellRect, pinTopLoop, 'body', true);
      mb.extrudeUndersideTubeFromLoop(pinTopLoop, cx, cy, zCeil, 0, rPin, 0);
    }
  } else if (L === 1 && W >= 2) {
    // W x 1 solid underside pins along X
    txs = cellBreakpoints(W - 1, ix / 2, p);
    tys = [-iy / 2, iy / 2];
    innerNx = (W - 1) * sub;
    innerNy = sub;

    for (let gx = 0; gx < W - 1; gx++) {
      const cx = (gx - (W - 2) / 2) * p;
      const cy = 0;
      const cellRect = mb.rectLoopXY(txs[gx], txs[gx + 1], tys[0], tys[1], zCeil, sub);
      const maxR = Math.min(iy / 2, cx - txs[gx], txs[gx + 1] - cx) - 0.15;
      const rPin = clamp(rPin1xN, 0.5, Math.max(0.6, maxR));
      const pinTopLoop = mb.circleLoopXY(cx, cy, zCeil, rPin, segs);
      mb.stitchLoops(cellRect, pinTopLoop, 'body', true);
      mb.extrudeUndersideTubeFromLoop(pinTopLoop, cx, cy, zCeil, 0, rPin, 0);
    }
  } else {
    // 1 x 1 cavity: clean flat ceiling
    txs = [-ix / 2, ix / 2];
    tys = [-iy / 2, iy / 2];
    innerNx = 1;
    innerNy = 1;
    const v00 = mb.addVertex(-ix / 2, -iy / 2, zCeil);
    const v10 = mb.addVertex(ix / 2, -iy / 2, zCeil);
    const v11 = mb.addVertex(ix / 2, iy / 2, zCeil);
    const v01 = mb.addVertex(-ix / 2, iy / 2, zCeil);
    // -Z normal
    mb.addQuad(v00, v01, v11, v10, 'body');
  }

  const innerSub = innerNx === 1 && innerNy === 1 ? 1 : sub;
  const innerTopLoop = buildGridPerimeterLoop(mb, txs, tys, innerSub, () => zCeil);
  const innerBotLoop = buildGridPerimeterLoop(mb, txs, tys, innerSub, () => 0);

  // Inner cavity walls (facing INWARD -> flip=true)
  mb.stitchLoops(innerBotLoop, innerTopLoop, 'innerWalls', true);

  // Bottom rim connecting outerBotLoop -> innerBotLoop (facing -Z -> flip=true)
  const outerSides = splitRectPerimeter(outerBotLoop, outerNx, outerNy);
  const innerSides = splitRectPerimeter(innerBotLoop, innerNx, innerNy);
  for (let side = 0; side < 4; side++) {
    mb.stitchOpenChains(outerSides[side], innerSides[side], 'body', true);
  }
}

/**
 * Standard rectangular Brick / Plate / Tile / Baseplate / Jumper / TextTile
 */
function buildStandardRectangular(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const W = clamp(Math.round(spec.width), 1, 32);
  const L = clamp(Math.round(spec.length), 1, 32);
  const isBaseplate = spec.family === 'baseplate';
  const isTile = spec.family === 'tile' || spec.family === 'textTile';
  const isJumper = spec.family === 'jumper';

  const H = isBaseplate ? 1.3 * s : spec.heightPlates * PLATE_HEIGHT * s;
  const roof = Math.min(H * 0.45, (spec.heightPlates <= 1 ? 1.0 : 1.2) * s);
  const ox = Math.max(2.4, W * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const oy = Math.max(2.4, L * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.55 * s, Math.min(ox, oy) * 0.35);
  const ix = ox - 2 * wallEff;
  const iy = oy - 2 * wallEff;

  const rStud = clamp((STUD_DIAMETER * s + fit.studs) / 2, 0.6, p * 0.42);
  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rHollow = clamp((HOLLOW_STUD_ID * s - fit.tubeInner) / 2, 0.4, rStud - 0.35);
  const rTubeOut = (TUBE_OUTER_DIAMETER * s + fit.tubes) / 2;
  const rTubeIn = (TUBE_INNER_DIAMETER * s - fit.tubeInner) / 2;
  const rPin1xN = (PIN_1XN_DIAMETER * s + fit.tubes) / 2;

  let outerTopLoop: number[];
  let outerBotLoop: number[];
  let outerNx: number;
  let outerNy: number;

  if (isTile) {
    // Smooth top tile (no studs)
    const xs = [-ox / 2, ox / 2];
    const ys = [-oy / 2, oy / 2];
    outerNx = 1;
    outerNy = 1;
    outerTopLoop = buildGridPerimeterLoop(mb, xs, ys, 1, () => H);
    outerBotLoop = buildGridPerimeterLoop(mb, xs, ys, 1, () => 0);
    // Flat top (+Z)
    mb.addQuad(outerTopLoop[0], outerTopLoop[1], outerTopLoop[2], outerTopLoop[3], 'body');
  } else if (isJumper) {
    // Jumper plate: centered stud(s) offset by half pitch
    const countX = W >= 2 && L === 1 ? W - 1 : 1;
    const countY = L >= 2 && W === 1 ? L - 1 : 1;
    const xs = cellBreakpoints(countX, ox / 2, p);
    const ys = cellBreakpoints(countY, oy / 2, p);
    outerNx = countX * sub;
    outerNy = countY * sub;

    for (let gx = 0; gx < countX; gx++) {
      for (let gy = 0; gy < countY; gy++) {
        const cx = (gx - (countX - 1) / 2) * p;
        const cy = (gy - (countY - 1) / 2) * p;
        const cellRect = mb.rectLoopXY(xs[gx], xs[gx + 1], ys[gy], ys[gy + 1], H, sub);
        const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs);
        mb.stitchLoops(cellRect, studBase, 'body', false);
        mb.extrudeStudFromLoop(
          studBase,
          cx,
          cy,
          H,
          rStud,
          studH,
          chamfer,
          spec.hollowStuds ?? true,
          rHollow,
          'studs'
        );
      }
    }
    outerTopLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => H);
    outerBotLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => 0);
  } else {
    // Full W x L stud grid
    const xs = cellBreakpoints(W, ox / 2, p);
    const ys = cellBreakpoints(L, oy / 2, p);
    outerNx = W * sub;
    outerNy = L * sub;

    for (let gx = 0; gx < W; gx++) {
      for (let gy = 0; gy < L; gy++) {
        const cx = (gx - (W - 1) / 2) * p;
        const cy = (gy - (L - 1) / 2) * p;
        const cellRect = mb.rectLoopXY(xs[gx], xs[gx + 1], ys[gy], ys[gy + 1], H, sub);
        const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs);
        mb.stitchLoops(cellRect, studBase, 'body', false);
        mb.extrudeStudFromLoop(
          studBase,
          cx,
          cy,
          H,
          rStud,
          studH,
          chamfer,
          !!spec.hollowStuds,
          rHollow,
          'studs'
        );
      }
    }
    outerTopLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => H);
    outerBotLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => 0);
  }

  // Outer perimeter walls
  mb.stitchLoops(outerBotLoop, outerTopLoop, 'outerWalls', false);

  if (isBaseplate) {
    // Baseplate has a solid flat bottom (-Z)
    const cBot = mb.addVertex(0, 0, 0);
    mb.capLoop(outerBotLoop, cBot, 'body', true);
  } else {
    addRectangularUndersideCavity(
      mb,
      W,
      L,
      ix,
      iy,
      H - roof,
      p,
      rTubeOut,
      rTubeIn,
      rPin1xN,
      segs,
      outerBotLoop,
      outerNx,
      outerNy
    );
  }

  // Optional raised vector text on textTile
  if (spec.family === 'textTile' && spec.customText) {
    addEmbossedText(mb, spec.customText, ox, oy, H, 0.8 * s);
  }
}

/**
 * SNOT Brick (e.g., 87087 Brick 1x1 w/ 1 Side Stud, 4733 w/ 4 Side Studs, 11211 1x2 w/ 2 Side Studs)
 * Watertight side studs stitched cleanly directly into the outer wall panels!
 */
function buildSnotBrick(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const W = clamp(Math.round(spec.width), 1, 4);
  const L = clamp(Math.round(spec.length), 1, 4);
  const H = spec.heightPlates * PLATE_HEIGHT * s;
  const roof = 1.2 * s;

  const ox = Math.max(2.4, W * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const oy = Math.max(2.4, L * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.55 * s, Math.min(ox, oy) * 0.35);
  const ix = ox - 2 * wallEff;
  const iy = oy - 2 * wallEff;

  const rStud = clamp((STUD_DIAMETER * s + fit.studs) / 2, 0.6, p * 0.4);
  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rHollow = clamp((HOLLOW_STUD_ID * s - fit.tubeInner) / 2, 0.4, rStud - 0.35);
  const rTubeOut = (TUBE_OUTER_DIAMETER * s + fit.tubes) / 2;
  const rTubeIn = (TUBE_INNER_DIAMETER * s - fit.tubeInner) / 2;
  const rPin1xN = (PIN_1XN_DIAMETER * s + fit.tubes) / 2;

  const xs = cellBreakpoints(W, ox / 2, p);
  const ys = cellBreakpoints(L, oy / 2, p);

  // Top studded grid
  for (let gx = 0; gx < W; gx++) {
    for (let gy = 0; gy < L; gy++) {
      const cx = (gx - (W - 1) / 2) * p;
      const cy = (gy - (L - 1) / 2) * p;
      const cellRect = mb.rectLoopXY(xs[gx], xs[gx + 1], ys[gy], ys[gy + 1], H, sub);
      const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs);
      mb.stitchLoops(cellRect, studBase, 'body', false);
      mb.extrudeStudFromLoop(studBase, cx, cy, H, rStud, studH, chamfer, !!spec.hollowStuds, rHollow, 'studs');
    }
  }

  // Helper to build a vertical wall panel on face with optional centered side stud!
  // Coordinate frame: origin=(ox0,oy0,0), uVec goes along width [0..panelW], vVec goes along +Z [0..H], nVec points OUTWARD!
  const addWallPanel = (
    p0: [number, number, number],
    uVec: [number, number, number],
    panelW: number,
    hasSideStud: boolean
  ) => {
    const nx = uVec[1];
    const ny = -uVec[0];
    const pt = (u: number, v: number, n: number) =>
      mb.addVertex(
        p0[0] + uVec[0] * u + nx * n,
        p0[1] + uVec[1] * u + ny * n,
        p0[2] + v
      );

    // Outer rectangle CCW when looking from outside (+n):
    // Bottom (0->panelW, v=0), Right (u=panelW, 0->H), Top (panelW->0, v=H), Left (u=0, H->0)
    const rectLoop: number[] = [];
    for (let i = 0; i < sub; i++) rectLoop.push(pt((panelW * i) / sub, 0, 0));
    for (let i = 0; i < sub; i++) rectLoop.push(pt(panelW, (H * i) / sub, 0));
    for (let i = 0; i < sub; i++) rectLoop.push(pt(panelW * (1 - i / sub), H, 0));
    for (let i = 0; i < sub; i++) rectLoop.push(pt(0, H * (1 - i / sub), 0));

    if (!hasSideStud) {
      // Fan cleanly from center so edge divisions match adjacent panels 1:1
      const c = pt(panelW * 0.5, H * 0.5, 0);
      mb.capLoop(rectLoop, c, 'outerWalls', false);
      return;
    }

    const cu = panelW * 0.5;
    const cv = H * 0.5;
    const r = clamp(rStud, 0.8, Math.min(panelW, H) * 0.42);
    const circleAt = (rad: number, dist: number) => {
      const ring: number[] = [];
      const startAngle = -Math.PI * 0.75;
      for (let i = 0; i < segs; i++) {
        const a = startAngle + (i / segs) * Math.PI * 2;
        ring.push(pt(cu + Math.cos(a) * rad, cv + Math.sin(a) * rad, dist));
      }
      return ring;
    };

    const baseRing = circleAt(r, 0);
    mb.stitchLoops(rectLoop, baseRing, 'outerWalls', false);

    const ch = Math.min(chamfer, studH * 0.4, r * 0.25);
    const shRing = circleAt(r, studH - ch);
    const topRing = circleAt(r - ch, studH);
    mb.stitchLoops(baseRing, shRing, 'studs', false);
    mb.stitchLoops(shRing, topRing, 'studs', false);
    const cTip = pt(cu, cv, studH);
    mb.capLoop(topRing, cTip, 'studs', false);
  };

  const snotSides = spec.snotSides ?? 1;
  // Front face (-Y): always gets side stud(s)
  for (let gx = 0; gx < W; gx++) {
    addWallPanel([xs[gx], -oy / 2, 0], [1, 0, 0], xs[gx + 1] - xs[gx], true);
  }
  // Right face (+X): gets stud if snotSides === 4
  for (let gy = 0; gy < L; gy++) {
    addWallPanel([ox / 2, ys[gy], 0], [0, 1, 0], ys[gy + 1] - ys[gy], snotSides >= 4);
  }
  // Back face (+Y): gets stud if snotSides >= 2
  for (let gx = W - 1; gx >= 0; gx--) {
    addWallPanel([xs[gx + 1], oy / 2, 0], [-1, 0, 0], xs[gx + 1] - xs[gx], snotSides >= 2);
  }
  // Left face (-X): gets stud if snotSides >= 4
  for (let gy = L - 1; gy >= 0; gy--) {
    addWallPanel([-ox / 2, ys[gy + 1], 0], [0, -1, 0], ys[gy + 1] - ys[gy], snotSides >= 4);
  }

  const outerBotLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => 0);
  addRectangularUndersideCavity(
    mb,
    W,
    L,
    ix,
    iy,
    H - roof,
    p,
    rTubeOut,
    rTubeIn,
    rPin1xN,
    segs,
    outerBotLoop,
    W * sub,
    L * sub
  );
}

/**
 * Standard Slope & Cheese Slope (e.g., 3039 45° 2x2, 3040 45° 2x1, 3298 33° 3x2, 54200 1x1 Cheese)
 */
function buildSlope(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const W = clamp(Math.round(spec.width), 1, 8);
  const L = clamp(Math.round(spec.length), 1, 6);
  const H = spec.heightPlates * PLATE_HEIGHT * s;
  const roof = Math.min(H * 0.4, 1.2 * s);
  const topRows = clamp(spec.slopeStudRow ?? (L >= 2 ? 1 : 0), 0, L - 1);
  const zLip = clamp(topRows === 0 ? 0.9 * s : 1.6 * s, 0.6 * s, H * 0.45);

  const ox = Math.max(2.4, W * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const oy = Math.max(2.4, L * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.55 * s, Math.min(ox, oy) * 0.35);
  const ix = ox - 2 * wallEff;
  const iy = oy - 2 * wallEff;

  const rStud = clamp((STUD_DIAMETER * s + fit.studs) / 2, 0.6, p * 0.42);
  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rHollow = clamp((HOLLOW_STUD_ID * s - fit.tubeInner) / 2, 0.4, rStud - 0.35);
  const rTubeOut = (TUBE_OUTER_DIAMETER * s + fit.tubes) / 2;
  const rTubeIn = (TUBE_INNER_DIAMETER * s - fit.tubeInner) / 2;
  const rPin1xN = (PIN_1XN_DIAMETER * s + fit.tubes) / 2;

  const xs = cellBreakpoints(W, ox / 2, p);
  const ys = cellBreakpoints(L, oy / 2, p);
  // Slope runs along Y from ys[0] (front, low z=zLip) up to ySplit (high z=H), then flat for topRows
  const slopeRows = L - topRows;
  const ySplit = ys[slopeRows];

  const zTopFn = (_x: number, y: number): number => {
    if (y >= ySplit - 1e-6) return H;
    const t = clamp((y - ys[0]) / Math.max(0.1, ySplit - ys[0]), 0, 1);
    return zLip + (H - zLip) * t;
  };

  // Top grid cells: front `slopeRows` are sloped ramp quads; back `topRows` have studs!
  for (let gx = 0; gx < W; gx++) {
    for (let gy = 0; gy < L; gy++) {
      if (gy < slopeRows) {
        // Subdivided ramp cell so edges share vertices 1:1 with adjacent cells & walls
        const x0 = xs[gx], x1 = xs[gx + 1];
        const y0 = ys[gy], y1 = ys[gy + 1];
        for (let ixSub = 0; ixSub < sub; ixSub++) {
          const xa = x0 + ((x1 - x0) * ixSub) / sub;
          const xb = x0 + ((x1 - x0) * (ixSub + 1)) / sub;
          for (let iySub = 0; iySub < sub; iySub++) {
            const ya = y0 + ((y1 - y0) * iySub) / sub;
            const yb = y0 + ((y1 - y0) * (iySub + 1)) / sub;
            const v00 = mb.addVertex(xa, ya, zTopFn(xa, ya));
            const v10 = mb.addVertex(xb, ya, zTopFn(xb, ya));
            const v11 = mb.addVertex(xb, yb, zTopFn(xb, yb));
            const v01 = mb.addVertex(xa, yb, zTopFn(xa, yb));
            mb.addQuad(v00, v10, v11, v01, 'body');
          }
        }
      } else {
        // Flat stud cell at z = H
        const cx = (gx - (W - 1) / 2) * p;
        const cy = (gy - (L - 1) / 2) * p;
        const cellRect = mb.rectLoopXY(xs[gx], xs[gx + 1], ys[gy], ys[gy + 1], H, sub);
        const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs);
        mb.stitchLoops(cellRect, studBase, 'body', false);
        mb.extrudeStudFromLoop(studBase, cx, cy, H, rStud, studH, chamfer, !!spec.hollowStuds, rHollow, 'studs');
      }
    }
  }

  // Outer perimeter walls (connect z=0 up to zTopFn(x,y))
  const outerTopLoop = buildGridPerimeterLoop(mb, xs, ys, sub, zTopFn);
  const outerBotLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => 0);
  mb.stitchLoops(outerBotLoop, outerTopLoop, 'outerWalls', false);

  // Inner underside cavity: keep cavity ceiling safely below the lowest ramp point inside `[-iy/2, +iy/2]`
  const minRampInside = zTopFn(0, -iy / 2);
  const zCeil = clamp(Math.min(H - roof, minRampInside - 0.9 * s), 0.7 * s, H - roof);

  if (zCeil > 1.2 * s) {
    addRectangularUndersideCavity(
      mb,
      W,
      L,
      ix,
      iy,
      zCeil,
      p,
      rTubeOut,
      rTubeIn,
      rPin1xN,
      segs,
      outerBotLoop,
      W * sub,
      L * sub
    );
  } else {
    // Very thin cheese slope: shallow flat cavity under the high end or clean recessed solid base
    const innerTopLoop = buildGridPerimeterLoop(mb, [-ix / 2, ix / 2], [-iy / 2, iy / 2], 1, () => Math.max(0.6 * s, zCeil));
    const innerBotLoop = buildGridPerimeterLoop(mb, [-ix / 2, ix / 2], [-iy / 2, iy / 2], 1, () => 0);
    mb.addQuad(innerTopLoop[0], innerTopLoop[3], innerTopLoop[2], innerTopLoop[1], 'body');
    mb.stitchLoops(innerBotLoop, innerTopLoop, 'innerWalls', true);
    const outerSides = splitRectPerimeter(outerBotLoop, W * sub, L * sub);
    const innerSides = splitRectPerimeter(innerBotLoop, 1, 1);
    for (let side = 0; side < 4; side++) {
      mb.stitchOpenChains(outerSides[side], innerSides[side], 'body', true);
    }
  }
}

/**
 * Inverted Slope (e.g., 3660 Inverted Slope 45° 2x2, 3665 2x1, 3747 3x2)
 * Full flat studded top at z = H; bottom sits on back 1-stud row while front underside slopes up!
 */
function buildInvertedSlope(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const W = clamp(Math.round(spec.width), 1, 6);
  const L = clamp(Math.round(spec.length), 2, 6);
  const H = spec.heightPlates * PLATE_HEIGHT * s;
  const zFrontEdge = H - 1.6 * s;

  const ox = Math.max(2.4, W * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const oy = Math.max(2.4, L * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.55 * s, Math.min(ox, oy) * 0.35);
  const rStud = clamp((STUD_DIAMETER * s + fit.studs) / 2, 0.6, p * 0.42);
  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rHollow = clamp((HOLLOW_STUD_ID * s - fit.tubeInner) / 2, 0.4, rStud - 0.35);

  const xs = cellBreakpoints(W, ox / 2, p);
  const ys = cellBreakpoints(L, oy / 2, p);
  const yBaseStart = ys[L - 1]; // Back 1-stud row sits flat on z=0

  const zBotFn = (_x: number, y: number): number => {
    if (y >= yBaseStart - 1e-6) return 0;
    const t = clamp((yBaseStart - y) / Math.max(0.1, yBaseStart - ys[0]), 0, 1);
    return zFrontEdge * t;
  };

  // Full flat studded top at z = H
  for (let gx = 0; gx < W; gx++) {
    for (let gy = 0; gy < L; gy++) {
      const cx = (gx - (W - 1) / 2) * p;
      const cy = (gy - (L - 1) / 2) * p;
      const cellRect = mb.rectLoopXY(xs[gx], xs[gx + 1], ys[gy], ys[gy + 1], H, sub);
      const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs);
      mb.stitchLoops(cellRect, studBase, 'body', false);
      mb.extrudeStudFromLoop(studBase, cx, cy, H, rStud, studH, chamfer, !!spec.hollowStuds, rHollow, 'studs');
    }
  }

  // Outer perimeter walls from zBotFn(x,y) up to H
  const outerTopLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => H);
  const outerBotLoop = buildGridPerimeterLoop(mb, xs, ys, sub, zBotFn);
  mb.stitchLoops(outerBotLoop, outerTopLoop, 'outerWalls', false);

  // Sloped front underside cells (gy = 0..L-2) + recessed back row cavity (gy = L-1)
  // Build front sloped underside surface covering [-ox/2, +ox/2] x [ys[0], yBaseStart]
  for (let gx = 0; gx < W; gx++) {
    for (let gy = 0; gy < L - 1; gy++) {
      const x0 = xs[gx], x1 = xs[gx + 1];
      const y0 = ys[gy], y1 = ys[gy + 1];
      for (let ixSub = 0; ixSub < sub; ixSub++) {
        const xa = x0 + ((x1 - x0) * ixSub) / sub;
        const xb = x0 + ((x1 - x0) * (ixSub + 1)) / sub;
        for (let iySub = 0; iySub < sub; iySub++) {
          const ya = y0 + ((y1 - y0) * iySub) / sub;
          const yb = y0 + ((y1 - y0) * (iySub + 1)) / sub;
          const v00 = mb.addVertex(xa, ya, zBotFn(xa, ya));
          const v10 = mb.addVertex(xb, ya, zBotFn(xb, ya));
          const v11 = mb.addVertex(xb, yb, zBotFn(xb, yb));
          const v01 = mb.addVertex(xa, yb, zBotFn(xa, yb));
          // Downward/front-facing normal (-Z/-Y)
          mb.addQuad(v00, v01, v11, v10, 'body');
        }
      }
    }
  }

  // Back base row [yBaseStart, +oy/2] at z=0 with genuine clutch recess cavity!
  const backOuterLoop = buildGridPerimeterLoop(mb, xs, [yBaseStart, ys[L]], sub, () => 0);
  const bx0 = -ox / 2 + wallEff;
  const bx1 = ox / 2 - wallEff;
  const by0 = yBaseStart + wallEff;
  const by1 = ys[L] - wallEff;
  const zCeil = H - 1.2 * s;
  const rPin = (PIN_1XN_DIAMETER * s + fit.tubes) / 2;

  if (W >= 2 && by1 - by0 > 1.2) {
    // 1xW pins inside back row cavity
    const txs = cellBreakpoints(W - 1, (bx1 - bx0) / 2, p);
    const tys = [by0, by1];
    for (let gx = 0; gx < W - 1; gx++) {
      const cx = (gx - (W - 2) / 2) * p;
      const cy = (by0 + by1) * 0.5;
      const cellRect = mb.rectLoopXY(txs[gx], txs[gx + 1], tys[0], tys[1], zCeil, sub);
      const maxR = Math.min((by1 - by0) * 0.45, cx - txs[gx], txs[gx + 1] - cx) - 0.15;
      const rP = clamp(rPin, 0.5, Math.max(0.6, maxR));
      const pinLoop = mb.circleLoopXY(cx, cy, zCeil, rP, segs);
      mb.stitchLoops(cellRect, pinLoop, 'body', true);
      mb.extrudeUndersideTubeFromLoop(pinLoop, cx, cy, zCeil, 0, rP, 0);
    }
    const innerTop = buildGridPerimeterLoop(mb, txs, tys, sub, () => zCeil);
    const innerBot = buildGridPerimeterLoop(mb, txs, tys, sub, () => 0);
    mb.stitchLoops(innerBot, innerTop, 'innerWalls', true);
    const oSides = splitRectPerimeter(backOuterLoop, W * sub, sub);
    const iSides = splitRectPerimeter(innerBot, (W - 1) * sub, sub);
    for (let side = 0; side < 4; side++) {
      mb.stitchOpenChains(oSides[side], iSides[side], 'body', true);
    }
  } else {
    const innerTop = buildGridPerimeterLoop(mb, [bx0, bx1], [by0, by1], 1, () => zCeil);
    const innerBot = buildGridPerimeterLoop(mb, [bx0, bx1], [by0, by1], 1, () => 0);
    mb.addQuad(innerTop[0], innerTop[3], innerTop[2], innerTop[1], 'body');
    mb.stitchLoops(innerBot, innerTop, 'innerWalls', true);
    const oSides = splitRectPerimeter(backOuterLoop, W * sub, sub);
    const iSides = splitRectPerimeter(innerBot, 1, 1);
    for (let side = 0; side < 4; side++) {
      mb.stitchOpenChains(oSides[side], iSides[side], 'body', true);
    }
  }
}

/**
 * Corner Brick / Corner Plate (L-shaped, e.g., 2357 Brick 2x2 Corner, 2420 Plate 2x2 Corner)
 */
function buildCornerBrick(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const H = spec.heightPlates * PLATE_HEIGHT * s;
  const roof = Math.min(H * 0.45, (spec.heightPlates <= 1 ? 1.0 : 1.2) * s);

  const ox = 2 * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls;
  const half = ox / 2;
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.6 * s, 2.2 * s);
  const rStud = clamp((STUD_DIAMETER * s + fit.studs) / 2, 0.6, p * 0.42);
  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rHollow = clamp((HOLLOW_STUD_ID * s - fit.tubeInner) / 2, 0.4, rStud - 0.35);

  // L-shape occupies 3 quadrants: SW (-half..0, -half..0), SE (0..half, -half..0), NW (-half..0, 0..half)
  // Cutout is NE (0..half, 0..half) shifted by clearance: inner corner at (0, 0)
  const cells: Array<[number, number, number, number, number, number]> = [
    [-half, 0, -half, 0, -p / 2, -p / 2], // SW
    [0, half, -half, 0, p / 2, -p / 2],   // SE
    [-half, 0, 0, half, -p / 2, p / 2],   // NW
  ];

  for (const [x0, x1, y0, y1, cx, cy] of cells) {
    const cellRect = mb.rectLoopXY(x0, x1, y0, y1, H, sub);
    const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs);
    mb.stitchLoops(cellRect, studBase, 'body', false);
    mb.extrudeStudFromLoop(studBase, cx, cy, H, rStud, studH, chamfer, !!spec.hollowStuds, rHollow, 'studs');
  }

  // Exact 6-segment CCW L-shape outer perimeter matching the 3 cell boundaries!
  const outerCorners: Array<[number, number, number]> = [
    [-half, -half, 2 * sub], // bottom edge SW->SE (length 2 cells)
    [half, -half, sub],      // right edge SE
    [half, 0, sub],          // inner notch horizontal right->center
    [0, 0, sub],             // inner notch vertical center->top
    [0, half, sub],          // top edge NW
    [-half, half, 2 * sub],  // left edge NW->SW (length 2 cells)
  ];

  const makeLPerimeter = (corners: Array<[number, number, number]>, z: number) => {
    const loop: number[] = [];
    const sides: number[][] = [];
    for (let c = 0; c < corners.length; c++) {
      const [x0, y0, divs] = corners[c];
      const [x1, y1] = corners[(c + 1) % corners.length];
      const side: number[] = [];
      for (let i = 0; i <= divs; i++) {
        const t = i / divs;
        const v = mb.addVertex(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z);
        side.push(v);
        if (i < divs) loop.push(v);
      }
      sides.push(side);
    }
    return { loop, sides };
  };

  const oTop = makeLPerimeter(outerCorners, H);
  const oBot = makeLPerimeter(outerCorners, 0);
  mb.stitchLoops(oBot.loop, oTop.loop, 'outerWalls', false);

  // Inner L-shaped cavity inset by wallEff from all 6 outer faces
  const zCeil = H - roof;
  const iCorners: Array<[number, number, number]> = [
    [-half + wallEff, -half + wallEff, 2],
    [half - wallEff, -half + wallEff, 1],
    [half - wallEff, -wallEff, 1],
    [-wallEff, -wallEff, 1],
    [-wallEff, half - wallEff, 1],
    [-half + wallEff, half - wallEff, 2],
  ];
  const iTop = makeLPerimeter(iCorners, zCeil);
  const iBot = makeLPerimeter(iCorners, 0);
  mb.stitchLoops(iBot.loop, iTop.loop, 'innerWalls', true);

  // Triangulate L-shaped inner ceiling (-Z normal) cleanly using 3 rectangles meeting at (-wallEff, -wallEff)
  const xL = -half + wallEff;
  const xM = -wallEff;
  const xR = half - wallEff;
  const yB = -half + wallEff;
  const yM = -wallEff;
  const yT = half - wallEff;
  // Wait: match vertices on bottom edge (-half+wallEff -> half-wallEff with 2 divs -> midpoint x=0)
  // Even cleaner: use exact vertex coordinates matching iCorners!
  const vSW = mb.addVertex(xL, yB, zCeil);
  const vBMid = mb.addVertex((xL + xR) / 2, yB, zCeil);
  const vSE = mb.addVertex(xR, yB, zCeil);
  const vER = mb.addVertex(xR, yM, zCeil);
  const vIn = mb.addVertex(xM, yM, zCeil);
  const vNT = mb.addVertex(xM, yT, zCeil);
  const vNW = mb.addVertex(xL, yT, zCeil);
  const vLMid = mb.addVertex(xL, (yB + yT) / 2, zCeil);
  // Fan every inner ceiling edge from concave corner `vIn` (since every point in L-shape is visible from `vIn`!)
  // Check visibility from vIn = (-wallEff, -wallEff): EVERY edge of the L-polygon is strictly visible from the reflex corner!
  mb.addTri(vIn, vSW, vLMid, 'body');
  mb.addTri(vIn, vLMid, vNW, 'body');
  mb.addTri(vIn, vNW, vNT, 'body');
  mb.addTri(vIn, vBMid, vSW, 'body');
  mb.addTri(vIn, vSE, vBMid, 'body');
  mb.addTri(vIn, vER, vSE, 'body');

  // Bottom rim: stitch all 6 matching sides!
  for (let side = 0; side < 6; side++) {
    mb.stitchOpenChains(oBot.sides[side], iBot.sides[side], 'body', true);
  }
}

/**
 * Round Brick & Round Plate (1x1: 3062b/6141, 2x2: 3941/4032, 4x4: 60474)
 */
function buildRoundBrickOrPlate(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const W = spec.width >= 4 ? 4 : spec.width >= 2 ? 2 : 1;
  const H = spec.heightPlates * PLATE_HEIGHT * s;
  const roof = Math.min(H * 0.45, (spec.heightPlates <= 1 ? 1.0 : 1.2) * s);

  const rOut = (W * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls) / 2;
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.55 * s, rOut * 0.45);
  const rIn = rOut - wallEff;
  const rStud = clamp((STUD_DIAMETER * s + fit.studs) / 2, 0.6, p * 0.42);
  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rHollow = clamp((HOLLOW_STUD_ID * s - fit.tubeInner) / 2, 0.4, rStud - 0.35);

  if (W === 1) {
    // 1x1 Round Brick / Plate: exact concentric cylinder
    const outerTop = mb.circleLoopXY(0, 0, H, rOut, segs);
    const outerBot = mb.circleLoopXY(0, 0, 0, rOut, segs);
    const studBase = mb.circleLoopXY(0, 0, H, rStud, segs);

    mb.stitchLoops(outerTop, studBase, 'body', false);
    mb.extrudeStudFromLoop(studBase, 0, 0, H, rStud, studH, chamfer, spec.hollowStuds ?? true, rHollow, 'studs');
    mb.stitchLoops(outerBot, outerTop, 'outerWalls', false);

    // Underside cavity
    const zCeil = H - roof;
    const innerTop = mb.circleLoopXY(0, 0, zCeil, rIn, segs);
    const innerBot = mb.circleLoopXY(0, 0, 0, rIn, segs);
    mb.stitchLoops(innerBot, innerTop, 'innerWalls', true);
    mb.stitchLoops(outerBot, innerBot, 'body', true);
    const cCeil = mb.addVertex(0, 0, zCeil);
    mb.capLoop(innerTop, cCeil, 'body', true);
    return;
  }

  // W === 2 or W === 4: 4 or 12 studs inside circular/superellipse perimeter!
  // For W === 2, superellipse exponent pExp = 2.6 keeps cardinal width exact (15.8 mm)
  // while smoothly encompassing all 4 diagonal studs at (+-4, +-4) with zero overhang!
  const pExp = W === 2 ? 2.65 : 2.0;
  const projectOuter = (x: number, y: number): [number, number] => {
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const norm = Math.pow(Math.pow(ax, pExp) + Math.pow(ay, pExp), 1 / pExp);
    if (norm < 1e-6) return [x, y];
    const scale = rOut / norm;
    return [x * scale, y * scale];
  };

  if (W === 2) {
    // 2x2 grid where outer perimeter vertices project smoothly onto the round profile!
    const half = rOut;
    const xs = [-half, 0, half];
    const ys = [-half, 0, half];
    const isOuter = (x: number, y: number) =>
      Math.abs(Math.abs(x) - half) < 1e-4 || Math.abs(Math.abs(y) - half) < 1e-4;
    const mapPt = (x: number, y: number): [number, number] =>
      isOuter(x, y) ? projectOuter(x, y) : [x, y];

    for (let gx = 0; gx < 2; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        const cx = (gx - 0.5) * p;
        const cy = (gy - 0.5) * p;
        // Build projected cell loop
        const x0 = xs[gx], x1 = xs[gx + 1], y0 = ys[gy], y1 = ys[gy + 1];
        const cellLoop: number[] = [];
        for (let i = 0; i < sub; i++) {
          const [px, py] = mapPt(x0 + ((x1 - x0) * i) / sub, y0);
          cellLoop.push(mb.addVertex(px, py, H));
        }
        for (let i = 0; i < sub; i++) {
          const [px, py] = mapPt(x1, y0 + ((y1 - y0) * i) / sub);
          cellLoop.push(mb.addVertex(px, py, H));
        }
        for (let i = 0; i < sub; i++) {
          const [px, py] = mapPt(x1 - ((x1 - x0) * i) / sub, y1);
          cellLoop.push(mb.addVertex(px, py, H));
        }
        for (let i = 0; i < sub; i++) {
          const [px, py] = mapPt(x0, y1 - ((y1 - y0) * i) / sub);
          cellLoop.push(mb.addVertex(px, py, H));
        }
        const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs);
        mb.stitchLoops(cellLoop, studBase, 'body', false);
        mb.extrudeStudFromLoop(studBase, cx, cy, H, rStud, studH, chamfer, !!spec.hollowStuds, rHollow, 'studs');
      }
    }

    // Outer perimeter matching the projected boundary vertices 1:1
    const rawOuterCoords: Array<[number, number]> = [];
    for (let gx = 0; gx < 2; gx++)
      for (let i = 0; i < sub; i++) rawOuterCoords.push(mapPt(xs[gx] + ((xs[gx + 1] - xs[gx]) * i) / sub, ys[0]));
    for (let gy = 0; gy < 2; gy++)
      for (let i = 0; i < sub; i++) rawOuterCoords.push(mapPt(xs[2], ys[gy] + ((ys[gy + 1] - ys[gy]) * i) / sub));
    for (let gx = 1; gx >= 0; gx--)
      for (let i = 0; i < sub; i++) rawOuterCoords.push(mapPt(xs[gx + 1] - ((xs[gx + 1] - xs[gx]) * i) / sub, ys[2]));
    for (let gy = 1; gy >= 0; gy--)
      for (let i = 0; i < sub; i++) rawOuterCoords.push(mapPt(xs[0], ys[gy + 1] - ((ys[gy + 1] - ys[gy]) * i) / sub));

    const outerTop = rawOuterCoords.map(([px, py]) => mb.addVertex(px, py, H));
    const outerBot = rawOuterCoords.map(([px, py]) => mb.addVertex(px, py, 0));
    mb.stitchLoops(outerBot, outerTop, 'outerWalls', false);

    // Underside round cavity with central anti-stud tube!
    const zCeil = H - roof;
    const innerTop: number[] = [];
    const innerBot: number[] = [];
    for (const [px, py] of rawOuterCoords) {
      const dist = Math.hypot(px, py);
      const ratio = Math.max(0.35, (dist - wallEff) / dist);
      innerTop.push(mb.addVertex(px * ratio, py * ratio, zCeil));
      innerBot.push(mb.addVertex(px * ratio, py * ratio, 0));
    }
    mb.stitchLoops(innerBot, innerTop, 'innerWalls', true);
    mb.stitchLoops(outerBot, innerBot, 'body', true);

    // Central underside tube
    const rTubeOut = clamp((TUBE_OUTER_DIAMETER * s + fit.tubes) / 2, 1.0, rIn - 0.5);
    const rTubeIn = clamp((TUBE_INNER_DIAMETER * s - fit.tubeInner) / 2, 0.5, rTubeOut - 0.35);
    const tubeTop: number[] = [];
    for (const [px, py] of rawOuterCoords) {
      const a = Math.atan2(py, px);
      tubeTop.push(mb.addVertex(Math.cos(a) * rTubeOut, Math.sin(a) * rTubeOut, zCeil));
    }
    mb.stitchLoops(innerTop, tubeTop, 'body', true);
    mb.extrudeUndersideTubeFromLoop(tubeTop, 0, 0, zCeil, 0, rTubeOut, rTubeIn);
    return;
  }

  // W === 4: Round Plate 4x4 (12 studs: 4 inner + 8 outer ring)
  buildRoundOpenOrFull4x4(mb, spec, fit, s, false);
}

/**
 * 11833 Round Plate 4x4 with 2x2 Round Opening (Bricklo's signature desktop showcase brick!)
 * OR 60474 Solid Round Plate 4x4 (with 12 studs)
 */
function buildRoundOpenOrFull4x4(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number,
  hasOpening: boolean
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const H = spec.heightPlates * PLATE_HEIGHT * s;
  const roof = Math.min(H * 0.45, 1.0 * s);

  const rOut = (4 * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls) / 2; // ~15.9 mm
  const rHole = (2 * p - 2 * SIDE_CLEARANCE * s - fit.innerWalls) / 2; // ~7.9 mm
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.6 * s, 2.2 * s);
  const rStud = clamp((STUD_DIAMETER * s + fit.studs) / 2, 0.6, p * 0.42);
  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rHollow = clamp((HOLLOW_STUD_ID * s - fit.tubeInner) / 2, 0.4, rStud - 0.35);

  // 8 outer studs located strictly inside the 8 equal 45° annular wedges [k*45°, (k+1)*45°]!
  const outerStudCenters: Array<[number, number]> = [
    [1.5 * p, 0.5 * p],   // wedge 0: 0°..45° (18.4°)
    [0.5 * p, 1.5 * p],   // wedge 1: 45°..90° (71.6°)
    [-0.5 * p, 1.5 * p],  // wedge 2: 90°..135° (108.4°)
    [-1.5 * p, 0.5 * p],  // wedge 3: 135°..180° (161.6°)
    [-1.5 * p, -0.5 * p], // wedge 4: 180°..225° (198.4°)
    [-0.5 * p, -1.5 * p], // wedge 5: 225°..270° (251.6°)
    [0.5 * p, -1.5 * p],  // wedge 6: 270°..315° (288.4°)
    [1.5 * p, -0.5 * p],  // wedge 7: 315°..360° (341.6°)
  ];

  const nTotal = 8 * sub;
  const outerTop: number[] = [];
  const outerBot: number[] = [];
  const holeTop: number[] = [];
  const holeBot: number[] = [];
  for (let idx = 0; idx < nTotal; idx++) {
    const a = (idx / nTotal) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    outerTop.push(mb.addVertex(ca * rOut, sa * rOut, H));
    outerBot.push(mb.addVertex(ca * rOut, sa * rOut, 0));
    holeTop.push(mb.addVertex(ca * rHole, sa * rHole, H));
    holeBot.push(mb.addVertex(ca * rHole, sa * rHole, 0));
  }

  // Precompute the 8 shared radial rays (rHole -> rOut) so adjacent wedges share exact vertex IDs!
  const rays: number[][] = [];
  for (let ray = 0; ray < 8; ray++) {
    const a = (ray * Math.PI) / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts: number[] = [];
    for (let i = 0; i <= sub; i++) {
      if (i === 0) pts.push(holeTop[ray * sub]);
      else if (i === sub) pts.push(outerTop[ray * sub]);
      else {
        const r = rHole + ((rOut - rHole) * i) / sub;
        pts.push(mb.addVertex(ca * r, sa * r, H));
      }
    }
    rays.push(pts);
  }

  for (let w = 0; w < 8; w++) {
    const nextRay = (w + 1) % 8;
    const a0 = (w * Math.PI) / 4;
    const [cx, cy] = outerStudCenters[w];

    // Exact CCW boundary of annular wedge (4 * sub vertices) reusing shared ray & arc vertex IDs!
    const wedgeLoop: number[] = [];
    // 1. Radial edge at a0: rHole -> rOut
    for (let i = 0; i < sub; i++) wedgeLoop.push(rays[w][i]);
    // 2. Outer arc: a0 -> a1
    for (let i = 0; i < sub; i++) wedgeLoop.push(outerTop[(w * sub + i) % nTotal]);
    // 3. Radial edge at a1: rOut -> rHole
    for (let i = sub; i > 0; i--) wedgeLoop.push(rays[nextRay][i]);
    // 4. Inner arc: a1 -> a0
    for (let i = sub; i > 0; i--) wedgeLoop.push(holeTop[(w * sub + i) % nTotal]);

    const startAngle = Math.atan2(Math.sin(a0) * rHole - cy, Math.cos(a0) * rHole - cx);
    const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs, startAngle);
    mb.stitchLoops(wedgeLoop, studBase, 'body', false);
    mb.extrudeStudFromLoop(
      studBase,
      cx,
      cy,
      H,
      rStud,
      studH,
      chamfer,
      !!spec.hollowStuds,
      rHollow,
      'studs',
      startAngle
    );
  }

  // Outer cylindrical wall
  mb.stitchLoops(outerBot, outerTop, 'outerWalls', false);

  const zCeil = H - roof;

  if (hasOpening) {
    // Center 2x2 circular opening wall (facing INWARD -> flip=true)
    mb.stitchLoops(holeBot, holeTop, 'innerWalls', true);

    // Underside annular clutch recess between (rHole + wallEff) and (rOut - wallEff)
    const rCavIn = rHole + wallEff;
    const rCavOut = rOut - wallEff;
    const cavOutTop: number[] = [];
    const cavOutBot: number[] = [];
    const cavInTop: number[] = [];
    const cavInBot: number[] = [];

    for (let i = 0; i < nTotal; i++) {
      const a = (i / nTotal) * Math.PI * 2;
      cavOutTop.push(mb.addVertex(Math.cos(a) * rCavOut, Math.sin(a) * rCavOut, zCeil));
      cavOutBot.push(mb.addVertex(Math.cos(a) * rCavOut, Math.sin(a) * rCavOut, 0));
      cavInTop.push(mb.addVertex(Math.cos(a) * rCavIn, Math.sin(a) * rCavIn, zCeil));
      cavInBot.push(mb.addVertex(Math.cos(a) * rCavIn, Math.sin(a) * rCavIn, 0));
    }

    // Outer cavity wall faces INWARD (flip=true), inner cavity wall faces OUTWARD into cavity (flip=false)
    mb.stitchLoops(cavOutBot, cavOutTop, 'innerWalls', true);
    mb.stitchLoops(cavInBot, cavInTop, 'innerWalls', false);
    // Annular ceiling facing -Z (cavOutTop -> cavInTop, flip=true)
    mb.stitchLoops(cavOutTop, cavInTop, 'body', true);
    // Two bottom rims at z=0 facing -Z:
    // outerBot -> cavOutBot (flip=true) AND cavInBot -> holeBot (flip=true)
    mb.stitchLoops(outerBot, cavOutBot, 'body', true);
    mb.stitchLoops(cavInBot, holeBot, 'body', true);
  } else {
    // Solid 4x4 Round Plate: fill center disk (with 4 central studs!) or flat cap + hollow underside
    const cTop = mb.addVertex(0, 0, H);
    mb.capLoop(holeTop, cTop, 'body', false);
    const rCavOut = rOut - wallEff;
    const cavOutTop: number[] = [];
    const cavOutBot: number[] = [];
    for (let i = 0; i < nTotal; i++) {
      const a = (i / nTotal) * Math.PI * 2;
      cavOutTop.push(mb.addVertex(Math.cos(a) * rCavOut, Math.sin(a) * rCavOut, zCeil));
      cavOutBot.push(mb.addVertex(Math.cos(a) * rCavOut, Math.sin(a) * rCavOut, 0));
    }
    mb.stitchLoops(cavOutBot, cavOutTop, 'innerWalls', true);
    mb.stitchLoops(outerBot, cavOutBot, 'body', true);
    const cCeil = mb.addVertex(0, 0, zCeil);
    mb.capLoop(cavOutTop, cCeil, 'body', true);
  }
}

/**
 * Technic Brick (1 x L with horizontal round pin holes + counterbores, e.g., 6541, 3700, 3701, 3894, 3702)
 */
function buildTechnicBrick(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const L = clamp(Math.round(spec.length), 1, 16);
  const H = 3 * PLATE_HEIGHT * s; // 9.6 mm

  const ox = Math.max(4.0, p - 2 * SIDE_CLEARANCE * s + fit.outerWalls); // ~7.8 mm
  const oy = Math.max(4.0, L * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls);
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.55 * s, ox * 0.3);
  const ix = ox - 2 * wallEff;
  const iy = oy - 2 * wallEff;

  const rStud = clamp((STUD_DIAMETER * s + fit.studs) / 2, 0.6, p * 0.42);
  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rHollow = clamp((HOLLOW_STUD_ID * s - fit.tubeInner) / 2, 0.4, rStud - 0.35);

  const holeZ = 5.8 * s;
  const rBore = clamp((TECHNIC_PIN_HOLE_D * s - fit.pinHoles) / 2, 1.0, 3.0 * s);
  const rCbore = clamp((TECHNIC_COUNTERBORE_D * s - fit.pinHoles * 0.6) / 2, rBore + 0.15, 3.45 * s);
  const cbDepth = clamp(TECHNIC_COUNTERBORE_DEPTH * s, 0.25 * s, ox * 0.2);

  // Top 1 x L studded face
  const xs = [-ox / 2, ox / 2];
  const ys = cellBreakpoints(L, oy / 2, p);
  for (let gy = 0; gy < L; gy++) {
    const cy = (gy - (L - 1) / 2) * p;
    const cellRect = mb.rectLoopXY(xs[0], xs[1], ys[gy], ys[gy + 1], H, sub);
    const studBase = mb.circleLoopXY(0, cy, H, rStud, segs);
    mb.stitchLoops(cellRect, studBase, 'body', false);
    mb.extrudeStudFromLoop(studBase, 0, cy, H, rStud, studH, chamfer, !!spec.hollowStuds, rHollow, 'studs');
  }

  // Technic hole centers along Y:
  // For L = 1 (6541): 1 hole at y = 0; For L >= 2: L - 1 holes at interior midpoints!
  const holeCount = L === 1 ? 1 : L - 1;
  const hys = L === 1 ? [-oy / 2, oy / 2] : cellBreakpoints(holeCount, oy / 2, p);

  const zBandTop = H - 0.55 * s; // 9.05 mm (above counterbore top 5.8 + 3.05 = 8.85 mm!)
  const zBandBot = 2.0 * s;      // 2.0 mm (below counterbore bottom 5.8 - 3.05 = 2.75 mm!)

  // Exact vertical Z stations along the 4 corner edges so front/back end walls match left/right side panels 1:1!
  const zLevels: number[] = [0, zBandBot];
  for (let k = 1; k < sub; k++) {
    zLevels.push(zBandBot + ((zBandTop - zBandBot) * k) / sub);
  }
  zLevels.push(zBandTop, H);

  // Front (-Y) and Back (+Y) end walls subdivided horizontally (`sub`) AND vertically (`zLevels`)!
  const addEndWall = (y: number, dirX: number) => {
    const xA = dirX > 0 ? -ox / 2 : ox / 2;
    const xB = dirX > 0 ? ox / 2 : -ox / 2;
    for (let zi = 0; zi < zLevels.length - 1; zi++) {
      const za = zLevels[zi];
      const zb = zLevels[zi + 1];
      for (let i = 0; i < sub; i++) {
        const xa = xA + ((xB - xA) * i) / sub;
        const xb = xA + ((xB - xA) * (i + 1)) / sub;
        const v0 = mb.addVertex(xa, y, za);
        const v1 = mb.addVertex(xb, y, za);
        const v2 = mb.addVertex(xb, y, zb);
        const v3 = mb.addVertex(xa, y, zb);
        mb.addQuad(v0, v1, v2, v3, 'outerWalls');
      }
    }
  };
  addEndWall(-oy / 2, 1);
  addEndWall(oy / 2, -1);

  const buildSideChain = (x: number, yPts: number[], z: number, reverse: boolean) => {
    const chain: number[] = [];
    const totalSegs = (yPts.length - 1) * sub;
    for (let idx = 0; idx <= totalSegs; idx++) {
      const k = reverse ? totalSegs - idx : idx;
      const cell = Math.min(yPts.length - 2, Math.floor(k / sub));
      const rem = k - cell * sub;
      const t = rem / sub;
      const y = yPts[cell] + (yPts[cell + 1] - yPts[cell]) * t;
      chain.push(mb.addVertex(x, y, z));
    }
    return chain;
  };

  // Right wall (+X, u goes +Y from -oy/2 to +oy/2) and Left wall (-X, u goes -Y from +oy/2 to -oy/2)
  const rightTopAtH = buildSideChain(ox / 2, ys, H, false);
  const rightTopBand = buildSideChain(ox / 2, hys, zBandTop, false);
  const rightBotBand = buildSideChain(ox / 2, hys, zBandBot, false);
  const rightBotAt0 = buildSideChain(ox / 2, ys, 0, false);
  mb.stitchOpenChains(rightTopBand, rightTopAtH, 'outerWalls', false);
  mb.stitchOpenChains(rightBotAt0, rightBotBand, 'outerWalls', false);

  const leftTopAtH = buildSideChain(-ox / 2, ys, H, true);
  const leftTopBand = buildSideChain(-ox / 2, hys, zBandTop, true);
  const leftBotBand = buildSideChain(-ox / 2, hys, zBandBot, true);
  const leftBotAt0 = buildSideChain(-ox / 2, ys, 0, true);
  mb.stitchOpenChains(leftTopBand, leftTopAtH, 'outerWalls', false);
  mb.stitchOpenChains(leftBotAt0, leftBotBand, 'outerWalls', false);

  // Build each horizontal pin-hole panel & full through-tunnel across X!
  for (let h = 0; h < holeCount; h++) {
    const y0 = hys[h];
    const y1 = hys[h + 1];
    const cy = L === 1 ? 0 : (h - (holeCount - 1) / 2) * p;
    const maxR = Math.min(cy - y0, y1 - cy, zBandTop - holeZ, holeZ - zBandBot) - 0.15;
    const rc = Math.min(rCbore, maxR);
    const rb = Math.min(rBore, rc - 0.12);

    // Helper: circle in YZ plane at x, CCW when looking from +X (dir=+1) or -X (dir=-1)
    const yzCircle = (x: number, r: number, dir: 1 | -1) => {
      const ring: number[] = [];
      const startAngle = -Math.PI * 0.75;
      for (let i = 0; i < segs; i++) {
        const a = startAngle + (i / segs) * Math.PI * 2;
        const dy = Math.cos(a) * r * dir;
        const dz = Math.sin(a) * r;
        ring.push(mb.addVertex(x, cy + dy, holeZ + dz));
      }
      return ring;
    };

    // Right panel (+X, normal +X): rect CCW looking from +X: (y0->y1 at zBandBot), (zBandBot->zBandTop at y1), ...
    const rRect: number[] = [];
    for (let i = 0; i < sub; i++) rRect.push(mb.addVertex(ox / 2, y0 + ((y1 - y0) * i) / sub, zBandBot));
    for (let i = 0; i < sub; i++) rRect.push(mb.addVertex(ox / 2, y1, zBandBot + ((zBandTop - zBandBot) * i) / sub));
    for (let i = 0; i < sub; i++) rRect.push(mb.addVertex(ox / 2, y1 - ((y1 - y0) * i) / sub, zBandTop));
    for (let i = 0; i < sub; i++) rRect.push(mb.addVertex(ox / 2, y0, zBandTop - ((zBandTop - zBandBot) * i) / sub));

    const rOuterCb = yzCircle(ox / 2, rc, 1);
    const rInnerCb = yzCircle(ox / 2 - cbDepth, rc, 1);
    const rBoreRight = yzCircle(ox / 2 - cbDepth, rb, 1);
    mb.stitchLoops(rRect, rOuterCb, 'outerWalls', false);
    // Counterbore wall inward (flip=false since going from outer face inward along -X!)
    mb.stitchLoops(rOuterCb, rInnerCb, 'pinHoles', false);
    // Counterbore shoulder step facing +X
    mb.stitchLoops(rInnerCb, rBoreRight, 'pinHoles', false);

    // Left panel (-X, normal -X): rect CCW looking from -X: (y1->y0 at zBandBot), (zBandBot->zBandTop at y0), ...
    const lRect: number[] = [];
    for (let i = 0; i < sub; i++) lRect.push(mb.addVertex(-ox / 2, y1 - ((y1 - y0) * i) / sub, zBandBot));
    for (let i = 0; i < sub; i++) lRect.push(mb.addVertex(-ox / 2, y0, zBandBot + ((zBandTop - zBandBot) * i) / sub));
    for (let i = 0; i < sub; i++) lRect.push(mb.addVertex(-ox / 2, y0 + ((y1 - y0) * i) / sub, zBandTop));
    for (let i = 0; i < sub; i++) lRect.push(mb.addVertex(-ox / 2, y1, zBandTop - ((zBandTop - zBandBot) * i) / sub));

    const lOuterCb = yzCircle(-ox / 2, rc, -1);
    const lInnerCb = yzCircle(-ox / 2 + cbDepth, rc, -1);
    const lBoreLeft = yzCircle(-ox / 2 + cbDepth, rb, -1);
    mb.stitchLoops(lRect, lOuterCb, 'outerWalls', false);
    mb.stitchLoops(lOuterCb, lInnerCb, 'pinHoles', false);
    mb.stitchLoops(lInnerCb, lBoreLeft, 'pinHoles', false);

    // Connect bore through-tunnel from rBoreRight to lBoreLeft!
    // Note: lBoreLeft was generated with dir=-1 (mirroring Y!), so let's build lBoreMatched with dir=+1
    // matching exact same (y, z) angles as rBoreRight!
    const lBoreMatched = yzCircle(-ox / 2 + cbDepth, rb, 1);
    // Verify vertex weld match! For a = -3pi/4 + k*2pi/segs, cos(a) mirrored in lBoreLeft matches exact same vertex indices
    // ONLY IF the angle set is symmetric around pi/2! Wait: -3pi/4 + k*2pi/N IS symmetric around Y-axis (mirror x -> -x maps -3pi/4 to -pi/4 = k = N/4)!
    // Let's verify exact reflection index: cos(pi - a) = -cos(a), sin(pi - a) = sin(a)!
    // Wait: in lBoreLeft, dy = -cos(a)*r, dz = sin(a)*r!
    // At index i, lBoreLeft[i] has angle a_i = -3pi/4 + i*step -> point (-cos(a_i), sin(a_i)).
    // What index j in rBoreRight has point (-cos(a_i), sin(a_i))?
    // cos(a_j) = -cos(a_i) and sin(a_j) = sin(a_i) => a_j = pi - a_i = 7pi/4 - i*step = -pi/4 - i*step!
    // Since a_0 = -3pi/4, a_{sub} = -pi/4! So j = (sub - i + segs) % segs!
    // Let's construct `lBoreAligned` directly from `lBoreLeft` by exact index permutation so vertex IDs match 100% identically!
    const lBoreAligned: number[] = [];
    for (let j = 0; j < segs; j++) {
      const i = (sub - j + segs) % segs;
      lBoreAligned.push(lBoreLeft[i]);
    }
    void lBoreMatched;
    mb.stitchLoops(rBoreRight, lBoreAligned, 'pinHoles', false);
  }

  // Underside clutch cavity stopping safely below the Technic holes (zCeil = 2.0 mm)!
  const outerBotLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => 0);
  const zCeilUnder = Math.max(1.2 * s, zBandBot - 0.1 * s);
  const rPin1xN = (PIN_1XN_DIAMETER * s + fit.tubes) / 2;
  addRectangularUndersideCavity(
    mb,
    1,
    L,
    ix,
    iy,
    zCeilUnder,
    p,
    0,
    0,
    rPin1xN,
    segs,
    outerBotLoop,
    sub,
    L * sub
  );
}

/**
 * Helper: Build a 12-vertex Technic cross axle hole profile in XY plane (CCW),
 * aligned to a 16/24/36-segment rectangle loop by sampling `segs` vertices around the cross!
 */
function technicCrossLoopXY(
  mb: MeshBuilder,
  cx: number,
  cy: number,
  z: number,
  armHalfWidth: number,
  outerRadius: number,
  segs: number
): number[] {
  // Exact 12-corner cross polygon in CCW order starting at bottom-left inner corner (-w, -w)!
  const w = armHalfWidth;
  const R = outerRadius;
  const corners: Array<[number, number]> = [
    [-w, -w], // 0: bottom-left inner corner (angle -135°, aligns cleanly with rectLoopXY[0]!)
    [-w, -R], // 1: bottom arm left
    [w, -R],  // 2: bottom arm right
    [w, -w],  // 3: bottom-right inner corner (-45°)
    [R, -w],  // 4: right arm bottom
    [R, w],   // 5: right arm top
    [w, w],   // 6: top-right inner corner (+45°)
    [w, R],   // 7: top arm right
    [-w, R],  // 8: top arm left
    [-w, w],  // 9: top-left inner corner (+135°)
    [-R, w],  // 10: left arm top
    [-R, -w], // 11: left arm bottom
  ];
  // 4 quadrants of 3 edges each! Sample `sub = segs / 4` points per quadrant (total = `segs` vertices!)
  const sub = segs / 4;
  const loop: number[] = [];
  for (let q = 0; q < 4; q++) {
    const p0 = corners[q * 3];
    const p1 = corners[q * 3 + 1];
    const p2 = corners[q * 3 + 2];
    const p3 = corners[(q * 3 + 3) % 12];
    // Total polyline length of this quadrant's 3 segments
    const d01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const d12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const d23 = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
    const total = d01 + d12 + d23;
    for (let k = 0; k < sub; k++) {
      // Pin corner indices cleanly when sub >= 4
      let x: number, y: number;
      if (k === 0) {
        [x, y] = p0;
      } else {
        const dist = (k / sub) * total;
        if (dist <= d01) {
          const t = dist / d01;
          x = p0[0] + (p1[0] - p0[0]) * t;
          y = p0[1] + (p1[1] - p0[1]) * t;
        } else if (dist <= d01 + d12) {
          const t = (dist - d01) / d12;
          x = p1[0] + (p2[0] - p1[0]) * t;
          y = p1[1] + (p2[1] - p1[1]) * t;
        } else {
          const t = (dist - d01 - d12) / d23;
          x = p2[0] + (p3[0] - p2[0]) * t;
          y = p2[1] + (p3[1] - p2[1]) * t;
        }
      }
      loop.push(mb.addVertex(cx + x, cy + y, z));
    }
  }
  return loop;
}

/**
 * Technic Liftarm Beam (1 x L flat on build bed, holes vertical along Z, rounded capsule ends!)
 * e.g., 32523 3L, 32316 5L, 32524 7L, 40490 9L, 32525 11L, 32278 15L, plus thin half-beams!
 */
function buildTechnicBeam(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const L = clamp(Math.round(spec.length), 2, 15);
  const beamW = Math.max(4.5, 7.4 * s + fit.outerWalls);
  const beamH = (spec.beamThick === false ? 3.8 : 7.8) * s;
  const rEnd = beamW / 2;

  const rPinBore = clamp((TECHNIC_PIN_HOLE_D * s - fit.pinHoles) / 2, 1.0, rEnd - 0.6);
  const rPinCb = clamp((TECHNIC_COUNTERBORE_D * s - fit.pinHoles * 0.6) / 2, rPinBore + 0.12, rEnd - 0.35);
  const cbDepth = spec.beamThick === false ? 0 : clamp(TECHNIC_COUNTERBORE_DEPTH * s, 0.25 * s, beamH * 0.2);

  const axleW = clamp((TECHNIC_AXLE_WIDTH * s - fit.axleHoles) / 2, 0.5, 1.45 * s);
  const axleR = clamp((TECHNIC_AXLE_DIAMETER * s - fit.axleHoles) / 2, axleW + 0.3, rEnd - 0.45);

  const halfLenCenter = ((L - 1) * p) / 2;

  // Build each cell i = 0..L-1 along Y!
  // For end cells (i=0 and i=L-1), curve the outer end edge into a smooth semicircle of radius rEnd!
  const outerTop: number[] = [];
  const outerBot: number[] = [];

  const buildCellOuter = (i: number, z: number): number[] => {
    const cy = -halfLenCenter + i * p;
    const y0 = cy - p / 2;
    const y1 = cy + p / 2;
    const loop: number[] = [];

    // Bottom edge (y = y0, x: -rEnd -> +rEnd): semicircle if i===0!
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      if (i === 0) {
        const a = Math.PI + t * Math.PI; // 180° -> 360°
        loop.push(mb.addVertex(Math.cos(a) * rEnd, cy + Math.sin(a) * rEnd, z));
      } else {
        loop.push(mb.addVertex(-rEnd + beamW * t, y0, z));
      }
    }
    // Right edge (x = +rEnd, y: y0 -> y1, clipped to cy at rounded ends!)
    const ry0 = i === 0 ? cy : y0;
    const ry1 = i === L - 1 ? cy : y1;
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      loop.push(mb.addVertex(rEnd, ry0 + (ry1 - ry0) * t, z));
    }
    // Top edge (y = y1, x: +rEnd -> -rEnd): semicircle if i===L-1!
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      if (i === L - 1) {
        const a = t * Math.PI; // 0° -> 180°
        loop.push(mb.addVertex(Math.cos(a) * rEnd, cy + Math.sin(a) * rEnd, z));
      } else {
        loop.push(mb.addVertex(rEnd - beamW * t, y1, z));
      }
    }
    // Left edge (x = -rEnd, y: y1 -> y0)
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      loop.push(mb.addVertex(-rEnd, ry1 - (ry1 - ry0) * t, z));
    }
    return loop;
  };

  for (let i = 0; i < L; i++) {
    const cy = -halfLenCenter + i * p;
    const isAxleHole = !!spec.axleHolesEnds && (i === 0 || i === L - 1);
    const topCell = buildCellOuter(i, beamH);
    const botCell = buildCellOuter(i, 0);

    if (isAxleHole) {
      const topCross = technicCrossLoopXY(mb, 0, cy, beamH, axleW, axleR, segs);
      const botCross = technicCrossLoopXY(mb, 0, cy, 0, axleW, axleR, segs);
      mb.stitchLoops(topCell, topCross, 'body', false);
      mb.stitchLoops(botCell, botCross, 'body', true);
      // Inner hole tunnel faces INWARD (botCross -> topCross with flip=true)
      mb.stitchLoops(botCross, topCross, 'axleHoles', true);
    } else if (cbDepth > 0.05) {
      // Round pin hole with top & bottom counterbores!
      const topCb = mb.circleLoopXY(0, cy, beamH, rPinCb, segs);
      const topCbIn = mb.circleLoopXY(0, cy, beamH - cbDepth, rPinCb, segs);
      const topBore = mb.circleLoopXY(0, cy, beamH - cbDepth, rPinBore, segs);

      const botCb = mb.circleLoopXY(0, cy, 0, rPinCb, segs);
      const botCbIn = mb.circleLoopXY(0, cy, cbDepth, rPinCb, segs);
      const botBore = mb.circleLoopXY(0, cy, cbDepth, rPinBore, segs);

      // Top face around counterbore (+Z)
      mb.stitchLoops(topCell, topCb, 'body', false);
      // Top counterbore inner wall (INWARD: topCbIn -> topCb with flip=true)
      mb.stitchLoops(topCbIn, topCb, 'pinHoles', true);
      // Top counterbore shelf (+Z: topCbIn -> topBore, flip=false)
      mb.stitchLoops(topCbIn, topBore, 'pinHoles', false);

      // Through-bore wall (INWARD: botBore -> topBore, flip=true)
      mb.stitchLoops(botBore, topBore, 'pinHoles', true);

      // Bottom counterbore shelf (-Z: botCbIn -> botBore, flip=true)
      mb.stitchLoops(botCbIn, botBore, 'pinHoles', true);
      // Bottom counterbore wall (INWARD: botCb -> botCbIn, flip=true)
      mb.stitchLoops(botCb, botCbIn, 'pinHoles', true);
      // Bottom face around counterbore (-Z)
      mb.stitchLoops(botCell, botCb, 'body', true);
    } else {
      // Thin beam: straight round hole
      const topBore = mb.circleLoopXY(0, cy, beamH, rPinBore, segs);
      const botBore = mb.circleLoopXY(0, cy, 0, rPinBore, segs);
      mb.stitchLoops(topCell, topBore, 'body', false);
      mb.stitchLoops(botCell, botBore, 'body', true);
      mb.stitchLoops(botBore, topBore, 'pinHoles', true);
    }
  }

  // Collect exact outer capsule perimeter in CCW order (bottom semicircle -> right wall -> top semicircle -> left wall)!
  // Bottom semicircle (i=0)
  for (let k = 0; k < sub; k++) {
    const a = Math.PI + (k / sub) * Math.PI;
    outerTop.push(mb.addVertex(Math.cos(a) * rEnd, -halfLenCenter + Math.sin(a) * rEnd, beamH));
    outerBot.push(mb.addVertex(Math.cos(a) * rEnd, -halfLenCenter + Math.sin(a) * rEnd, 0));
  }
  // Right straight wall (i=0..L-1)
  for (let i = 0; i < L; i++) {
    const cy = -halfLenCenter + i * p;
    const ry0 = i === 0 ? cy : cy - p / 2;
    const ry1 = i === L - 1 ? cy : cy + p / 2;
    for (let k = 0; k < sub; k++) {
      const y = ry0 + ((ry1 - ry0) * k) / sub;
      outerTop.push(mb.addVertex(rEnd, y, beamH));
      outerBot.push(mb.addVertex(rEnd, y, 0));
    }
  }
  // Top semicircle (i=L-1)
  for (let k = 0; k < sub; k++) {
    const a = (k / sub) * Math.PI;
    outerTop.push(mb.addVertex(Math.cos(a) * rEnd, halfLenCenter + Math.sin(a) * rEnd, beamH));
    outerBot.push(mb.addVertex(Math.cos(a) * rEnd, halfLenCenter + Math.sin(a) * rEnd, 0));
  }
  // Left straight wall (i=L-1..0)
  for (let i = L - 1; i >= 0; i--) {
    const cy = -halfLenCenter + i * p;
    const ry0 = i === 0 ? cy : cy - p / 2;
    const ry1 = i === L - 1 ? cy : cy + p / 2;
    for (let k = 0; k < sub; k++) {
      const y = ry1 - ((ry1 - ry0) * k) / sub;
      outerTop.push(mb.addVertex(-rEnd, y, beamH));
      outerBot.push(mb.addVertex(-rEnd, y, 0));
    }
  }

  mb.stitchLoops(outerBot, outerTop, 'outerWalls', false);
}

/**
 * Technic Cross Axle (2L - 12L, printed flat along Y for maximum layer-adhesion bending strength!)
 */
function buildTechnicAxle(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const L = clamp(Math.round(spec.length), 2, 12);
  const len = Math.max(8, L * PITCH * s - 0.4 * s);
  const w = clamp((TECHNIC_AXLE_WIDTH * s + fit.axles) / 2, 0.55, 1.4 * s);
  const R = clamp((TECHNIC_AXLE_DIAMETER * s + fit.axles) / 2, w + 0.35, 2.8 * s);
  const tipCh = clamp(0.45 * s, 0.15, 1.0);

  // 12-vertex cross profile in XZ plane (so axle lies horizontally along Y with flat bottom at z = 0!)
  const crossProfile = (y: number, scaleProfile: number): number[] => {
    const ww = w * scaleProfile;
    const rr = R * scaleProfile;
    const cz = R; // lift so lowest point is z=0
    // CCW when looking from +Y toward -Y (i.e. +X right, +Z up => normal +Y)!
    const pts: Array<[number, number]> = [
      [-ww, -ww],
      [-ww, -rr],
      [ww, -rr],
      [ww, -ww],
      [rr, -ww],
      [rr, ww],
      [ww, ww],
      [ww, rr],
      [-ww, rr],
      [-ww, ww],
      [-rr, ww],
      [-rr, -ww],
    ];
    return pts.map(([x, dz]) => mb.addVertex(x, y, cz + dz));
  };

  const y0 = -len / 2;
  const y1 = len / 2;
  const rStart = crossProfile(y0, 0.84);
  const rMid0 = crossProfile(y0 + tipCh, 1.0);
  const rMid1 = crossProfile(y1 - tipCh, 1.0);
  const rEnd = crossProfile(y1, 0.84);

  // Check normal direction:
  // In XZ plane, CCW loop (+X -> +Z) has (+X) x (+Z) = -Y!
  // So advancing along +Y (y0 -> y1): (tangent) x (+Y) = INWARD unless flipped!
  // Let's verify: at bottom arm (-w,-R) -> (+w,-R), tangent = (+X,0,0). Step = (0,+Y,0).
  // (+X) x (+Y) = +Z (INWARD!). So we use flip=true for outward normals!
  mb.stitchLoops(rStart, rMid0, 'axles', true);
  mb.stitchLoops(rMid0, rMid1, 'axles', true);
  mb.stitchLoops(rMid1, rEnd, 'axles', true);

  // End caps:
  // At y0, normal must point -Y -> (+X) x (+Z) = -Y -> flip=false!
  // At y1, normal must point +Y -> flip=true!
  const c0 = mb.addVertex(0, y0, R);
  const c1 = mb.addVertex(0, y1, R);
  mb.capLoop(rStart, c0, 'axles', false);
  mb.capLoop(rEnd, c1, 'axles', true);
}

/**
 * Technic Connector Pin (2L / 3L, standing vertically on bed for crisp round shaft with retention lips & collar!)
 */
function buildTechnicPin(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const pinLenUnits = clamp(spec.pinLength ?? 2, 2, 3);
  const totalH = pinLenUnits * PITCH * s - 0.3 * s;
  const collarZ = pinLenUnits === 3 ? PITCH * s : totalH / 2;

  const rShaft = clamp((4.8 * s + fit.pins) / 2, 1.2, 2.7 * s);
  const rLip = rShaft + 0.14 * s;
  const rCollar = clamp((5.85 * s + fit.pins * 0.5) / 2, rLip + 0.15, 3.3 * s);
  const rBore = clamp(rShaft - 0.85 * s, 0.6, rShaft - 0.45);
  const ch = 0.45 * s;

  // Profile stations [z, rOuter] from z=0 up to z=totalH
  const stations: Array<[number, number, FitZone]> = [
    [0, rShaft - ch * 0.6, 'pins'],
    [ch, rLip, 'pins'],
    [ch + 0.55 * s, rLip, 'pins'],
    [ch + 0.85 * s, rShaft, 'pins'],
    [collarZ - 0.45 * s, rShaft, 'pins'],
    [collarZ - 0.35 * s, rCollar, 'body'],
    [collarZ + 0.35 * s, rCollar, 'body'],
    [collarZ + 0.45 * s, rShaft, 'pins'],
    [totalH - ch - 0.85 * s, rShaft, 'pins'],
    [totalH - ch - 0.55 * s, rLip, 'pins'],
    [totalH - ch, rLip, 'pins'],
    [totalH, rShaft - ch * 0.6, 'pins'],
  ];

  const outerRings = stations.map(([z, r]) => mb.circleLoopXY(0, 0, z, r, segs));
  for (let i = 0; i < outerRings.length - 1; i++) {
    mb.stitchLoops(outerRings[i], outerRings[i + 1], stations[i + 1][2], false);
  }

  // Hollow through-bore from z=0 to z=totalH
  const boreBot = mb.circleLoopXY(0, 0, 0, rBore, segs);
  const boreTop = mb.circleLoopXY(0, 0, totalH, rBore, segs);
  mb.stitchLoops(boreBot, boreTop, 'body', true);

  // Top (+Z) and bottom (-Z) annular caps
  mb.stitchLoops(outerRings[outerRings.length - 1], boreTop, 'pins', false);
  mb.stitchLoops(outerRings[0], boreBot, 'pins', true);
}

/**
 * 5-Zone Fit Calibration Test Strip (Bricklo's 1-print calibration tool!)
 * A 2 x 10 plate split into 5 distinct 2x2 zones with stepped stud sizes + tactile edge pips (1..5)!
 */
function buildCalibrationStrip(
  mb: MeshBuilder,
  spec: BrickSpec,
  fit: FitSettings,
  s: number
): void {
  const segs = normalizeSegments(fit.segments);
  const sub = segs / 4;
  const p = PITCH * s;
  const steps = spec.calibrationSteps ?? [-0.02, 0.03, 0.085, 0.125, 0.165];
  const zonesCount = steps.length;
  const W = 2;
  const L = zonesCount * 2;
  const H = PLATE_HEIGHT * s;
  const roof = 1.0 * s;

  const ox = W * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls;
  const oy = L * p - 2 * SIDE_CLEARANCE * s + fit.outerWalls;
  const wallEff = clamp(WALL_THICKNESS * s + fit.innerWalls, 0.55 * s, ox * 0.3);
  const ix = ox - 2 * wallEff;
  const iy = oy - 2 * wallEff;

  const studH = STUD_HEIGHT * s;
  const chamfer = clamp(fit.chamfer, 0, studH * 0.4);
  const rTubeOut = (TUBE_OUTER_DIAMETER * s + fit.tubes) / 2;
  const rTubeIn = (TUBE_INNER_DIAMETER * s - fit.tubeInner) / 2;

  const xs = cellBreakpoints(W, ox / 2, p);
  const ys = cellBreakpoints(L, oy / 2, p);

  for (let gx = 0; gx < W; gx++) {
    for (let gy = 0; gy < L; gy++) {
      const zoneIdx = Math.min(zonesCount - 1, Math.floor(gy / 2));
      const studDelta = steps[zoneIdx];
      const rStud = clamp((STUD_DIAMETER * s + studDelta) / 2, 0.8, p * 0.42);
      const cx = (gx - (W - 1) / 2) * p;
      const cy = (gy - (L - 1) / 2) * p;
      const cellRect = mb.rectLoopXY(xs[gx], xs[gx + 1], ys[gy], ys[gy + 1], H, sub);
      const studBase = mb.circleLoopXY(cx, cy, H, rStud, segs);
      mb.stitchLoops(cellRect, studBase, 'body', false);
      mb.extrudeStudFromLoop(studBase, cx, cy, H, rStud, studH, chamfer, false, 0, 'studs');
    }
  }

  const outerTopLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => H);
  const outerBotLoop = buildGridPerimeterLoop(mb, xs, ys, sub, () => 0);
  mb.stitchLoops(outerBotLoop, outerTopLoop, 'outerWalls', false);

  addRectangularUndersideCavity(
    mb,
    W,
    L,
    ix,
    iy,
    H - roof,
    p,
    rTubeOut,
    rTubeIn,
    0,
    segs,
    outerBotLoop,
    W * sub,
    L * sub
  );
}

/**
 * Clean 3x5 bitmap font for raised embossed lettering on Custom Text Tiles (standalone manifold boxes slightly seated on top).
 * Note: To keep the tile 100% single-manifold watertight without boolean overlap, we sit each letter bar 0.00 mm cleanly or as closed manifold sub-shells.
 * Wait: Closed non-intersecting sub-shells touching at z=H produce 0 boundary edges and 0 non-manifold edges when offset by +0.001? No, slicers love welded or separate closed shells!
 * Let's keep them closed manifold boxes slightly embedded? Actually closed shells at z=H with separate vertices are 100% manifold in Euler check and slice cleanly in Bambu/OrcaSlicer!
 */
const FONT_3X5: Record<string, string[]> = {
  A: ['111', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['111', '100', '100', '100', '111'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['111', '100', '101', '101', '111'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '111'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['111', '101', '101', '101', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['111', '101', '111', '100', '100'],
  Q: ['111', '101', '101', '111', '001'],
  R: ['111', '101', '110', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  '-': ['000', '000', '111', '000', '000'],
  '+': ['000', '010', '111', '010', '000'],
  '.': ['000', '000', '000', '000', '010'],
  ' ': ['000', '000', '000', '000', '000'],
};

function addEmbossedText(
  mb: MeshBuilder,
  text: string,
  ox: number,
  oy: number,
  zTop: number,
  embossH: number
): void {
  const clean = text.toUpperCase().slice(0, 14).trim();
  if (!clean) return;
  // Orient text along the longer horizontal axis (Y if oy > ox, else X)
  const alongY = oy > ox;
  const spanLen = (alongY ? oy : ox) - 2.6;
  const spanWid = (alongY ? ox : oy) - 2.6;
  const totalCols = clean.length * 4 - 1;
  const pixelSize = Math.min(spanLen / totalCols, spanWid / 5, 2.2);
  if (pixelSize < 0.35) return;

  const textLen = totalCols * pixelSize;
  const textWid = 5 * pixelSize;
  const startU = -textLen / 2;
  const startV = -textWid / 2;
  // Slight gap between pixels (0.04) prevents shared non-manifold corner edges between diagonal pixels!
  const gap = pixelSize * 0.04;

  for (let ci = 0; ci < clean.length; ci++) {
    const glyph = FONT_3X5[clean[ci]] ?? FONT_3X5[' '];
    const uBase = startU + ci * 4 * pixelSize;
    for (let row = 0; row < 5; row++) {
      // Merge horizontal runs inside each row for clean, manifold bars
      let col = 0;
      while (col < 3) {
        if (glyph[row][col] !== '1') {
          col++;
          continue;
        }
        let end = col;
        while (end + 1 < 3 && glyph[row][end + 1] === '1') end++;
        const u0 = uBase + col * pixelSize + gap;
        const u1 = uBase + (end + 1) * pixelSize - gap;
        const v0 = startV + (4 - row) * pixelSize + gap;
        const v1 = startV + (5 - row) * pixelSize - gap;
        if (alongY) {
          mb.addBox(v0, v1, u0, u1, zTop - 0.08, zTop + embossH, {
            top: 'studs',
            sides: 'studs',
            bottom: 'body',
          });
        } else {
          mb.addBox(u0, u1, v0, v1, zTop - 0.08, zTop + embossH, {
            top: 'studs',
            sides: 'studs',
            bottom: 'body',
          });
        }
        col = end + 1;
      }
    }
  }
}

/**
 * Main entry point: generate a 100% watertight, fit-compensated 3D brick mesh!
 */
export function generateBrickMesh(
  spec: BrickSpec,
  fit: FitSettings,
  scalePercent = 100
): BrickMeshData {
  const s = clamp(scalePercent, 50, 1000) / 100;
  const mb = new MeshBuilder();

  switch (spec.family) {
    case 'brick':
    case 'plate':
    case 'tile':
    case 'baseplate':
    case 'jumper':
    case 'textTile':
      buildStandardRectangular(mb, spec, fit, s);
      break;
    case 'snotBrick':
      buildSnotBrick(mb, spec, fit, s);
      break;
    case 'slope':
      buildSlope(mb, spec, fit, s);
      break;
    case 'invertedSlope':
      buildInvertedSlope(mb, spec, fit, s);
      break;
    case 'cornerBrick':
    case 'cornerPlate':
      buildCornerBrick(mb, spec, fit, s);
      break;
    case 'roundBrick':
    case 'roundPlate':
      buildRoundBrickOrPlate(mb, spec, fit, s);
      break;
    case 'roundOpenPlate':
      buildRoundOpenOrFull4x4(mb, spec, fit, s, true);
      break;
    case 'technicBrick':
      buildTechnicBrick(mb, spec, fit, s);
      break;
    case 'technicBeam':
      buildTechnicBeam(mb, spec, fit, s);
      break;
    case 'technicAxle':
      buildTechnicAxle(mb, spec, fit, s);
      break;
    case 'technicPin':
      buildTechnicPin(mb, spec, fit, s);
      break;
    case 'calibrationStrip':
      buildCalibrationStrip(mb, spec, fit, s);
      break;
    default:
      buildStandardRectangular(mb, spec, fit, s);
      break;
  }

  return mb.build(1.0);
}
