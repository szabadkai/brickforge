import type { FilamentSpool, LegoColor } from '../types/brick';

// Official Rebrickable / LDraw color palette (primary picker colors first, followed by full Rebrickable ID map)
export const LEGO_COLORS: LegoColor[] = [
  { id: 4, name: 'Bright Red', hex: '#C91A09' },
  { id: 14, name: 'Bright Yellow', hex: '#F2CD37' },
  { id: 1, name: 'Bright Blue', hex: '#0055BF' },
  { id: 2, name: 'Green', hex: '#237841' },
  { id: 15, name: 'White', hex: '#F4F4F4' },
  { id: 0, name: 'Black', hex: '#1B2A34' },
  { id: 71, name: 'Light Bluish Gray', hex: '#A0A5A9' },
  { id: 72, name: 'Dark Bluish Gray', hex: '#6C6E68' },
  { id: 25, name: 'Orange', hex: '#FE8A18' },
  { id: 27, name: 'Lime', hex: '#BBE90B' },
  { id: 19, name: 'Tan', hex: '#E4CD9E' },
  { id: 28, name: 'Dark Tan', hex: '#958A73' },
  { id: 70, name: 'Reddish Brown', hex: '#582A12' },
  { id: 320, name: 'Dark Red', hex: '#720E0F' },
  { id: 272, name: 'Dark Blue', hex: '#0A3463' },
  { id: 288, name: 'Dark Green', hex: '#184632' },
  { id: 321, name: 'Dark Azure', hex: '#078BC9' },
  { id: 322, name: 'Medium Azure', hex: '#36AEBF' },
  { id: 323, name: 'Light Aqua', hex: '#ADC3C0' },
  { id: 26, name: 'Magenta', hex: '#923978' },
  { id: 85, name: 'Dark Purple', hex: '#3F3691' },
  { id: 222, name: 'Light Purple', hex: '#E4ADC8' },
  { id: 191, name: 'Bright Light Orange', hex: '#F8BB3D' },
  { id: 378, name: 'Sand Green', hex: '#A0BCAC' },
  { id: 379, name: 'Sand Blue', hex: '#6074A1' },
  { id: 330, name: 'Olive Green', hex: '#9B9A5A' },
  { id: 484, name: 'Dark Orange', hex: '#A95500' },
  { id: 297, name: 'Pearl Gold', hex: '#AA7F2E', finish: 'metallic' },
];

