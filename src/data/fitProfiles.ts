import type { FitSettings } from '../types/brick';

export interface FitProfile {
  id: string;
  name: string;
  description: string;
  settings: FitSettings;
}

export const DEFAULT_FIT_SETTINGS: FitSettings = {
  studs: 0.085,
  tubes: 0.1,
  innerWalls: 0.015,
  axles: 0.04,
  axleHoles: -0.22,
  pins: -0.07,
  pinHoles: -0.1,
  outerWalls: -0.05,
  tubeInner: -0.04,
  bars: 0.02,
  clips: -0.03,
  chamfer: 0.2,
  segments: 24,
};

export const FIT_PROFILES: FitProfile[] = [
  {
    id: 'default-100',
    name: 'Default 100% (PLA)',
    description: 'Balanced FDM PLA clutch tuned for 0.4 mm nozzle, 0.20 mm layers (Bambu P1S / OrcaSlicer baseline).',
    settings: { ...DEFAULT_FIT_SETTINGS },
  },
  {
    id: 'bambu-tight',
    name: 'Bambu Lab PLA (Firm Clutch)',
    description: 'Slightly firmer grip for glossy/silk PLA and matte filaments that print slightly undersized.',
    settings: {
      ...DEFAULT_FIT_SETTINGS,
      studs: 0.105,
      tubes: 0.115,
      innerWalls: 0.025,
      outerWalls: -0.06,
    },
  },
  {
    id: 'prusa-mk4s',
    name: 'Prusa MK4S / CORE One PLA',
    description: 'Tuned for Prusa Input Shaper perimeter extrusion width (0.45 mm).',
    settings: {
      ...DEFAULT_FIT_SETTINGS,
      studs: 0.065,
      tubes: 0.08,
      innerWalls: 0.01,
      outerWalls: -0.055,
      pinHoles: -0.085,
      axleHoles: -0.19,
    },
  },
  {
    id: 'petg-loose',
    name: 'PETG (Anti-Bind)',
    description: 'Extra clearance for PETG die-swell and higher surface friction so bricks separate smoothly.',
    settings: {
      ...DEFAULT_FIT_SETTINGS,
      studs: 0.035,
      tubes: 0.05,
      innerWalls: -0.015,
      outerWalls: -0.08,
      pins: -0.1,
      pinHoles: -0.13,
      axleHoles: -0.25,
    },
  },
  {
    id: 'abs-asa',
    name: 'ABS / ASA (Shrinkage Comp)',
    description: 'Compensates ~0.6% thermal shrinkage in enclosed ABS/ASA prints for authentic LEGO plastic feel.',
    settings: {
      ...DEFAULT_FIT_SETTINGS,
      studs: 0.12,
      tubes: 0.13,
      innerWalls: 0.03,
      outerWalls: -0.02,
      axles: 0.06,
      axleHoles: -0.26,
      pinHoles: -0.13,
    },
  },
  {
    id: 'resin-sla',
    name: 'Resin SLA (Zero Comp)',
    description: 'Near-nominal CAD tolerances for high-precision MSLA / DLP resin printers.',
    settings: {
      studs: 0.0,
      tubes: 0.0,
      innerWalls: 0.0,
      axles: 0.0,
      axleHoles: -0.04,
      pins: -0.02,
      pinHoles: -0.03,
      outerWalls: 0.0,
      tubeInner: 0.0,
      bars: 0.0,
      clips: 0.0,
      chamfer: 0.15,
      segments: 36,
    },
  },
];

export function encodeFitCode(s: FitSettings): string {
  const f = (v: number) => {
    const mil = Math.round(v * 1000);
    const sign = mil < 0 ? 'n' : 'p';
    return sign + Math.abs(mil).toString().padStart(3, '0');
  };
  return [
    'BF1',
    `S${f(s.studs)}`,
    `T${f(s.tubes)}`,
    `I${f(s.innerWalls)}`,
    `O${f(s.outerWalls)}`,
    `A${f(s.axles)}`,
    `H${f(s.axleHoles)}`,
    `P${f(s.pins)}`,
    `N${f(s.pinHoles)}`,
    `C${Math.round(s.chamfer * 100)}`,
    `Q${s.segments}`,
  ].join('-');
}

