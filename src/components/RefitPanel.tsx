import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Sparkles, Upload, Wrench } from 'lucide-react';
import type { FitSettings } from '../types/brick';
import {
  DEFAULT_REFIT_SETTINGS,
  applyStlRefit,
  parseStlForRefit,
  type ParsedStlMesh,
  type RefitSettings,
} from '../engine/stlRefit';
import {
  exportBinarySTL,
  exportSinglePart3MF,
  triggerBrowserDownload,
} from '../engine/exporters';
import { generateBrickMesh } from '../engine/brickGenerator';
import { PART_BY_ID } from '../data/catalog';
import { Viewport3D, type ColorViewMode } from './Viewport3D';

interface RefitPanelProps {
  fit: FitSettings;
  onNotify: (msg: string) => void;
}

export const RefitPanel: React.FC<RefitPanelProps> = ({ fit, onNotify }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [parsed, setParsed] = useState<ParsedStlMesh | null>(null);
  const [settings, setSettings] = useState<RefitSettings>({ ...DEFAULT_REFIT_SETTINGS });
  const [colorMode, setColorMode] = useState<ColorViewMode>('fitZones');

  const refittedMesh = useMemo(() => {
    if (!parsed) return null;
    return applyStlRefit(parsed, settings);
  }, [parsed, settings]);

  const handleFile = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        const result = parseStlForRefit(reader.result, file.name);
        setParsed(result);
        onNotify(`Loaded ${file.name} (${(result.indices.length / 3).toLocaleString()} triangles)`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const loadSampleStl = () => {
    const brick = PART_BY_ID['3001'];
    const rawMesh = generateBrickMesh(
      brick,
      { ...fit, studs: 0, tubes: 0, innerWalls: 0, outerWalls: 0 },
      100
    );
    const stlBytes = exportBinarySTL(rawMesh, 'Uncompensated 3001 Brick 2x4');
    const result = parseStlForRefit(stlBytes.buffer as ArrayBuffer, 'uncompensated_3001.stl');
    setParsed(result);
    onNotify('Loaded sample uncompensated 3001.stl — adjust sliders to refit clutch zones!');
  };

  const handleDownloadSTL = () => {
    if (!refittedMesh || !parsed) return;
    const base = parsed.filename.replace(/\.stl$/i, '');
    const bytes = exportBinarySTL(refittedMesh, `BrickForge Refit ${base}`);
    triggerBrowserDownload(bytes, `${base}_refit.stl`);
    onNotify(`Downloaded ${base}_refit.stl`);
  };

  const handleDownload3MF = () => {
    if (!refittedMesh || !parsed) return;
    const base = parsed.filename.replace(/\.stl$/i, '');
    const bytes = exportSinglePart3MF(
      refittedMesh,
      {
        id: base,
        name: `${base} (Refitted)`,
        category: 'Bricks',
        family: 'brick',
        width: 2,
        length: 4,
        heightPlates: 3,
      },
      '#C91A09',
      'Refit Part',
      fit
    );
    triggerBrowserDownload(bytes, `${base}_refit.3mf`);
    onNotify(`Downloaded ${base}_refit.3mf`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wrench size={17} color="var(--blue)" />
            <div>
              <h2 style={{ fontSize: '1.02rem' }}>STL Refit — Fix Loose or Tight Custom Brick STLs</h2>
              <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                Upload any binary or ASCII brick <span className="mono">.stl</span>. BrickForge detects studs, outer walls, inner walls, and underside tubes automatically and shifts surfaces along their normals.
              </div>
            </div>
          </div>
          <button className="brick-btn sm" onClick={loadSampleStl}>
            <Sparkles size={13} color="var(--blue)" /> Try Sample Uncompensated STL
          </button>
        </div>

        <div className="card-body">
          <input
            ref={fileRef}
            type="file"
            accept=".stl"
            style={{ display: 'none' }}
            onChange={(e) => {
              handleFile(e.target.files);
              e.target.value = '';
            }}
          />
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            style={{ padding: parsed ? '14px 16px' : '26px 20px' }}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files);
            }}
          >
            <Upload size={22} color="var(--blue)" style={{ marginBottom: 4 }} />
            <div style={{ fontSize: '0.92rem', fontWeight: 800 }}>
              {parsed ? `Loaded: ${parsed.filename} — Drop another .stl to replace` : 'Drop a brick .STL file here or click to browse'}
            </div>
          </div>
        </div>
      </div>

      {refittedMesh && parsed && (
        <div className="card">
          <Viewport3D
            mode="part"
            mesh={refittedMesh}
            partTitle={`Refit: ${parsed.filename}`}
            partColorHex="#C91A09"
            colorMode={colorMode}
            onColorModeChange={setColorMode}
            fit={fit}
          />
          <div className="card-body">
            <div className="form-grid-2" style={{ marginBottom: 14 }}>
              <div>
                <div className="slider-row-head">
                  <span>Detected Studs Offset</span>
                  <span className="slider-val">
                    {settings.studOffsetMm >= 0 ? '+' : ''}
                    {settings.studOffsetMm.toFixed(3)} mm
                  </span>
                </div>
                <input
                  type="range"
                  className="brick-range"
                  min={-0.15}
                  max={0.22}
                  step={0.005}
                  value={settings.studOffsetMm}
                  onChange={(e) => setSettings({ ...settings, studOffsetMm: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <div className="slider-row-head">
                  <span>Detected Outer Walls Offset</span>
                  <span className="slider-val">
                    {settings.outerWallOffsetMm >= 0 ? '+' : ''}
                    {settings.outerWallOffsetMm.toFixed(3)} mm
                  </span>
                </div>
                <input
                  type="range"
                  className="brick-range"
                  min={-0.2}
                  max={0.1}
                  step={0.005}
                  value={settings.outerWallOffsetMm}
                  onChange={(e) => setSettings({ ...settings, outerWallOffsetMm: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <div className="slider-row-head">
                  <span>Detected Inner Walls Offset</span>
                  <span className="slider-val">
                    {settings.innerWallOffsetMm >= 0 ? '+' : ''}
                    {settings.innerWallOffsetMm.toFixed(3)} mm
                  </span>
                </div>
                <input
                  type="range"
                  className="brick-range"
                  min={-0.15}
                  max={0.18}
                  step={0.005}
                  value={settings.innerWallOffsetMm}
                  onChange={(e) => setSettings({ ...settings, innerWallOffsetMm: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <div className="slider-row-head">
                  <span>Detected Underside Tubes Offset</span>
                  <span className="slider-val">
                    {settings.tubeOffsetMm >= 0 ? '+' : ''}
                    {settings.tubeOffsetMm.toFixed(3)} mm
                  </span>
                </div>
                <input
                  type="range"
                  className="brick-range"
                  min={-0.15}
                  max={0.22}
                  step={0.005}
                  value={settings.tubeOffsetMm}
                  onChange={(e) => setSettings({ ...settings, tubeOffsetMm: parseFloat(e.target.value) })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <button
                className="brick-btn sm"
                onClick={() => setSettings({ ...DEFAULT_REFIT_SETTINGS })}
              >
                <RotateCcw size={13} /> Reset Refit Defaults
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="brick-btn primary" onClick={handleDownloadSTL}>
                  <Download size={14} /> Download Refitted .STL
                </button>
                <button className="brick-btn dark" onClick={handleDownload3MF}>
                  <Download size={14} /> Download Refitted .3MF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
