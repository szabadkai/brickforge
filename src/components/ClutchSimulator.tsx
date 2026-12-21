import React from 'react';
import type { FitSettings } from '../types/brick';
import { assessStudClutch } from '../data/fitProfiles';

interface ClutchSimulatorProps {
  fit: FitSettings;
  onApplyOptimal: () => void;
}

/**
 * Interactive Bricklo-style live cross-section clutch physics visualizer.
 * Exaggerates the real micron interference between an upper brick's inner wall + underside tube
 * and a lower brick's compensated top studs!
 */
export const ClutchSimulator: React.FC<ClutchSimulatorProps> = ({ fit, onApplyOptimal }) => {
  const assessment = assessStudClutch(fit.studs);

  // Visually exaggerate stud expansion & gap (scale: 0.1 mm -> 4.5 px)
  const studExpandPx = Math.max(-5, Math.min(7, fit.studs * 42));
  const wallInPx = Math.max(-3, Math.min(4, fit.innerWalls * 36));
  const tubeExpandPx = Math.max(-3, Math.min(5, fit.tubes * 32));

  // Nominal coordinates in 260 x 118 SVG viewBox
  // Two lower studs centered at x=82 and x=178
  const studHalfW = 24 + studExpandPx * 0.45;
  // Upper brick inner cavity wall sits nominally 3.6px outside stud when uncompensated (representing FDM shrinkage)
  const gapShift = 3.6 - wallInPx * 0.4;
  const upperInnerLeft = 82 - 24 - gapShift;
  const upperInnerRight = 178 + 24 + gapShift;
  // Center underside tube between the two studs at x=130
  const tubeHalfW = 20.5 + tubeExpandPx * 0.35;

  return (
    <div
      style={{
        background: 'var(--softer)',
        border: '1.5px solid var(--line)',
        borderRadius: 10,
        padding: 10,
        marginTop: 12,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 6,
          gap: 6,
        }}
      >
        <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted)' }}>
          Clutch Cross-Section
        </span>
        {assessment.status !== 'optimal' && (
          <button
            className="brick-btn sm"
            style={{ fontSize: '0.68rem', padding: '2px 7px' }}
            onClick={onApplyOptimal}
          >
            Try +0.085 mm
          </button>
        )}
      </div>

      <svg viewBox="0 0 260 112" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, background: '#fff', border: '1px solid var(--line)' }}>
        {/* Upper brick body */}
        <path
          d={`M ${upperInnerLeft - 14} 10 H ${upperInnerRight + 14} V 72 H ${upperInnerRight} V 28 H ${upperInnerLeft} V 72 H ${upperInnerLeft - 14} Z`}
          fill="#E5EBF0"
          stroke="#05131D"
          strokeWidth="1.4"
        />
        {/* Upper brick inner wall highlight (Yellow) */}
        <line x1={upperInnerLeft} y1={28} x2={upperInnerLeft} y2={72} stroke="#E8A817" strokeWidth="3.5" />
        <line x1={upperInnerRight} y1={28} x2={upperInnerRight} y2={72} stroke="#E8A817" strokeWidth="3.5" />
        {/* Upper brick outer wall highlight (Blue) */}
        <line x1={upperInnerLeft - 14} y1={10} x2={upperInnerLeft - 14} y2={72} stroke="#1E6AD6" strokeWidth="3" />
        <line x1={upperInnerRight + 14} y1={10} x2={upperInnerRight + 14} y2={72} stroke="#1E6AD6" strokeWidth="3" />

        {/* Upper brick center underside tube (Green) */}
        <rect
          x={130 - tubeHalfW}
          y={28}
          width={tubeHalfW * 2}
          height={44}
          fill="#DDF3E6"
          stroke="#1D9A55"
          strokeWidth="2.5"
        />
        <rect
          x={130 - tubeHalfW + 6.5}
          y={28}
          width={Math.max(4, (tubeHalfW - 6.5) * 2)}
          height={44}
          fill="#ffffff"
          stroke="#16A085"
          strokeWidth="1.2"
        />

        {/* Lower brick deck */}
        <rect x={36} y={72} width={188} height={30} fill="#F4F6F8" stroke="#05131D" strokeWidth="1.4" />

        {/* Lower brick Left Stud (Red) */}
        <rect
          x={82 - studHalfW}
          y={44}
          width={studHalfW * 2}
          height={28}
          rx={2.5}
          fill="#FDE8E6"
          stroke="#D92B1C"
          strokeWidth="2.4"
        />
        {/* Lower brick Right Stud (Red) */}
        <rect
          x={178 - studHalfW}
          y={44}
          width={studHalfW * 2}
          height={28}
          rx={2.5}
          fill="#FDE8E6"
          stroke="#D92B1C"
          strokeWidth="2.4"
        />

        {/* Interference contact pips when clutching */}
        {assessment.status !== 'rattles' && (
          <>
            <circle cx={82 + studHalfW} cy={58} r={3} fill={assessment.color} />
            <circle cx={178 - studHalfW} cy={58} r={3} fill={assessment.color} />
            <circle cx={82 - studHalfW} cy={58} r={3} fill={assessment.color} />
            <circle cx={178 + studHalfW} cy={58} r={3} fill={assessment.color} />
          </>
        )}

        <text x="130" y="92" textAnchor="middle" fontSize="9" fontWeight="700" fill="#46535D">
          STUD {fit.studs >= 0 ? '+' : ''}{fit.studs.toFixed(3)} mm · TUBE {fit.tubes >= 0 ? '+' : ''}{fit.tubes.toFixed(3)} mm
        </text>
      </svg>

      <div style={{ marginTop: 7, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: assessment.color,
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: '0.76rem', fontWeight: 800, color: assessment.color }}>
          {assessment.headline}
        </span>
      </div>
      <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 2, lineHeight: 1.35 }}>
        {assessment.detail}
      </div>
    </div>
  );
};