export function decodeFitCode(code: string): Partial<FitSettings> | null {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed.startsWith('BF1-')) return null;
  const parts = trimmed.split('-').slice(1);
  const out: Partial<FitSettings> = {};
  const parseSigned = (token: string): number | null => {
    const m = /^([PN])(\d{3,4})$/.exec(token);
    if (!m) return null;
    const val = parseInt(m[2], 10) / 1000;
    return m[1] === 'N' ? -val : val;
  };
  for (const tok of parts) {
    const key = tok[0];
    const rest = tok.slice(1);
    if (key === 'S') { const v = parseSigned(rest); if (v !== null) out.studs = v; }
    else if (key === 'T') { const v = parseSigned(rest); if (v !== null) out.tubes = v; }
    else if (key === 'I') { const v = parseSigned(rest); if (v !== null) out.innerWalls = v; }
    else if (key === 'O') { const v = parseSigned(rest); if (v !== null) out.outerWalls = v; }
    else if (key === 'A') { const v = parseSigned(rest); if (v !== null) out.axles = v; }
    else if (key === 'H') { const v = parseSigned(rest); if (v !== null) out.axleHoles = v; }
    else if (key === 'P') { const v = parseSigned(rest); if (v !== null) out.pins = v; }
    else if (key === 'N') { const v = parseSigned(rest); if (v !== null) out.pinHoles = v; }
    else if (key === 'C') { const n = parseInt(rest, 10); if (!Number.isNaN(n)) out.chamfer = Math.min(0.45, Math.max(0, n / 100)); }
    else if (key === 'Q') { const n = parseInt(rest, 10); if ([16, 24, 36, 48].includes(n)) out.segments = n; }
  }
  return Object.keys(out).length > 0 ? out : null;
}

export interface ClutchAssessment {
  status: 'rattles' | 'loose' | 'snug' | 'optimal' | 'tight' | 'jammed';
  headline: string;
  detail: string;
  color: string;
  // Effective interference score (0.085 is sweet spot for FDM PLA)
  score: number;
}

export function assessStudClutch(studsDeltaMm: number): ClutchAssessment {
  if (studsDeltaMm <= 0.01) {
    return {
      status: 'rattles',
      headline: 'Rattles: bricks fall apart',
      detail: 'FDM shrinkage leaves a ~0.08 mm air gap around studs; models cannot hold weight.',
      color: '#C91A09',
      score: studsDeltaMm,
    };
  }
  if (studsDeltaMm < 0.05) {
    return {
      status: 'loose',
      headline: 'Loose: slides off too easily',
      detail: 'Light friction only — fine for easy removal on kids builds, too weak for structural walls.',
      color: '#D97706',
      score: studsDeltaMm,
    };
  }
  if (studsDeltaMm < 0.07) {
    return {
      status: 'snug',
      headline: 'Snug: light clutch',
      detail: 'Holds plates together gently; try +0.085 mm for full factory-like snap.',
      color: '#0055BF',
      score: studsDeltaMm,
    };
  }
  if (studsDeltaMm <= 0.115) {
    return {
      status: 'optimal',
      headline: 'Clutches like the real thing',
      detail: 'Sweet-spot interference (~2–4 N per stud) — crisp snap onto genuine bricks and separates cleanly.',
      color: '#1D9A55',
      score: studsDeltaMm,
    };
  }
  if (studsDeltaMm <= 0.155) {
    return {
      status: 'tight',
      headline: 'Firm: hard to pull apart',
      detail: 'High grip — great for permanent displays or undersized filaments; may need a brick separator.',
      color: '#D97706',
      score: studsDeltaMm,
    };
  }
  return {
    status: 'jammed',
    headline: 'Too tight: risks stress cracks',
    detail: 'Excess interference may require pliers or split outer walls on small 1×N bricks.',
    color: '#C91A09',
    score: studsDeltaMm,
  };
}
