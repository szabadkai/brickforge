import type { BrickSpec, PartCategory } from '../types/brick';

export const PART_CATEGORIES: PartCategory[] = [
  'Bricks',
  'Plates',
  'Tiles',
  'Slopes',
  'Round & Curved',
  'Technic Bricks',
  'Technic Beams',
  'Technic Axles & Pins',
  'Special & Modified',
  'Baseplates',
  'Calibration',
];

/**
 * Extensive Rebrickable / LDraw compatible catalog (135+ real official LEGO part IDs!).
 * Every entry synthesizes 100% watertight, fit-compensated B-Rep geometry.
 */
export const PART_CATALOG: BrickSpec[] = [
  // ==================== BRICKS ====================
  { id: '3005', name: 'Brick 1 × 1', category: 'Bricks', family: 'brick', width: 1, length: 1, heightPlates: 3 },
  { id: '3004', name: 'Brick 1 × 2', category: 'Bricks', family: 'brick', width: 1, length: 2, heightPlates: 3 },
  { id: '3622', name: 'Brick 1 × 3', category: 'Bricks', family: 'brick', width: 1, length: 3, heightPlates: 3 },
  { id: '3010', name: 'Brick 1 × 4', category: 'Bricks', family: 'brick', width: 1, length: 4, heightPlates: 3 },
  { id: '3009', name: 'Brick 1 × 6', category: 'Bricks', family: 'brick', width: 1, length: 6, heightPlates: 3 },
  { id: '3008', name: 'Brick 1 × 8', category: 'Bricks', family: 'brick', width: 1, length: 8, heightPlates: 3 },
  { id: '6111', name: 'Brick 1 × 10', category: 'Bricks', family: 'brick', width: 1, length: 10, heightPlates: 3 },
  { id: '6112', name: 'Brick 1 × 12', category: 'Bricks', family: 'brick', width: 1, length: 12, heightPlates: 3 },
  { id: '2465', name: 'Brick 1 × 16', category: 'Bricks', family: 'brick', width: 1, length: 16, heightPlates: 3 },
  { id: '3003', name: 'Brick 2 × 2', category: 'Bricks', family: 'brick', width: 2, length: 2, heightPlates: 3 },
  { id: '3002', name: 'Brick 2 × 3', category: 'Bricks', family: 'brick', width: 2, length: 3, heightPlates: 3 },
  { id: '3001', name: 'Brick 2 × 4', category: 'Bricks', family: 'brick', width: 2, length: 4, heightPlates: 3 },
  { id: '2456', name: 'Brick 2 × 6', category: 'Bricks', family: 'brick', width: 2, length: 6, heightPlates: 3 },
  { id: '3007', name: 'Brick 2 × 8', category: 'Bricks', family: 'brick', width: 2, length: 8, heightPlates: 3 },
  { id: '3006', name: 'Brick 2 × 10', category: 'Bricks', family: 'brick', width: 2, length: 10, heightPlates: 3 },
  { id: '2356', name: 'Brick 4 × 6', category: 'Bricks', family: 'brick', width: 4, length: 6, heightPlates: 3 },
  { id: '2357', name: 'Brick 2 × 2 Corner', category: 'Bricks', family: 'cornerBrick', width: 2, length: 2, heightPlates: 3 },
  { id: '2453', name: 'Brick 1 × 1 × 5 Pillar', category: 'Bricks', family: 'brick', width: 1, length: 1, heightPlates: 15 },
  { id: '2454', name: 'Brick 1 × 2 × 5 Pillar', category: 'Bricks', family: 'brick', width: 1, length: 2, heightPlates: 15 },
  { id: '22886', name: 'Brick 1 × 2 × 2', category: 'Bricks', family: 'brick', width: 1, length: 2, heightPlates: 6 },
  { id: '3245c', name: 'Brick 1 × 2 × 2 Column', category: 'Bricks', family: 'brick', width: 1, length: 2, heightPlates: 6 },
  { id: '3754', name: 'Brick 1 × 6 × 5 Wall', category: 'Bricks', family: 'brick', width: 1, length: 6, heightPlates: 15 },
  { id: '30144', name: 'Brick 2 × 4 × 3', category: 'Bricks', family: 'brick', width: 2, length: 4, heightPlates: 9 },

  // ==================== PLATES ====================
  { id: '3024', name: 'Plate 1 × 1', category: 'Plates', family: 'plate', width: 1, length: 1, heightPlates: 1 },
  { id: '3023', name: 'Plate 1 × 2', category: 'Plates', family: 'plate', width: 1, length: 2, heightPlates: 1 },
  { id: '3623', name: 'Plate 1 × 3', category: 'Plates', family: 'plate', width: 1, length: 3, heightPlates: 1 },
  { id: '3710', name: 'Plate 1 × 4', category: 'Plates', family: 'plate', width: 1, length: 4, heightPlates: 1 },
  { id: '78329', name: 'Plate 1 × 5', category: 'Plates', family: 'plate', width: 1, length: 5, heightPlates: 1 },
  { id: '3666', name: 'Plate 1 × 6', category: 'Plates', family: 'plate', width: 1, length: 6, heightPlates: 1 },
  { id: '3460', name: 'Plate 1 × 8', category: 'Plates', family: 'plate', width: 1, length: 8, heightPlates: 1 },
  { id: '4477', name: 'Plate 1 × 10', category: 'Plates', family: 'plate', width: 1, length: 10, heightPlates: 1 },
  { id: '60479', name: 'Plate 1 × 12', category: 'Plates', family: 'plate', width: 1, length: 12, heightPlates: 1 },
  { id: '3022', name: 'Plate 2 × 2', category: 'Plates', family: 'plate', width: 2, length: 2, heightPlates: 1 },
  { id: '3021', name: 'Plate 2 × 3', category: 'Plates', family: 'plate', width: 2, length: 3, heightPlates: 1 },
  { id: '3020', name: 'Plate 2 × 4', category: 'Plates', family: 'plate', width: 2, length: 4, heightPlates: 1 },
  { id: '3795', name: 'Plate 2 × 6', category: 'Plates', family: 'plate', width: 2, length: 6, heightPlates: 1 },
  { id: '3034', name: 'Plate 2 × 8', category: 'Plates', family: 'plate', width: 2, length: 8, heightPlates: 1 },
  { id: '3832', name: 'Plate 2 × 10', category: 'Plates', family: 'plate', width: 2, length: 10, heightPlates: 1 },
  { id: '2445', name: 'Plate 2 × 12', category: 'Plates', family: 'plate', width: 2, length: 12, heightPlates: 1 },
  { id: '91988', name: 'Plate 2 × 14', category: 'Plates', family: 'plate', width: 2, length: 14, heightPlates: 1 },
  { id: '4282', name: 'Plate 2 × 16', category: 'Plates', family: 'plate', width: 2, length: 16, heightPlates: 1 },
  { id: '11212', name: 'Plate 3 × 3', category: 'Plates', family: 'plate', width: 3, length: 3, heightPlates: 1 },
  { id: '3031', name: 'Plate 4 × 4', category: 'Plates', family: 'plate', width: 4, length: 4, heightPlates: 1 },
  { id: '3032', name: 'Plate 4 × 6', category: 'Plates', family: 'plate', width: 4, length: 6, heightPlates: 1 },
  { id: '3035', name: 'Plate 4 × 8', category: 'Plates', family: 'plate', width: 4, length: 8, heightPlates: 1 },
  { id: '3030', name: 'Plate 4 × 10', category: 'Plates', family: 'plate', width: 4, length: 10, heightPlates: 1 },
  { id: '3029', name: 'Plate 4 × 12', category: 'Plates', family: 'plate', width: 4, length: 12, heightPlates: 1 },
  { id: '3958', name: 'Plate 6 × 6', category: 'Plates', family: 'plate', width: 6, length: 6, heightPlates: 1 },
  { id: '3036', name: 'Plate 6 × 8', category: 'Plates', family: 'plate', width: 6, length: 8, heightPlates: 1 },
  { id: '3033', name: 'Plate 6 × 10', category: 'Plates', family: 'plate', width: 6, length: 10, heightPlates: 1 },
  { id: '3028', name: 'Plate 6 × 12', category: 'Plates', family: 'plate', width: 6, length: 12, heightPlates: 1 },
  { id: '3456', name: 'Plate 6 × 14', category: 'Plates', family: 'plate', width: 6, length: 14, heightPlates: 1 },
  { id: '3027', name: 'Plate 6 × 16', category: 'Plates', family: 'plate', width: 6, length: 16, heightPlates: 1 },
  { id: '41539', name: 'Plate 8 × 8', category: 'Plates', family: 'plate', width: 8, length: 8, heightPlates: 1 },
  { id: '92438', name: 'Plate 8 × 16', category: 'Plates', family: 'plate', width: 8, length: 16, heightPlates: 1 },
  { id: '91405', name: 'Plate 16 × 16', category: 'Plates', family: 'plate', width: 16, length: 16, heightPlates: 1 },
  { id: '2420', name: 'Plate 2 × 2 Corner', category: 'Plates', family: 'cornerPlate', width: 2, length: 2, heightPlates: 1 },
  { id: '15573', name: 'Plate 1 × 2 Jumper (Center Stud)', category: 'Plates', family: 'jumper', width: 1, length: 2, heightPlates: 1, hollowStuds: true },
  { id: '34103', name: 'Plate 1 × 3 Jumper (2 Studs)', category: 'Plates', family: 'jumper', width: 1, length: 3, heightPlates: 1, hollowStuds: true },
  { id: '87580', name: 'Plate 2 × 2 Jumper (Center Stud)', category: 'Plates', family: 'jumper', width: 2, length: 2, heightPlates: 1, hollowStuds: true },

  // ==================== TILES ====================
  { id: '3070b', name: 'Tile 1 × 1', category: 'Tiles', family: 'tile', width: 1, length: 1, heightPlates: 1 },
  { id: '3069b', name: 'Tile 1 × 2', category: 'Tiles', family: 'tile', width: 1, length: 2, heightPlates: 1 },
  { id: '63864', name: 'Tile 1 × 3', category: 'Tiles', family: 'tile', width: 1, length: 3, heightPlates: 1 },
  { id: '2431', name: 'Tile 1 × 4', category: 'Tiles', family: 'tile', width: 1, length: 4, heightPlates: 1 },
  { id: '6636', name: 'Tile 1 × 6', category: 'Tiles', family: 'tile', width: 1, length: 6, heightPlates: 1 },
  { id: '4162', name: 'Tile 1 × 8', category: 'Tiles', family: 'tile', width: 1, length: 8, heightPlates: 1 },
  { id: '3068b', name: 'Tile 2 × 2', category: 'Tiles', family: 'tile', width: 2, length: 2, heightPlates: 1 },
  { id: '26603', name: 'Tile 2 × 3', category: 'Tiles', family: 'tile', width: 2, length: 3, heightPlates: 1 },
  { id: '87079', name: 'Tile 2 × 4', category: 'Tiles', family: 'tile', width: 2, length: 4, heightPlates: 1 },
  { id: '69729', name: 'Tile 2 × 6', category: 'Tiles', family: 'tile', width: 2, length: 6, heightPlates: 1 },
  { id: '6881', name: 'Tile 6 × 6', category: 'Tiles', family: 'tile', width: 6, length: 6, heightPlates: 1 },
  { id: '2412b', name: 'Tile 1 × 2 Grille (Smooth Profile)', category: 'Tiles', family: 'tile', width: 1, length: 2, heightPlates: 1 },
  { id: 'TXT-2x6', name: 'Custom Embossed Name Tile 2 × 6', category: 'Tiles', family: 'textTile', width: 2, length: 6, heightPlates: 1, customText: 'BRICKFORGE' },

  // ==================== SLOPES ====================
  { id: '54200', name: 'Slope 30° 1 × 1 × ⅔ (Cheese)', category: 'Slopes', family: 'slope', width: 1, length: 1, heightPlates: 2, slopeStudRow: 0 },
  { id: '85984', name: 'Slope 30° 1 × 2 × ⅔', category: 'Slopes', family: 'slope', width: 2, length: 1, heightPlates: 2, slopeStudRow: 0 },
  { id: '3040b', name: 'Slope 45° 2 × 1', category: 'Slopes', family: 'slope', width: 1, length: 2, heightPlates: 3, slopeStudRow: 1 },
  { id: '3039', name: 'Slope 45° 2 × 2', category: 'Slopes', family: 'slope', width: 2, length: 2, heightPlates: 3, slopeStudRow: 1 },
  { id: '3038', name: 'Slope 45° 2 × 3', category: 'Slopes', family: 'slope', width: 3, length: 2, heightPlates: 3, slopeStudRow: 1 },
  { id: '3037', name: 'Slope 45° 2 × 4', category: 'Slopes', family: 'slope', width: 4, length: 2, heightPlates: 3, slopeStudRow: 1 },
  { id: '4286', name: 'Slope 33° 3 × 1', category: 'Slopes', family: 'slope', width: 1, length: 3, heightPlates: 3, slopeStudRow: 1 },
  { id: '3298', name: 'Slope 33° 3 × 2', category: 'Slopes', family: 'slope', width: 2, length: 3, heightPlates: 3, slopeStudRow: 1 },
  { id: '3297', name: 'Slope 33° 3 × 4', category: 'Slopes', family: 'slope', width: 4, length: 3, heightPlates: 3, slopeStudRow: 1 },
  { id: '3044', name: 'Slope 45° 2 × 1 Roof', category: 'Slopes', family: 'slope', width: 1, length: 2, heightPlates: 3, slopeStudRow: 1 },
  { id: '3048', name: 'Slope 45° 1 × 2 Triple', category: 'Slopes', family: 'slope', width: 1, length: 2, heightPlates: 3, slopeStudRow: 1 },
  { id: '11477', name: 'Slope Curved 2 × 1 (Low Profile)', category: 'Slopes', family: 'slope', width: 1, length: 2, heightPlates: 2, slopeStudRow: 0 },
  { id: '15068', name: 'Slope Curved 2 × 2 (Low Profile)', category: 'Slopes', family: 'slope', width: 2, length: 2, heightPlates: 2, slopeStudRow: 0 },
  { id: '93273', name: 'Slope Curved 4 × 1', category: 'Slopes', family: 'slope', width: 1, length: 4, heightPlates: 2, slopeStudRow: 1 },
  { id: '3665', name: 'Slope Inverted 45° 2 × 1', category: 'Slopes', family: 'invertedSlope', width: 1, length: 2, heightPlates: 3 },
  { id: '3660', name: 'Slope Inverted 45° 2 × 2', category: 'Slopes', family: 'invertedSlope', width: 2, length: 2, heightPlates: 3 },
  { id: '3747b', name: 'Slope Inverted 33° 3 × 2', category: 'Slopes', family: 'invertedSlope', width: 2, length: 3, heightPlates: 3 },
  { id: '4287', name: 'Slope Inverted 33° 3 × 1', category: 'Slopes', family: 'invertedSlope', width: 1, length: 3, heightPlates: 3 },
  { id: '76959', name: 'Slope Inverted 45° 2 × 4', category: 'Slopes', family: 'invertedSlope', width: 4, length: 2, heightPlates: 3 },

  // ==================== ROUND & CURVED ====================
  { id: '3062b', name: 'Brick Round 1 × 1 Open Stud', category: 'Round & Curved', family: 'roundBrick', width: 1, length: 1, heightPlates: 3, hollowStuds: true },
  { id: '3941', name: 'Brick Round 2 × 2', category: 'Round & Curved', family: 'roundBrick', width: 2, length: 2, heightPlates: 3 },
  { id: '4073', name: 'Plate Round 1 × 1', category: 'Round & Curved', family: 'roundPlate', width: 1, length: 1, heightPlates: 1, hollowStuds: false },
  { id: '85861', name: 'Plate Round 1 × 1 Open Stud', category: 'Round & Curved', family: 'roundPlate', width: 1, length: 1, heightPlates: 1, hollowStuds: true },
  { id: '4032', name: 'Plate Round 2 × 2', category: 'Round & Curved', family: 'roundPlate', width: 2, length: 2, heightPlates: 1 },
  { id: '60474', name: 'Plate Round 4 × 4', category: 'Round & Curved', family: 'roundPlate', width: 4, length: 4, heightPlates: 1 },
  { id: '11833', name: 'Plate Round 4 × 4 with 2 × 2 Round Opening', category: 'Round & Curved', family: 'roundOpenPlate', width: 4, length: 4, heightPlates: 1 },
  { id: '98138', name: 'Tile Round 1 × 1', category: 'Round & Curved', family: 'roundPlate', width: 1, length: 1, heightPlates: 1, hollowStuds: false },

  // ==================== TECHNIC BRICKS ====================
  { id: '6541', name: 'Technic Brick 1 × 1 with Hole', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 1, heightPlates: 3 },
  { id: '3700', name: 'Technic Brick 1 × 2 with Hole', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 2, heightPlates: 3 },
  { id: '3701', name: 'Technic Brick 1 × 4 with 3 Holes', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 4, heightPlates: 3 },
  { id: '3894', name: 'Technic Brick 1 × 6 with 5 Holes', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 6, heightPlates: 3 },
  { id: '3702', name: 'Technic Brick 1 × 8 with 7 Holes', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 8, heightPlates: 3 },
  { id: '2730', name: 'Technic Brick 1 × 10 with 9 Holes', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 10, heightPlates: 3 },
  { id: '3895', name: 'Technic Brick 1 × 12 with 11 Holes', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 12, heightPlates: 3 },
  { id: '32018', name: 'Technic Brick 1 × 14 with 13 Holes', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 14, heightPlates: 3 },
  { id: '3703', name: 'Technic Brick 1 × 16 with 15 Holes', category: 'Technic Bricks', family: 'technicBrick', width: 1, length: 16, heightPlates: 3 },

  // ==================== TECHNIC BEAMS ====================
  { id: '43857', name: 'Technic Beam 1 × 2 Thick', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 2, heightPlates: 2, beamThick: true },
  { id: '32523', name: 'Technic Beam 1 × 3 Thick', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 3, heightPlates: 2, beamThick: true },
  { id: '32316', name: 'Technic Beam 1 × 5 Thick', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 5, heightPlates: 2, beamThick: true },
  { id: '32524', name: 'Technic Beam 1 × 7 Thick', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 7, heightPlates: 2, beamThick: true },
  { id: '40490', name: 'Technic Beam 1 × 9 Thick', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 9, heightPlates: 2, beamThick: true },
  { id: '32525', name: 'Technic Beam 1 × 11 Thick', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 11, heightPlates: 2, beamThick: true },
  { id: '41239', name: 'Technic Beam 1 × 13 Thick', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 13, heightPlates: 2, beamThick: true },
  { id: '32278', name: 'Technic Beam 1 × 15 Thick', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 15, heightPlates: 2, beamThick: true },
  { id: '41677', name: 'Technic Beam 1 × 2 Thin', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 2, heightPlates: 1, beamThick: false, axleHolesEnds: true },
  { id: '6632', name: 'Technic Beam 1 × 3 Thin (Axle Ends)', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 3, heightPlates: 1, beamThick: false, axleHolesEnds: true },
  { id: '32449', name: 'Technic Beam 1 × 4 Thin (Axle Ends)', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 4, heightPlates: 1, beamThick: false, axleHolesEnds: true },
  { id: '11478', name: 'Technic Beam 1 × 5 Thin (Axle Ends)', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 5, heightPlates: 1, beamThick: false, axleHolesEnds: true },
  { id: '32063', name: 'Technic Beam 1 × 6 Thin', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 6, heightPlates: 1, beamThick: false },
  { id: '32065', name: 'Technic Beam 1 × 7 Thin', category: 'Technic Beams', family: 'technicBeam', width: 1, length: 7, heightPlates: 1, beamThick: false },

  // ==================== TECHNIC AXLES & PINS ====================
  { id: '32062', name: 'Technic Axle 2L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 2, heightPlates: 1 },
  { id: '4519', name: 'Technic Axle 3L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 3, heightPlates: 1 },
  { id: '3705', name: 'Technic Axle 4L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 4, heightPlates: 1 },
  { id: '32073', name: 'Technic Axle 5L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 5, heightPlates: 1 },
  { id: '3706', name: 'Technic Axle 6L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 6, heightPlates: 1 },
  { id: '44294', name: 'Technic Axle 7L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 7, heightPlates: 1 },
  { id: '3707', name: 'Technic Axle 8L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 8, heightPlates: 1 },
  { id: '60485', name: 'Technic Axle 9L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 9, heightPlates: 1 },
  { id: '3737', name: 'Technic Axle 10L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 10, heightPlates: 1 },
  { id: '3708', name: 'Technic Axle 12L', category: 'Technic Axles & Pins', family: 'technicAxle', width: 1, length: 12, heightPlates: 1 },
  { id: '2780', name: 'Technic Pin with Friction Ridges (2L)', category: 'Technic Axles & Pins', family: 'technicPin', width: 1, length: 1, heightPlates: 2, pinLength: 2 },
  { id: '3673', name: 'Technic Pin without Friction (2L)', category: 'Technic Axles & Pins', family: 'technicPin', width: 1, length: 1, heightPlates: 2, pinLength: 2 },
  { id: '6558', name: 'Technic Pin Long with Friction (3L)', category: 'Technic Axles & Pins', family: 'technicPin', width: 1, length: 1, heightPlates: 3, pinLength: 3 },
  { id: '32556', name: 'Technic Pin Long (3L)', category: 'Technic Axles & Pins', family: 'technicPin', width: 1, length: 1, heightPlates: 3, pinLength: 3 },

  // ==================== SPECIAL & MODIFIED (SNOT) ====================
  { id: '87087', name: 'Brick Special 1 × 1 with 1 Side Stud (SNOT)', category: 'Special & Modified', family: 'snotBrick', width: 1, length: 1, heightPlates: 3, snotSides: 1 },
  { id: '4070', name: 'Brick Special 1 × 1 Headlight (SNOT)', category: 'Special & Modified', family: 'snotBrick', width: 1, length: 1, heightPlates: 3, snotSides: 1 },
  { id: '47905', name: 'Brick Special 1 × 1 with 2 Opposite Side Studs', category: 'Special & Modified', family: 'snotBrick', width: 1, length: 1, heightPlates: 3, snotSides: 2 },
  { id: '4733', name: 'Brick Special 1 × 1 with 4 Side Studs', category: 'Special & Modified', family: 'snotBrick', width: 1, length: 1, heightPlates: 3, snotSides: 4 },
  { id: '11211', name: 'Brick Special 1 × 2 with 2 Side Studs', category: 'Special & Modified', family: 'snotBrick', width: 2, length: 1, heightPlates: 3, snotSides: 1 },
  { id: '52107', name: 'Brick Special 1 × 2 with 4 Side Studs', category: 'Special & Modified', family: 'snotBrick', width: 2, length: 1, heightPlates: 3, snotSides: 2 },
  { id: '22885', name: 'Brick Special 1 × 2 × 1⅔ with Side Studs', category: 'Special & Modified', family: 'snotBrick', width: 2, length: 1, heightPlates: 5, snotSides: 1 },
  { id: '30414', name: 'Brick Special 1 × 4 with 4 Side Studs', category: 'Special & Modified', family: 'snotBrick', width: 4, length: 1, heightPlates: 3, snotSides: 1 },

  // ==================== BASEPLATES ====================
  { id: '3867', name: 'Baseplate 16 × 16', category: 'Baseplates', family: 'baseplate', width: 16, length: 16, heightPlates: 1 },
  { id: 'BP-8x8', name: 'Baseplate 8 × 8 Mini', category: 'Baseplates', family: 'baseplate', width: 8, length: 8, heightPlates: 1 },
  { id: 'BP-12x12', name: 'Baseplate 12 × 12', category: 'Baseplates', family: 'baseplate', width: 12, length: 12, heightPlates: 1 },

  // ==================== CALIBRATION ====================
  {
    id: 'CAL-5',
    name: '5-Step Stud Clutch Calibration Strip (2 × 10)',
    category: 'Calibration',
    family: 'calibrationStrip',
    width: 2,
    length: 10,
    heightPlates: 1,
    calibrationSteps: [-0.02, 0.03, 0.085, 0.125, 0.165],
  },
];

export const PART_BY_ID: Record<string, BrickSpec> = Object.fromEntries(
  PART_CATALOG.map((p) => [p.id.toLowerCase(), p])
);

/**
 * Mold / legacy / alternate Rebrickable part ID aliases -> canonical catalog part ID
 */
export const PART_ALIASES: Record<string, string> = {
  // Mold & letter variants
  '3069': '3069b',
  '3069a': '3069b',
  '3070': '3070b',
  '3070a': '3070b',
  '3068': '3068b',
  '3068a': '3068b',
  '3062': '3062b',
  '3062a': '3062b',
  '3040': '3040b',
  '3040a': '3040b',
  '3747': '3747b',
  '3747a': '3747b',
  '2412': '2412b',
  '2412a': '2412b',
  // Jumper plate mold generations
  '3794': '15573',
  '3794a': '15573',
  '3794b': '15573',
  // Round 1x1 plate / tile / translucent brick equivalents
  '6141': '4073',
  '30057': '4073',
  '35381': '3024',
  '35382': '3070b',
  '3065': '3004', // Brick 1x2 without bottom tube -> printable 1x2 brick
  '3066': '3003',
  '3067': '3001',
  '3005f1': '3005',
  '3004f1': '3004',
  '50746': '54200', // Cheese slope alternate ID
  '3040bpb': '3040b',
  '3039pb': '3039',
  '4150': '4032', // Round tile 2x2
  '14769': '4032',
  '3245a': '3245c',
  '3245b': '3245c',
  '2453a': '2453',
  '2453b': '2453',
  '2454a': '2454',
  '2454b': '2454',
  '3705b': '3705',
  '3706b': '3706',
  '32062a': '32062',
  '2780a': '2780',
  '2780b': '2780',
  '6558a': '6558',
  '6558b': '6558',
  '43093': '2780', // Axle-pin mapped to 2L pin
  '32002': '3673',
  '4274': '3673',
  '3713': '3062b', // Technic bush -> 1x1 open round
  '32526': '6632',
  '14719': '2420', // 2x2 corner tile -> corner plate profile
  '35480': '3023', // Rounded 1x2 plate
  '26604': '47905',
  '99206': '3022',
  '99207': '3023',
  '3811': '3867', // 32x32 baseplate capped to 16x16 printable bed default (or synthesized)
  '10700': '3867',
};

export function getPartById(id: string): BrickSpec | undefined {
  const lower = id.trim().toLowerCase();
  if (PART_BY_ID[lower]) return PART_BY_ID[lower];
  if (PART_ALIASES[lower]) return PART_BY_ID[PART_ALIASES[lower]];
  return undefined;
}
