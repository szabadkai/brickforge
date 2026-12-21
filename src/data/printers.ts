import type { PrinterPreset } from '../types/brick';

export const PRINTER_PRESETS: PrinterPreset[] = [
  // Bambu Lab
  { id: 'bambu-p1s', brand: 'Bambu Lab', model: 'P1S', bedX: 256, bedY: 256, bedZ: 256, speedFactor: 1.0, slicer: 'Bambu Studio', recommendedProfileId: 'default-100' },
  { id: 'bambu-x1c', brand: 'Bambu Lab', model: 'X1 Carbon', bedX: 256, bedY: 256, bedZ: 256, speedFactor: 1.05, slicer: 'Bambu Studio', recommendedProfileId: 'default-100' },
  { id: 'bambu-p1p', brand: 'Bambu Lab', model: 'P1P', bedX: 256, bedY: 256, bedZ: 256, speedFactor: 1.0, slicer: 'Bambu Studio', recommendedProfileId: 'default-100' },
  { id: 'bambu-a1', brand: 'Bambu Lab', model: 'A1', bedX: 256, bedY: 256, bedZ: 256, speedFactor: 0.95, slicer: 'Bambu Studio', recommendedProfileId: 'default-100' },
  { id: 'bambu-a1-mini', brand: 'Bambu Lab', model: 'A1 mini', bedX: 180, bedY: 180, bedZ: 180, speedFactor: 0.95, slicer: 'Bambu Studio', recommendedProfileId: 'default-100' },
  { id: 'bambu-h2d', brand: 'Bambu Lab', model: 'H2D', bedX: 350, bedY: 320, bedZ: 325, speedFactor: 1.15, slicer: 'Bambu Studio', recommendedProfileId: 'bambu-tight' },
  { id: 'bambu-x1e', brand: 'Bambu Lab', model: 'X1E', bedX: 256, bedY: 256, bedZ: 256, speedFactor: 1.05, slicer: 'Bambu Studio', recommendedProfileId: 'default-100' },

  // Prusa
  { id: 'prusa-core-one', brand: 'Prusa', model: 'CORE One', bedX: 250, bedY: 220, bedZ: 270, speedFactor: 0.95, slicer: 'PrusaSlicer', recommendedProfileId: 'prusa-mk4s' },
  { id: 'prusa-mk4s', brand: 'Prusa', model: 'MK4S', bedX: 250, bedY: 210, bedZ: 220, speedFactor: 0.9, slicer: 'PrusaSlicer', recommendedProfileId: 'prusa-mk4s' },
  { id: 'prusa-mk4', brand: 'Prusa', model: 'MK4', bedX: 250, bedY: 210, bedZ: 220, speedFactor: 0.85, slicer: 'PrusaSlicer', recommendedProfileId: 'prusa-mk4s' },
  { id: 'prusa-mini', brand: 'Prusa', model: 'MINI+', bedX: 180, bedY: 180, bedZ: 180, speedFactor: 0.72, slicer: 'PrusaSlicer', recommendedProfileId: 'prusa-mk4s' },
  { id: 'prusa-xl', brand: 'Prusa', model: 'XL (5-Tool)', bedX: 360, bedY: 360, bedZ: 360, speedFactor: 0.92, slicer: 'PrusaSlicer', recommendedProfileId: 'prusa-mk4s' },

  // Creality
  { id: 'creality-k2-plus', brand: 'Creality', model: 'K2 Plus', bedX: 350, bedY: 350, bedZ: 350, speedFactor: 1.0, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'creality-k1c', brand: 'Creality', model: 'K1C', bedX: 220, bedY: 220, bedZ: 250, speedFactor: 0.98, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'creality-k1-max', brand: 'Creality', model: 'K1 Max', bedX: 300, bedY: 300, bedZ: 300, speedFactor: 0.98, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'creality-ender3-v3', brand: 'Creality', model: 'Ender-3 V3', bedX: 220, bedY: 220, bedZ: 250, speedFactor: 0.8, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'creality-ender3-v3-se', brand: 'Creality', model: 'Ender-3 V3 SE', bedX: 220, bedY: 220, bedZ: 250, speedFactor: 0.65, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },

  // Elegoo
  { id: 'elegoo-centauri-carbon', brand: 'Elegoo', model: 'Centauri Carbon', bedX: 256, bedY: 256, bedZ: 256, speedFactor: 0.98, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'elegoo-neptune4-pro', brand: 'Elegoo', model: 'Neptune 4 Pro', bedX: 225, bedY: 225, bedZ: 265, speedFactor: 0.82, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'elegoo-neptune4-max', brand: 'Elegoo', model: 'Neptune 4 Max', bedX: 420, bedY: 420, bedZ: 480, speedFactor: 0.78, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },

  // Anycubic
  { id: 'anycubic-kobra-s1', brand: 'Anycubic', model: 'Kobra S1', bedX: 250, bedY: 250, bedZ: 250, speedFactor: 0.98, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'anycubic-kobra-3', brand: 'Anycubic', model: 'Kobra 3', bedX: 250, bedY: 250, bedZ: 260, speedFactor: 0.92, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'anycubic-kobra-3-max', brand: 'Anycubic', model: 'Kobra 3 Max', bedX: 420, bedY: 420, bedZ: 500, speedFactor: 0.85, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },

  // Qidi
  { id: 'qidi-plus4', brand: 'Qidi', model: 'Plus4', bedX: 305, bedY: 305, bedZ: 280, speedFactor: 1.0, slicer: 'OrcaSlicer', recommendedProfileId: 'abs-asa' },
  { id: 'qidi-q1-pro', brand: 'Qidi', model: 'Q1 Pro', bedX: 245, bedY: 245, bedZ: 240, speedFactor: 0.96, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },

  // Voron
  { id: 'voron-24-350', brand: 'Voron', model: '2.4 (350)', bedX: 350, bedY: 350, bedZ: 330, speedFactor: 1.1, slicer: 'OrcaSlicer', recommendedProfileId: 'abs-asa' },
  { id: 'voron-24-300', brand: 'Voron', model: '2.4 (300)', bedX: 300, bedY: 300, bedZ: 280, speedFactor: 1.1, slicer: 'OrcaSlicer', recommendedProfileId: 'abs-asa' },
  { id: 'voron-02', brand: 'Voron', model: '0.2', bedX: 120, bedY: 120, bedZ: 120, speedFactor: 1.05, slicer: 'OrcaSlicer', recommendedProfileId: 'abs-asa' },

  // Flashforge
  { id: 'flashforge-ad5m', brand: 'Flashforge', model: 'Adventurer 5M', bedX: 220, bedY: 220, bedZ: 220, speedFactor: 0.95, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },
  { id: 'flashforge-ad5m-pro', brand: 'Flashforge', model: 'Adventurer 5M Pro', bedX: 220, bedY: 220, bedZ: 220, speedFactor: 0.95, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },

  // Sovol
  { id: 'sovol-sv08', brand: 'Sovol', model: 'SV08', bedX: 350, bedY: 350, bedZ: 345, speedFactor: 1.0, slicer: 'OrcaSlicer', recommendedProfileId: 'default-100' },

  // Resin / SLA
  { id: 'elegoo-saturn4', brand: 'Resin (SLA)', model: 'Saturn 4 Ultra', bedX: 218, bedY: 122, bedZ: 220, speedFactor: 1.3, slicer: 'OrcaSlicer', recommendedProfileId: 'resin-sla' },
];

export function getPrinterPreset(id: string): PrinterPreset {
  return PRINTER_PRESETS.find((p) => p.id === id) ?? PRINTER_PRESETS[0];
}

export function getPrintersByBrand(): Array<{ brand: string; printers: PrinterPreset[] }> {
  const map = new Map<string, PrinterPreset[]>();
  for (const p of PRINTER_PRESETS) {
    const arr = map.get(p.brand) ?? [];
    arr.push(p);
    map.set(p.brand, arr);
  }
  return Array.from(map.entries()).map(([brand, printers]) => ({ brand, printers }));
}
