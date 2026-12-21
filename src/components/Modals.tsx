import React from 'react';
import { Check, Download, HelpCircle, Target, X } from 'lucide-react';
import type { FitSettings } from '../types/brick';
import { PART_BY_ID } from '../data/catalog';
import { generateBrickMesh } from '../engine/brickGenerator';
import { exportBinarySTL, exportSinglePart3MF, triggerBrowserDownload } from '../engine/exporters';

const CALIBRATION_ZONES = [
  { num: 1, studs: -0.02, tubes: 0.02, innerWalls: -0.01, label: 'Zone 1 (Loosest · -0.020 mm)' },
  { num: 2, studs: 0.03, tubes: 0.055, innerWalls: 0.0, label: 'Zone 2 (Light · +0.030 mm)' },
  { num: 3, studs: 0.085, tubes: 0.1, innerWalls: 0.015, label: 'Zone 3 (Standard PLA · +0.085 mm)' },
  { num: 4, studs: 0.125, tubes: 0.135, innerWalls: 0.03, label: 'Zone 4 (Firm · +0.125 mm)' },
  { num: 5, studs: 0.165, tubes: 0.165, innerWalls: 0.045, label: 'Zone 5 (Max Grip · +0.165 mm)' },
];

interface CalibrateModalProps {
  fit: FitSettings;
  onClose: () => void;
  onApplyZone: (patch: Partial<FitSettings>, label: string) => void;
  onInspectStripIn3D: () => void;
}

export const CalibrateModal: React.FC<CalibrateModalProps> = ({
  fit,
  onClose,
  onApplyZone,
  onInspectStripIn3D,
}) => {
  const calSpec = PART_BY_ID['cal-5'];

  const downloadCalStl = () => {
    const mesh = generateBrickMesh(calSpec, fit, 100);
    triggerBrowserDownload(exportBinarySTL(mesh, 'BrickForge CAL-5 Calibration Strip'), 'BrickForge_CAL5_Calibration.stl');
  };

  const downloadCal3mf = () => {
    const mesh = generateBrickMesh(calSpec, fit, 100);
    triggerBrowserDownload(
      exportSinglePart3MF(mesh, calSpec, '#F2CD37', 'Calibration Strip', fit),
      'BrickForge_CAL5_Calibration.3mf'
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="calibrate-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="card-header" style={{ background: 'var(--yellow)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Target size={18} />
            <h2 id="calibrate-modal-title" style={{ fontSize: '1.06rem' }}>1-Print Clutch Calibration</h2>
          </div>
          <button className="brick-btn sm" aria-label="Close calibration modal" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
        <div className="card-body">
          <p style={{ marginTop: 0, fontSize: '0.86rem', lineHeight: 1.5, color: 'var(--muted)' }}>
            Every printer + filament spool shrinks slightly differently. Print one <strong>12-minute (~5 g PLA)</strong> 5-zone test strip, snap a genuine 2×2 LEGO brick onto Zones 1–5 from left to right, and click the zone that feels best.
          </p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            <button className="brick-btn primary" onClick={downloadCal3mf}>
              <Download size={14} /> Download CAL-5 (.3mf)
            </button>
            <button className="brick-btn dark" onClick={downloadCalStl}>
              <Download size={14} /> Download CAL-5 (.stl)
            </button>
            <button
              className="brick-btn"
              onClick={() => {
                onInspectStripIn3D();
                onClose();
              }}
            >
              Preview Strip in 3D
            </button>
          </div>

          <div style={{ fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted)', marginBottom: 8 }}>
            Which zone snapped cleanly onto a real brick?
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {CALIBRATION_ZONES.map((z) => {
              const isCurrent = Math.abs(fit.studs - z.studs) < 0.008;
              return (
                <button
                  key={z.num}
                  type="button"
                  className={`brick-btn ${isCurrent ? 'green' : ''}`}
                  style={{ justifyContent: 'space-between', width: '100%', padding: '9px 12px' }}
                  onClick={() => {
                    onApplyZone(
                      { studs: z.studs, tubes: z.tubes, innerWalls: z.innerWalls },
                      z.label
                    );
                    onClose();
                  }}
                >
                  <span>{z.label}</span>
                  <span className="mono" style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {isCurrent && <Check size={14} />}
                    Tube +{z.tubes.toFixed(3)} · Wall {z.innerWalls >= 0 ? '+' : ''}{z.innerWalls.toFixed(3)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

interface HelpModalProps {
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div
      className="modal-box"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <HelpCircle size={18} color="var(--blue)" />
          <h2 id="help-modal-title" style={{ fontSize: '1.06rem' }}>How BrickForge Works</h2>
        </div>
        <button className="brick-btn sm" aria-label="Close help modal" onClick={onClose}>
          <X size={14} />
        </button>
      </div>
      <div className="card-body" style={{ fontSize: '0.86rem', lineHeight: 1.55 }}>
        <ol style={{ paddingLeft: 18, margin: '0 0 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <li>
            <strong>Point a Rebrickable CSV (or build custom parts):</strong> Export any Set or MOC from{' '}
            <span className="mono">rebrickable.com</span> → <em>Export Parts → Rebrickable Parts CSV</em>, and drop it into the <strong>Rebrickable CSV</strong> tab. Printed/patterned parts automatically map to their base mold, and named custom sizes are synthesized parametrically.
          </li>
          <li>
            <strong>Tune real clutch power (13 fit zones):</strong> Standard CAD bricks rattle or jam when 3D-printed due to extrusion die-swell and inner-hole shrinkage. BrickForge compensates studs, underside tubes, inner/outer walls, Technic pin holes, and cross axles independently — verified <strong>100% watertight manifold</strong>.
          </li>
          <li>
            <strong>Pick your printer &amp; export ready-to-slice files:</strong> BrickForge packs parts onto color-sorted build plates (one plate per color or mapped to your Filament Shelf) and exports:
            <ul style={{ marginTop: 4 }}>
              <li><span className="mono">.3mf</span> project ready for Bambu Studio, OrcaSlicer, or PrusaSlicer</li>
              <li><span className="mono">.zip</span> print bundle containing per-plate <span className="mono">.3mf</span> files, color-sorted <span className="mono">.stl</span> meshes, <span className="mono">BOM.csv</span>, and <span className="mono">skipped_parts_rebrickable.csv</span></li>
            </ul>
          </li>
        </ol>

        <div style={{ background: 'var(--soft)', border: '1.5px solid var(--line)', borderRadius: 10, padding: 12 }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>Recommended Slicer Settings (0.4 mm nozzle)</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
            Layer height: <strong>0.20 mm</strong> (0.16 mm for slopes/Technic) · Wall loops: <strong>3</strong> · Wall generator: <strong>Arachne</strong> · Elephant foot compensation: <strong>0.12 mm</strong> · Supports: <strong>OFF</strong> (all bricks oriented studs-up, Technic beams flat).
          </div>
        </div>
      </div>
    </div>
  </div>
);
