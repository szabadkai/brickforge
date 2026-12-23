import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react';
import type { BrickSpec, PartCategory, PartFamily } from '../types/brick';
import { PART_CATALOG, PART_CATEGORIES } from '../data/catalog';
import { LEGO_COLORS, getLegoColor } from '../data/colors';
import { CURATED_SETS } from '../data/sets';

interface PartStudioPanelProps {
  activeSpec: BrickSpec;
  activeColorId: number;
  onSelectSpec: (spec: BrickSpec) => void;
  onSelectColor: (colorId: number) => void;
  onAddToQueue: (spec: BrickSpec, colorId: number, qty: number) => void;
  onDownloadPartSTL: () => void;
  onDownloadPart3MF: () => void;
  onLoadCuratedSet: (setNum: string) => void;
}

const FAMILY_OPTIONS: Array<{ value: PartFamily; label: string }> = [
  { value: 'brick', label: 'Standard Brick' },
  { value: 'plate', label: 'Plate (⅓ height)' },
  { value: 'tile', label: 'Smooth Tile' },
  { value: 'jumper', label: 'Jumper Plate' },
  { value: 'slope', label: 'Slope (Roof / Cheese)' },
  { value: 'invertedSlope', label: 'Inverted Slope' },
  { value: 'cornerBrick', label: 'Corner Brick 2×2' },
  { value: 'cornerPlate', label: 'Corner Plate 2×2' },
  { value: 'roundBrick', label: 'Round Brick' },
  { value: 'roundPlate', label: 'Round Plate' },
  { value: 'roundOpenPlate', label: 'Round Open Plate 4×4 (11833)' },
  { value: 'snotBrick', label: 'SNOT Side-Stud Brick' },
  { value: 'technicBrick', label: 'Technic Brick (Pin Holes)' },
  { value: 'technicBeam', label: 'Technic Liftarm Beam' },
  { value: 'technicAxle', label: 'Technic Cross Axle' },
  { value: 'technicPin', label: 'Technic Connector Pin' },
  { value: 'baseplate', label: 'Solid Baseplate' },
  { value: 'textTile', label: 'Custom Embossed Text Tile' },
];

const INITIAL_CATALOG_COUNT = 24;

