import type { SetDefinition } from '../types/brick';

export const CURATED_SETS: SetDefinition[] = [
  {
    setNumber: '31160',
    name: 'Creator: Race Plane & Pit Stand',
    year: 2025,
    theme: 'Creator 3-in-1',
    description: 'Compact swooshable aerobatic racer with slopes, round cowling plate (11833), Technic prop axle, and display base.',
    items: [
      { partId: '11833', colorId: 0, quantity: 1 },
      { partId: '3001', colorId: 4, quantity: 4 },
      { partId: '3004', colorId: 15, quantity: 6 },
      { partId: '3020', colorId: 4, quantity: 6 },
      { partId: '3034', colorId: 15, quantity: 4 },
      { partId: '3039', colorId: 4, quantity: 4 },
      { partId: '3040b', colorId: 14, quantity: 4 },
      { partId: '3660', colorId: 15, quantity: 2 },
      { partId: '3069b', colorId: 14, quantity: 6 },
      { partId: '2431', colorId: 4, quantity: 4 },
      { partId: '54200', colorId: 1, quantity: 4 },
      { partId: '3700', colorId: 72, quantity: 2 },
      { partId: '3705', colorId: 0, quantity: 2 },
      { partId: '2780', colorId: 0, quantity: 4 },
      { partId: '4032', colorId: 71, quantity: 2 },
      { partId: '3031', colorId: 72, quantity: 2 },
    ],
  },
  {
    setNumber: '10305',
    name: 'Castle Watchtower Module',
    year: 2024,
    theme: 'Icons / Classic Castle',
    description: 'Modular stone battlements with corner bricks, arrow-slit SNOT detail, inverted corbels, and courtyard tiles.',
    items: [
      { partId: '3036', colorId: 2, quantity: 2 },
      { partId: '3001', colorId: 71, quantity: 10 },
      { partId: '3004', colorId: 71, quantity: 12 },
      { partId: '3005', colorId: 72, quantity: 8 },
      { partId: '2357', colorId: 71, quantity: 8 },
      { partId: '3660', colorId: 72, quantity: 4 },
      { partId: '3039', colorId: 72, quantity: 4 },
      { partId: '3068b', colorId: 70, quantity: 6 },
      { partId: '2431', colorId: 70, quantity: 4 },
      { partId: '87087', colorId: 72, quantity: 4 },
      { partId: '3024', colorId: 4, quantity: 4 },
      { partId: '4073', colorId: 14, quantity: 4 },
    ],
  },
  {
    setNumber: '42170',
    name: 'Technic Mini Crane Mechanism',
    year: 2025,
    theme: 'Technic',
    description: 'Working pin-and-beam crane boom showcasing tuned Technic pin holes, cross axles, and friction pins.',
    items: [
      { partId: '32524', colorId: 14, quantity: 4 },
      { partId: '32316', colorId: 14, quantity: 4 },
      { partId: '32523', colorId: 72, quantity: 4 },
      { partId: '6632', colorId: 4, quantity: 4 },
      { partId: '3701', colorId: 0, quantity: 4 },
      { partId: '3702', colorId: 71, quantity: 2 },
      { partId: '3705', colorId: 0, quantity: 4 },
      { partId: '3706', colorId: 72, quantity: 2 },
      { partId: '2780', colorId: 0, quantity: 12 },
      { partId: '6558', colorId: 1, quantity: 6 },
      { partId: '3031', colorId: 72, quantity: 2 },
    ],
  },
  {
    setNumber: '21309',
    name: 'Desk Brick Starter Pack',
    year: 2026,
    theme: 'Classic',
    description: 'Essential assortment of 2×4, 2×2, 1×2 bricks, plates, tiles, and slopes in primary colors — great first print test.',
    items: [
      { partId: '3001', colorId: 4, quantity: 6 },
      { partId: '3001', colorId: 14, quantity: 6 },
      { partId: '3001', colorId: 1, quantity: 6 },
      { partId: '3003', colorId: 15, quantity: 6 },
      { partId: '3004', colorId: 2, quantity: 6 },
      { partId: '3020', colorId: 71, quantity: 6 },
      { partId: '3069b', colorId: 0, quantity: 6 },
      { partId: '3039', colorId: 4, quantity: 4 },
    ],
  },
];

export function findCuratedSet(query: string): SetDefinition | undefined {
  const clean = query.trim().replace(/-1$/, '').toLowerCase();
  return CURATED_SETS.find(
    (s) =>
      s.setNumber.toLowerCase() === clean ||
      s.name.toLowerCase().includes(clean)
  );
}