// Extended Rebrickable color dictionary (includes legacy, translucent, pastel, metallic, & special IDs)
const EXTRA_REBRICKABLE_COLORS: LegoColor[] = [
  { id: 3, name: 'Dark Turquoise', hex: '#008F9B' },
  { id: 5, name: 'Dark Pink', hex: '#C870A0' },
  { id: 6, name: 'Brown', hex: '#583927' },
  { id: 7, name: 'Light Gray', hex: '#9BA19D' },
  { id: 8, name: 'Dark Gray', hex: '#6D6E5C' },
  { id: 9, name: 'Light Blue', hex: '#B4D2E3' },
  { id: 10, name: 'Bright Green', hex: '#4B9F4A' },
  { id: 11, name: 'Light Turquoise', hex: '#55A5AF' },
  { id: 12, name: 'Salmon', hex: '#F2705E' },
  { id: 13, name: 'Pink', hex: '#FC97AC' },
  { id: 17, name: 'Light Green', hex: '#C2DAB8' },
  { id: 18, name: 'Light Yellow', hex: '#FBE696' },
  { id: 20, name: 'Light Violet', hex: '#C9CAE2' },
  { id: 22, name: 'Purple', hex: '#81007B' },
  { id: 23, name: 'Dark Blue-Violet', hex: '#2032B0' },
  { id: 29, name: 'Bright Pink', hex: '#E4ADC8' },
  { id: 30, name: 'Medium Lavender', hex: '#AC78BA' },
  { id: 31, name: 'Lavender', hex: '#E1D5ED' },
  { id: 33, name: 'Trans-Dark Blue', hex: '#0020A0', finish: 'translucent' },
  { id: 34, name: 'Trans-Green', hex: '#237841', finish: 'translucent' },
  { id: 35, name: 'Trans-Bright Green', hex: '#56E646', finish: 'translucent' },
  { id: 36, name: 'Trans-Red', hex: '#C91A09', finish: 'translucent' },
  { id: 40, name: 'Trans-Black', hex: '#635F52', finish: 'translucent' },
  { id: 41, name: 'Trans-Light Blue', hex: '#AEEFEC', finish: 'translucent' },
  { id: 42, name: 'Trans-Neon Green', hex: '#F8F184', finish: 'translucent' },
  { id: 43, name: 'Trans-Very Lt Blue', hex: '#C1DFF0', finish: 'translucent' },
  { id: 45, name: 'Trans-Dark Pink', hex: '#DF6695', finish: 'translucent' },
  { id: 46, name: 'Trans-Yellow', hex: '#F5CD2F', finish: 'translucent' },
  { id: 47, name: 'Trans-Clear', hex: '#FCFCFC', finish: 'translucent' },
  { id: 52, name: 'Trans-Purple', hex: '#A5A5CB', finish: 'translucent' },
  { id: 54, name: 'Trans-Neon Yellow', hex: '#DAB000', finish: 'translucent' },
  { id: 57, name: 'Trans-Neon Orange', hex: '#FF800D', finish: 'translucent' },
  { id: 68, name: 'Very Light Orange', hex: '#F3CF9B' },
  { id: 69, name: 'Light Purple', hex: '#CD6298' },
  { id: 73, name: 'Medium Blue', hex: '#5A93DB' },
  { id: 74, name: 'Medium Green', hex: '#73DCA1' },
  { id: 78, name: 'Light Nougat', hex: '#F6D7B3' },
  { id: 84, name: 'Medium Nougat', hex: '#AA7D55' },
  { id: 86, name: 'Light Flesh', hex: '#EAB892' },
  { id: 92, name: 'Nougat', hex: '#D09168' },
  { id: 110, name: 'Violet', hex: '#4354A3' },
  { id: 115, name: 'Medium Lime', hex: '#C7D23C' },
  { id: 118, name: 'Aqua', hex: '#B3D7D1' },
  { id: 135, name: 'Pearl Light Gray', hex: '#9CA3A8', finish: 'metallic' },
  { id: 148, name: 'Pearl Dark Gray', hex: '#575857', finish: 'metallic' },
  { id: 151, name: 'Very Light Bluish Gray', hex: '#E6E3E0' },
  { id: 179, name: 'Flat Silver', hex: '#898788', finish: 'metallic' },
  { id: 182, name: 'Trans-Orange', hex: '#F08F1C', finish: 'translucent' },
  { id: 212, name: 'Bright Light Blue', hex: '#9FC3E9' },
  { id: 226, name: 'Bright Light Yellow', hex: '#FFF03A' },
  { id: 232, name: 'Sky Blue', hex: '#7DBFDD' },
  { id: 308, name: 'Dark Brown', hex: '#352100' },
  { id: 313, name: 'Maersk Blue', hex: '#3592C3' },
  { id: 326, name: 'Yellowish Green', hex: '#DFEEA5' },
  { id: 351, name: 'Medium Dark Pink', hex: '#F785B1' },
  { id: 366, name: 'Earth Orange', hex: '#FA9C1C' },
  { id: 373, name: 'Sand Purple', hex: '#845E84' },
  { id: 450, name: 'Fabuland Brown', hex: '#B67B50' },
  { id: 462, name: 'Medium Orange', hex: '#FFA70B' },
  { id: 1000, name: 'Glow In Dark White', hex: '#D9D9D9' },
  { id: 1004, name: 'Coral', hex: '#FF698F' },
  { id: 1005, name: 'Vibrant Yellow', hex: '#EBD800' },
  { id: 1006, name: 'Medium Tan', hex: '#D9BB7B' },
  { id: 1007, name: 'Reddish Orange', hex: '#CA4C0B' },
  { id: 1008, name: 'Sienna Brown', hex: '#915C3C' },
  { id: 1009, name: 'Umber Brown', hex: '#5E3F33' },
  { id: 9999, name: 'Any Color', hex: '#A0A5A9' },
];

export const ALL_REBRICKABLE_COLORS: LegoColor[] = [
  ...LEGO_COLORS,
  ...EXTRA_REBRICKABLE_COLORS,
];

