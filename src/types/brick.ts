export type FitZone =
  | 'body'
  | 'studs'
  | 'outerWalls'
  | 'innerWalls'
  | 'tubes'
  | 'tubeInner'
  | 'axles'
  | 'axleHoles'
  | 'pins'
  | 'pinHoles'
  | 'bars'
  | 'clips';

export interface FitSettings {
  // STUDS group (primary)
  studs: number;        // mm delta on stud OD (+ = fatter/tighter), default +0.085
  tubes: number;        // mm delta on underside tube/pin OD (+ = fatter/tighter), default +0.100
  innerWalls: number;   // mm delta inward on inner walls (+ = tighter grip), default +0.015
  // TECHNIC group (primary)
  axles: number;        // mm delta on cross axle thickness (+ = tighter), default +0.040
  axleHoles: number;    // mm delta on cross axle hole (- = looser/wider), default -0.220
  pins: number;         // mm delta on technic pin OD (- = thinner/looser), default -0.070
  pinHoles: number;     // mm delta on technic pin hole (- = wider/looser), default -0.100
  // ADVANCED group (6 more = 13 total settings)
  outerWalls: number;   // mm delta on outer perimeter (- = thinner/more clearance), default -0.050
  tubeInner: number;    // mm delta on tube inner hole (- = wider), default -0.040
  bars: number;         // mm delta on 3.18mm bar OD, default +0.020
  clips: number;        // mm delta on clip gap, default -0.030
  chamfer: number;      // mm top chamfer on studs (0.0 - 0.45), default 0.20
  segments: number;     // radial cylinder resolution: 16 | 24 | 36 | 48
}

export type PartFamily =
  | 'brick'
  | 'plate'
  | 'tile'
  | 'baseplate'
  | 'jumper'
  | 'slope'
  | 'invertedSlope'
  | 'roundBrick'
  | 'roundPlate'
  | 'roundOpenPlate'
  | 'cornerBrick'
  | 'cornerPlate'
  | 'technicBrick'
  | 'technicBeam'
  | 'technicAxle'
  | 'technicPin'
  | 'snotBrick'
  | 'textTile'
  | 'calibrationStrip';

export type PartCategory =
  | 'Bricks'
  | 'Plates'
  | 'Tiles'
  | 'Slopes'
  | 'Round & Curved'
  | 'Technic Bricks'
  | 'Technic Beams'
  | 'Technic Axles & Pins'
  | 'Special & Modified'
  | 'Baseplates'
  | 'Calibration';

export interface BrickSpec {
  id: string;           // Official-style part code (e.g., "3001", "3020", "11833", "custom")
  name: string;         // Human readable name (e.g., "Brick 2 × 4")
  category: PartCategory;
  family: PartFamily;
  width: number;        // Stud units along X (e.g., 2)
  length: number;       // Stud units along Y (e.g., 4)
  heightPlates: number; // Height in plate units (1 = 3.2mm plate, 3 = 9.6mm brick)
  hollowStuds?: boolean;
  slopeStudRow?: number; // Number of stud rows at top of slope (default 1)
  slopeSide?: 'front' | 'double';
  snotSides?: number;   // 1, 2, or 4 side studs
  axleHolesEnds?: boolean; // For Technic beams: cross axle holes at ends
  beamThick?: boolean;  // Full 7.8mm vs half-width 3.8mm Technic beam
  pinLength?: number;   // 2L or 3L pin
  customText?: string;  // For textTile
  calibrationSteps?: number[]; // Stud delta steps for calibration strip
  tags?: string[];
}

export interface LegoColor {
  id: number;           // LDraw / Rebrickable color ID
  name: string;
  hex: string;
  finish?: 'solid' | 'metallic' | 'translucent';
}

export interface FilamentSpool {
  id: string;
  brand: string;
  material: 'PLA' | 'PLA+' | 'PETG' | 'ABS' | 'ASA';
  name: string;
  hex: string;
  mappedColorIds: number[]; // Optional explicit mapping
}