export const PartStudioPanel: React.FC<PartStudioPanelProps> = ({
  activeSpec,
  activeColorId,
  onSelectSpec,
  onSelectColor,
  onAddToQueue,
  onDownloadPartSTL,
  onDownloadPart3MF,
  onLoadCuratedSet,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PartCategory | 'All'>('All');
  const [addQty, setAddQty] = useState(4);
  const [showAllParts, setShowAllParts] = useState(false);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PART_CATALOG.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.family.toLowerCase().includes(q)
      );
    });
  }, [search, selectedCategory]);

  const displayedCatalog =
    showAllParts || search.trim().length > 0 || selectedCategory !== 'All'
      ? filteredCatalog
      : filteredCatalog.slice(0, INITIAL_CATALOG_COUNT);

  const activeColor = getLegoColor(activeColorId);

  const updateParam = (patch: Partial<BrickSpec>) => {
    const next: BrickSpec = {
      ...activeSpec,
      ...patch,
      id: patch.id ?? (activeSpec.id.startsWith('CUSTOM-') ? activeSpec.id : `CUSTOM-${patch.family ?? activeSpec.family}`),
    };
    if (!patch.name) {
      const famLabel = FAMILY_OPTIONS.find((f) => f.value === next.family)?.label ?? next.family;
      next.name = `${famLabel} ${next.width} × ${next.length}`;
    }
    onSelectSpec(next);
  };

  const canResizeW = !['cornerBrick', 'cornerPlate', 'roundOpenPlate', 'technicBrick', 'technicBeam', 'technicAxle', 'technicPin', 'calibrationStrip'].includes(activeSpec.family);
  const canResizeL = !['cornerBrick', 'cornerPlate', 'roundOpenPlate', 'roundBrick', 'roundPlate', 'technicPin', 'calibrationStrip'].includes(activeSpec.family);
  const canResizeH = ['brick', 'plate', 'slope', 'invertedSlope', 'roundBrick', 'snotBrick'].includes(activeSpec.family);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Parametric Customizer + Color + Add to Queue Card */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <SlidersHorizontal size={16} />
            <h2 style={{ fontSize: '0.98rem' }}>Parametric Brick Builder</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', fontWeight: 800 }}>
              Qty
              <input
                type="number"
                min={1}
                max={200}
                className="input-field mono"
                style={{ width: 56, padding: '4px 6px' }}
                value={addQty}
                onChange={(e) => setAddQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
              />
            </label>
            <button
              className="brick-btn sm primary"
              onClick={() => onAddToQueue(activeSpec, activeColorId, addQty)}
            >
              <Plus size={14} /> Add ×{addQty} to Plates
            </button>
            <button className="brick-btn sm" onClick={onDownloadPartSTL}>
              <Download size={13} /> .STL
            </button>
            <button className="brick-btn sm dark" onClick={onDownloadPart3MF}>
              <Download size={13} /> .3MF
            </button>
          </div>
        </div>

        <div className="card-body">
          <div className="form-grid-3" style={{ marginBottom: 12 }}>
            <div className="field-group">
              <label htmlFor="param-family">Brick Type / Family</label>
              <select
                id="param-family"
                className="select-field"
                value={activeSpec.family}
                onChange={(e) => {
                  const fam = e.target.value as PartFamily;
                  const defaults: Partial<BrickSpec> = {
                    family: fam,
                    heightPlates:
                      fam === 'plate' || fam === 'tile' || fam === 'roundPlate' || fam === 'roundOpenPlate' || fam === 'cornerPlate' || fam === 'jumper' || fam === 'textTile'
                        ? 1
                        : fam === 'technicBeam'
                          ? 2
                          : 3,
                    width: fam === 'roundOpenPlate' ? 4 : fam === 'technicBrick' || fam === 'technicBeam' || fam === 'technicAxle' ? 1 : activeSpec.width,
                    length: fam === 'roundOpenPlate' ? 4 : fam === 'technicBeam' ? Math.max(3, activeSpec.length) : fam === 'invertedSlope' ? Math.max(2, activeSpec.length) : activeSpec.length,
                    customText: fam === 'textTile' ? activeSpec.customText || 'BRICKFORGE' : activeSpec.customText,
                  };
                  updateParam(defaults);
                }}
              >
                {FAMILY_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {canResizeW && (
              <div className="field-group">
                <label>Width (studs X): {activeSpec.width}</label>
                <input
                  type="range"
                  className="brick-range"
                  min={1}
                  max={activeSpec.family === 'roundBrick' || activeSpec.family === 'roundPlate' ? 4 : 16}
                  step={1}
                  value={activeSpec.width}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    const isRound = activeSpec.family === 'roundBrick' || activeSpec.family === 'roundPlate';
                    const rw = isRound ? (v >= 3 ? 4 : v >= 2 ? 2 : 1) : v;
                    updateParam({ width: rw, ...(isRound ? { length: rw } : {}) });
                  }}
                />
              </div>
            )}

            {canResizeL && (
              <div className="field-group">
                <label>Length (studs Y): {activeSpec.length}</label>
                <input
                  type="range"
                  className="brick-range"
                  min={activeSpec.family === 'invertedSlope' || activeSpec.family === 'technicBeam' || activeSpec.family === 'technicAxle' ? 2 : 1}
                  max={activeSpec.family === 'technicAxle' ? 12 : activeSpec.family === 'technicBeam' ? 15 : 16}
                  step={1}
                  value={activeSpec.length}
                  onChange={(e) => updateParam({ length: parseInt(e.target.value, 10) })}
                />
              </div>
            )}

            {canResizeH && (
              <div className="field-group">
                <label>Height ({activeSpec.heightPlates} plates = {(activeSpec.heightPlates * 3.2).toFixed(1)} mm)</label>
                <input
                  type="range"
                  className="brick-range"
                  min={1}
                  max={12}
                  step={1}
                  value={activeSpec.heightPlates}
                  onChange={(e) => updateParam({ heightPlates: parseInt(e.target.value, 10) })}
                />
              </div>
            )}

            {activeSpec.family === 'textTile' && (
              <div className="field-group">
                <label htmlFor="tile-text">Embossed Text (up to 14 chars)</label>
                <input
                  id="tile-text"
                  className="input-field mono"
                  maxLength={14}
                  value={activeSpec.customText ?? ''}
                  onChange={(e) => updateParam({ customText: e.target.value, name: `Text Tile "${e.target.value}"` })}
                />
              </div>
            )}

            {activeSpec.family === 'snotBrick' && (
              <div className="field-group">
                <label>Side Stud Faces</label>
                <select
                  className="select-field"
                  value={activeSpec.snotSides ?? 1}
                  onChange={(e) => updateParam({ snotSides: parseInt(e.target.value, 10) })}
                >
                  <option value={1}>1 side (Front)</option>
                  <option value={2}>2 sides (Opposite)</option>
                  <option value={4}>4 sides (All around)</option>
                </select>
              </div>
            )}

            {activeSpec.family === 'technicBeam' && (
              <div className="field-group" style={{ justifyContent: 'center' }}>
                <label>Beam Options</label>
                <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'none', color: 'var(--ink)' }}>
                    <input
                      type="checkbox"
                      checked={activeSpec.beamThick !== false}
                      onChange={(e) => updateParam({ beamThick: e.target.checked })}
                    />
                    Thick (7.8 mm)
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'none', color: 'var(--ink)' }}>
                    <input
                      type="checkbox"
                      checked={!!activeSpec.axleHolesEnds}
                      onChange={(e) => updateParam({ axleHolesEnds: e.target.checked })}
                    />
                    Axle ends
                  </label>
                </div>
              </div>
            )}

            {activeSpec.family === 'technicPin' && (
              <div className="field-group">
                <label>Pin Length</label>
                <select
                  className="select-field"
                  value={activeSpec.pinLength ?? 2}
                  onChange={(e) => updateParam({ pinLength: parseInt(e.target.value, 10) })}
                >
                  <option value={2}>2L Standard Pin</option>
                  <option value={3}>3L Long Pin</option>
                </select>
              </div>
            )}

            {!['tile', 'textTile', 'technicBeam', 'technicAxle', 'technicPin'].includes(activeSpec.family) && (
              <div className="field-group" style={{ justifyContent: 'center' }}>
                <label>Stud Style</label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 4, textTransform: 'none', color: 'var(--ink)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={!!activeSpec.hollowStuds}
                    onChange={(e) => updateParam({ hollowStuds: e.target.checked })}
                  />
                  Hollow open studs
                </label>
              </div>
            )}
          </div>

          <div>
            <div style={{ fontSize: '0.71rem', fontWeight: 850, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>
              Part Color: <span style={{ color: 'var(--ink)' }}>{activeColor.name}</span>{' '}
              <span className="mono">(#{activeColor.id})</span>
            </div>
            <div className="color-swatches">
              {LEGO_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`color-swatch ${activeColorId === c.id ? 'active' : ''}`}
                  style={{ background: c.hex }}
                  title={`${c.name} (#${c.id})`}
                  onClick={() => onSelectColor(c.id)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Searchable 134-Part Catalog (no nested scroll box!) */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 style={{ fontSize: '0.98rem' }}>Part Catalog ({PART_CATALOG.length} Mold IDs)</h2>
            <div style={{ fontSize: '0.73rem', color: 'var(--muted)' }}>
              Search by Rebrickable ID (<span className="mono">3001</span>, <span className="mono">11833</span>, <span className="mono">32524</span>) or filter by category
            </div>
          </div>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
            <input
              type="text"
              className="input-field"
              style={{ paddingLeft: 30, width: 210 }}
              placeholder="Find part (3001, slope...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="card-body">
          <div className="cat-pills" style={{ marginBottom: 12 }}>
            <button
              className={`cat-pill ${selectedCategory === 'All' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('All')}
            >
              All ({PART_CATALOG.length})
            </button>
            {PART_CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`cat-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="part-grid">
            {displayedCatalog.map((part) => (
              <button
                key={part.id}
                type="button"
                className={`part-tile ${activeSpec.id === part.id ? 'active' : ''}`}
                onClick={() => onSelectSpec(part)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                  <span className="mono" style={{ fontWeight: 800, fontSize: '0.78rem', color: 'var(--red)' }}>
                    {part.id}
                  </span>
                  <span style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--muted)' }}>
                    {part.category}
                  </span>
                </div>
                <div style={{ fontSize: '0.79rem', fontWeight: 750, lineHeight: 1.25 }}>
                  {part.name}
                </div>
              </button>
            ))}
          </div>

          {selectedCategory === 'All' && !search.trim() && filteredCatalog.length > INITIAL_CATALOG_COUNT && (
            <div style={{ marginTop: 12, textAlign: 'center' }}>
              <button
                className="brick-btn sm"
                onClick={() => setShowAllParts((v) => !v)}
              >
                {showAllParts
                  ? `Show fewer parts`
                  : `Show all ${filteredCatalog.length} catalog parts (+${filteredCatalog.length - INITIAL_CATALOG_COUNT} more)`}
              </button>
            </div>
          )}

          {/* Curated Printable Sets */}
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1.5px solid var(--soft)' }}>
            <div style={{ fontSize: '0.71rem', fontWeight: 850, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted)', marginBottom: 8 }}>
              Or Load a Sample Printable Set
            </div>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              {CURATED_SETS.map((set) => (
                <button
                  key={set.setNumber}
                  className="brick-btn sm"
                  onClick={() => onLoadCuratedSet(set.setNumber)}
                  title={set.description}
                >
                  <span className="mono" style={{ color: 'var(--blue)' }}>{set.setNumber}</span> {set.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