export const COLOR_BY_ID: Record<number, LegoColor> = Object.fromEntries(
  ALL_REBRICKABLE_COLORS.map((c) => [c.id, c])
);

const COLOR_BY_NAME: Record<string, LegoColor> = Object.fromEntries(
  ALL_REBRICKABLE_COLORS.map((c) => [c.name.toLowerCase(), c])
);

export function getLegoColor(colorId: number): LegoColor {
  return COLOR_BY_ID[colorId] ?? { id: colorId, name: `Color #${colorId}`, hex: '#A0A5A9' };
}

export function resolveRebrickableColor(raw: string | number): LegoColor {
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    return getLegoColor(raw);
  }
  const s = String(raw ?? '').trim();
  if (/^-?\d+$/.test(s)) {
    return getLegoColor(parseInt(s, 10));
  }
  const lower = s.toLowerCase();
  if (COLOR_BY_NAME[lower]) return COLOR_BY_NAME[lower];
  // Fuzzy match common aliases (e.g., "Red", "Yellow", "Blue", "Light Gray", "Dark Bluish Grey")
  const normalized = lower.replace(/grey/g, 'gray').replace(/_/g, ' ').replace(/-/g, ' ');
  if (normalized === 'red') return COLOR_BY_ID[4];
  if (normalized === 'yellow') return COLOR_BY_ID[14];
  if (normalized === 'blue') return COLOR_BY_ID[1];
  if (normalized === 'green') return COLOR_BY_ID[2];
  if (normalized === 'white') return COLOR_BY_ID[15];
  if (normalized === 'black') return COLOR_BY_ID[0];
  const partial = ALL_REBRICKABLE_COLORS.find((c) => c.name.toLowerCase().includes(normalized));
  return partial ?? COLOR_BY_ID[71];
}

export const DEFAULT_FILAMENT_SHELF: FilamentSpool[] = [
  {
    id: 'spool-bambu-red',
    brand: 'Bambu Lab',
    material: 'PLA',
    name: 'PLA Basic Red',
    hex: '#C12E1F',
    mappedColorIds: [4, 320, 36],
  },
  {
    id: 'spool-bambu-yellow',
    brand: 'Bambu Lab',
    material: 'PLA',
    name: 'PLA Basic Sunflower Yellow',
    hex: '#FEC600',
    mappedColorIds: [14, 191, 226, 46],
  },
  {
    id: 'spool-bambu-blue',
    brand: 'Bambu Lab',
    material: 'PLA',
    name: 'PLA Basic Cobalt Blue',
    hex: '#0056B8',
    mappedColorIds: [1, 272, 321, 73, 33],
  },
  {
    id: 'spool-bambu-white',
    brand: 'Bambu Lab',
    material: 'PLA',
    name: 'PLA Matte Ivory White',
    hex: '#F2F2EE',
    mappedColorIds: [15, 47, 151],
  },
  {
    id: 'spool-bambu-black',
    brand: 'Bambu Lab',
    material: 'PLA',
    name: 'PLA Matte Charcoal',
    hex: '#1E2226',
    mappedColorIds: [0, 40],
  },
  {
    id: 'spool-bambu-gray',
    brand: 'Bambu Lab',
    material: 'PLA',
    name: 'PLA Basic Light Gray',
    hex: '#9EA3A8',
    mappedColorIds: [71, 72, 7, 8, 179],
  },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(
    clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean,
    16
  );
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function findClosestSpool(colorId: number, spools: FilamentSpool[]): FilamentSpool | null {
  if (spools.length === 0) return null;
  const explicit = spools.find((s) => s.mappedColorIds.includes(colorId));
  if (explicit) return explicit;
  const target = getLegoColor(colorId);
  const [tr, tg, tb] = hexToRgb(target.hex);
  let best = spools[0];
  let bestDist = Infinity;
  for (const spool of spools) {
    const [sr, sg, sb] = hexToRgb(spool.hex);
    const dist = (tr - sr) ** 2 * 2 + (tg - sg) ** 2 * 4 + (tb - sb) ** 2 * 3;
    if (dist < bestDist) {
      bestDist = dist;
      best = spool;
    }
  }
  return best;
}