export interface PrinterPreset {
  id: string;
  brand: string;
  model: string;
  bedX: number;         // mm
  bedY: number;         // mm
  bedZ: number;         // mm
  speedFactor: number;  // Relative print speed (1.0 = Bambu P1S reference)
  slicer: 'Bambu Studio' | 'OrcaSlicer' | 'PrusaSlicer';
  recommendedProfileId: string;
}

export interface MeshStats {
  triangles: number;
  vertices: number;
  sizeX: number;        // mm
  sizeY: number;        // mm
  sizeZ: number;        // mm
  volumeCm3: number;    // exact signed volume in cm^3
  filamentGrams: number;// estimated PLA grams (wall + infill model)
  printMinutes: number; // estimated print time on reference printer
  isManifold: boolean;
  boundaryEdges: number;
  nonManifoldEdges: number;
  zonesPresent: FitZone[];
}

export interface BrickMeshData {
  // Indexed vertex positions [x0,y0,z0, x1,y1,z1, ...] in mm, Z-up, bottom resting on z=0, centered in XY
  positions: Float32Array;
  // Triangle indices [a0,b0,c0, ...]
  indices: Uint32Array;
  // Per-triangle FitZone tag (length = indices.length / 3)
  triangleZones: FitZone[];
  stats: MeshStats;
}

export interface BuildQueueItem {
  uid: string;
  spec: BrickSpec;
  colorId: number;
  quantity: number;
  ownedQty: number;     // For "Print only missing pieces" toggle
}

export interface PlacedPart {
  uid: string;
  itemUid: string;
  spec: BrickSpec;
  colorId: number;
  colorHex: string;
  colorName: string;
  x: number;            // center X on bed (mm)
  y: number;            // center Y on bed (mm)
  widthMm: number;      // placed footprint X (mm)
  lengthMm: number;     // placed footprint Y (mm)
  heightMm: number;
  rotated: boolean;     // rotated 90 deg around Z
  filamentGrams: number;
  printMinutes: number;
}

export interface PackedPlate {
  plateIndex: number;   // 1-based
  label: string;
  colorId: number | null; // null if mixed plate
  colorHex: string;
  colorName: string;
  spoolName?: string;
  parts: PlacedPart[];
  filamentGrams: number;
  printMinutes: number;
  bedUsagePercent: number;
}

export interface SetDefinition {
  setNumber: string;
  name: string;
  year: number;
  theme: string;
  description: string;
  items: Array<{
    partId: string;
    colorId: number;
    quantity: number;
  }>;
}

export const FIT_ZONE_META: Record<
  FitZone,
  { label: string; color: string; description: string }
> = {
  body: {
    label: 'Neutral body',
    color: '#8E9BA8',
    description: 'Structural roof, slopes, and non-mating faces',
  },
  studs: {
    label: 'Studs',
    color: '#D92B1C',
    description: 'Top stud outer cylinder & chamfer (controls clutch grip)',
  },
  outerWalls: {
    label: 'Outer walls',
    color: '#1E6AD6',
    description: 'Exterior perimeter walls (clearance between adjacent bricks)',
  },
  innerWalls: {
    label: 'Inner walls',
    color: '#E8A817',
    description: 'Interior cavity walls (grips outer row of studs below)',
  },
  tubes: {
    label: 'Underside tubes',
    color: '#1D9A55',
    description: 'Anti-stud tubes & 1×N pins (primary underside clutch)',
  },
  tubeInner: {
    label: 'Tube bores',
    color: '#16A085',
    description: 'Inner bore of underside tubes',
  },
  axles: {
    label: 'Axles',
    color: '#0E9AA7',
    description: 'Technic cross-axle blades & shaft',
  },
  axleHoles: {
    label: 'Axle holes',
    color: '#2980B9',
    description: 'Technic cross-shaped axle receivers',
  },
  pins: {
    label: 'Pins',
    color: '#7C4DFF',
    description: 'Technic connector pin shafts & retention lips',
  },
  pinHoles: {
    label: 'Pin holes',
    color: '#C0398F',
    description: 'Technic round pin holes & counterbores',
  },
  bars: {
    label: 'Bars',
    color: '#E67E22',
    description: '3.18 mm bar & rod cylinders',
  },
  clips: {
    label: 'Clips',
    color: '#8E44AD',
    description: 'Clip jaws & hinge openings',
  },
};
