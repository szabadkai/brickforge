import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Minus,
  Plus,
  RotateCcw,
  Sliders,
  Target,
} from 'lucide-react';
import type { FitSettings, FitZone } from '../types/brick';
import { FIT_ZONE_META } from '../types/brick';
import {
  DEFAULT_FIT_SETTINGS,
  FIT_PROFILES,
  decodeFitCode,
  encodeFitCode,
} from '../data/fitProfiles';
import { ClutchSimulator } from './ClutchSimulator';

interface FitSidebarProps {
  fit: FitSettings;
  profileId: string;
  scalePercent: number;
  onFitChange: (next: FitSettings, customProfile?: boolean) => void;
  onProfileSelect: (profileId: string) => void;
  onScaleChange: (nextScale: number) => void;
  onOpenCalibrate: () => void;
}

interface SliderControlProps {
  label: string;
  zone?: FitZone;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  hint?: string;
  onChange: (v: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  zone,
  value,
  min,
  max,
  step,
  unit = 'mm',
  hint,
  onChange,
}) => {
  const formatted = `${value > 0 ? '+' : ''}${value.toFixed(3)} ${unit}`;
  return (
    <div className="slider-row" title={hint}>
      <div className="slider-row-head">
        <span style={{ display: 'inline-flex', alignItems: 'center' }}>
          {zone && <span className="zone-dot" style={{ background: FIT_ZONE_META[zone].color }} />}
          {label}
        </span>
        <span className="slider-val">{formatted}</span>
      </div>
      <input
        type="range"
        className="brick-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
};

export const FitSidebar: React.FC<FitSidebarProps> = ({
  fit,
  profileId,
  scalePercent,
  onFitChange,
  onProfileSelect,
  onScaleChange,
  onOpenCalibrate,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showCodes, setShowCodes] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [codeError, setCodeError] = useState('');

  const fitCode = encodeFitCode(fit);

  const patch = (partial: Partial<FitSettings>) => {
    onFitChange({ ...fit, ...partial }, true);
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(fitCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleApplyCode = () => {
    const decoded = decodeFitCode(codeInput);
    if (!decoded) {
      setCodeError('Invalid code (expected BF1-S...-T...)');
      return;
    }
    setCodeError('');
    onFitChange({ ...fit, ...decoded }, true);
    setCodeInput('');
  };

  return (
    <aside className="card fit-sidebar">
      <div className="card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Sliders size={16} />
          <h2 style={{ fontSize: '1.02rem' }}>Fit</h2>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="brick-btn sm"
            onClick={() => onProfileSelect('default-100')}
            title="Reset fit values to PLA default"
          >
            <RotateCcw size={12} />
          </button>
          <button
            className="brick-btn sm blue"
            onClick={onOpenCalibrate}
            title="Generate 5-step clutch calibration strip"
          >
            <Target size={13} /> Calibrate
          </button>
        </div>
      </div>

      <div className="card-body">
        {/* Profile dropdown */}
        <div className="field-group">
          <label htmlFor="fit-profile-select">Fit profile</label>
          <select
            id="fit-profile-select"
            className="select-field"
            style={{ width: '100%', fontWeight: 700 }}
            value={profileId}
            onChange={(e) => onProfileSelect(e.target.value)}
          >
            {FIT_PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            {profileId === 'custom' && <option value="custom">Custom tuned</option>}
          </select>
        </div>

        {/* Profiles & Fit Codes collapsible */}
        <div style={{ marginTop: 8 }}>
          <button
            type="button"
            onClick={() => setShowCodes((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              padding: '3px 0',
              fontSize: '0.77rem',
              fontWeight: 700,
              color: 'var(--blue)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {showCodes ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            Profiles and fit codes
          </button>
          {showCodes && (
            <div
              style={{
                background: 'var(--soft)',
                border: '1px solid var(--line)',
                borderRadius: 8,
                padding: 9,
                marginTop: 4,
              }}
            >
              <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--muted)', marginBottom: 4 }}>
                YOUR SHAREABLE FIT CODE
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <input
                  readOnly
                  className="input-field mono"
                  style={{ flex: 1, fontSize: '0.68rem', padding: '4px 6px' }}
                  value={fitCode}
                />
                <button className="brick-btn sm" onClick={handleCopyCode} title="Copy fit code">
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
              <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
                <input
                  className="input-field mono"
                  style={{ flex: 1, fontSize: '0.72rem', padding: '4px 6px' }}
                  placeholder="Paste BF1-... code"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                />
                <button className="brick-btn sm dark" onClick={handleApplyCode}>
                  Apply
                </button>
              </div>
              {codeError && (
                <div style={{ fontSize: '0.7rem', color: 'var(--red)', marginTop: 4, fontWeight: 700 }}>
                  {codeError}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Print scale stepper (50% - 1000%) */}
        <div className="fit-section-label" style={{ marginTop: 12 }}>
          <span>Print scale</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {[100, 200, 300].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onScaleChange(preset)}
                style={{
                  border: '1px solid var(--line)',
                  background: scalePercent === preset ? 'var(--ink)' : 'var(--paper)',
                  color: scalePercent === preset ? '#fff' : 'var(--muted)',
                  borderRadius: 4,
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  padding: '1px 5px',
                  cursor: 'pointer',
                }}
              >
                {preset}%
              </button>
            ))}
          </div>
        </div>
        <div className="scale-stepper">
          <button
            className="brick-btn sm"
            onClick={() => onScaleChange(Math.max(50, scalePercent - 10))}
            aria-label="Decrease scale"
          >
            <Minus size={13} />
          </button>
          <div className="scale-display">{scalePercent}%</div>
          <button
            className="brick-btn sm"
            onClick={() => onScaleChange(Math.min(1000, scalePercent + 10))}
            aria-label="Increase scale"
          >
            <Plus size={13} />
          </button>
        </div>

        {/* STUDS group */}
        <div className="fit-section-label">
          <span>Studs &amp; Clutch</span>
        </div>
        <SliderControl
          label="Studs"
          zone="studs"
          value={fit.studs}
          min={-0.15}
          max={0.22}
          step={0.005}
          hint="Fatter studs (+) increase snap grip onto bricks above."
          onChange={(v) => patch({ studs: v })}
        />
        <SliderControl
          label="Underside tubes"
          zone="tubes"
          value={fit.tubes}
          min={-0.15}
          max={0.22}
          step={0.005}
          hint="Fatter underside anti-stud tubes & 1×N pins grip studs below tighter."
          onChange={(v) => patch({ tubes: v })}
        />
        <SliderControl
          label="Inner walls"
          zone="innerWalls"
          value={fit.innerWalls}
          min={-0.15}
          max={0.18}
          step={0.005}
          hint="Moves inner cavity walls inward (+) to hug outer stud rows."
          onChange={(v) => patch({ innerWalls: v })}
        />

        {/* TECHNIC group */}
        <div className="fit-section-label">
          <span>Technic</span>
        </div>
        <SliderControl
          label="Axles"
          zone="axles"
          value={fit.axles}
          min={-0.18}
          max={0.18}
          step={0.005}
          onChange={(v) => patch({ axles: v })}
        />
        <SliderControl
          label="Axle holes"
          zone="axleHoles"
          value={fit.axleHoles}
          min={-0.35}
          max={0.1}
          step={0.005}
          onChange={(v) => patch({ axleHoles: v })}
        />
        <SliderControl
          label="Pins"
          zone="pins"
          value={fit.pins}
          min={-0.2}
          max={0.12}
          step={0.005}
          onChange={(v) => patch({ pins: v })}
        />
        <SliderControl
          label="Pin holes"
          zone="pinHoles"
          value={fit.pinHoles}
          min={-0.28}
          max={0.12}
          step={0.005}
          onChange={(v) => patch({ pinHoles: v })}
        />

        {/* Advanced (6 remaining settings = 13 total!) */}
        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            className="brick-btn sm"
            style={{ width: '100%', justifyContent: 'space-between' }}
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <span>Advanced (6 more settings)</span>
            {showAdvanced ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>

          {showAdvanced && (
            <div style={{ marginTop: 10, paddingTop: 6, borderTop: '1px solid var(--soft)' }}>
              <SliderControl
                label="Outer walls"
                zone="outerWalls"
                value={fit.outerWalls}
                min={-0.2}
                max={0.1}
                step={0.005}
                hint="Negative values trim outer perimeter so side-by-side bricks don't bind."
                onChange={(v) => patch({ outerWalls: v })}
              />
              <SliderControl
                label="Tube bores"
                zone="tubeInner"
                value={fit.tubeInner}
                min={-0.2}
                max={0.12}
                step={0.005}
                onChange={(v) => patch({ tubeInner: v })}
              />
              <SliderControl
                label="Bars"
                zone="bars"
                value={fit.bars}
                min={-0.12}
                max={0.12}
                step={0.005}
                onChange={(v) => patch({ bars: v })}
              />
              <SliderControl
                label="Clips"
                zone="clips"
                value={fit.clips}
                min={-0.15}
                max={0.12}
                step={0.005}
                onChange={(v) => patch({ clips: v })}
              />
              <SliderControl
                label="Stud chamfer"
                value={fit.chamfer}
                min={0.0}
                max={0.45}
                step={0.01}
                onChange={(v) => patch({ chamfer: v })}
              />
              <div className="field-group" style={{ marginTop: 6 }}>
                <label htmlFor="mesh-quality">Mesh cylinder smoothness</label>
                <select
                  id="mesh-quality"
                  className="select-field"
                  value={fit.segments}
                  onChange={(e) => patch({ segments: parseInt(e.target.value, 10) })}
                >
                  <option value={16}>Fast (16 segments)</option>
                  <option value={24}>Standard (24 segments · Recommended)</option>
                  <option value={36}>High (36 segments)</option>
                  <option value={48}>Ultra Smooth (48 segments)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Live Bricklo-style interactive cross-section clutch simulator */}
        <ClutchSimulator
          fit={fit}
          onApplyOptimal={() =>
            patch({
              studs: DEFAULT_FIT_SETTINGS.studs,
              tubes: DEFAULT_FIT_SETTINGS.tubes,
              innerWalls: DEFAULT_FIT_SETTINGS.innerWalls,
            })
          }
        />
      </div>
    </aside>
  );
};
