import React, { useState } from 'react';
import {
  Download,
  Layers,
  Palette,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import type {
  BuildQueueItem,
  FilamentSpool,
  FitSettings,
  PackedPlate,
  PrinterPreset,
} from '../types/brick';
import type { PackingOptions } from '../engine/platePacker';
import { formatPrintDuration } from '../engine/platePacker';
import { getLegoColor } from '../data/colors';
import { Viewport3D } from './Viewport3D';

interface BuildPlatesPanelProps {
  plates: PackedPlate[];
  queue: BuildQueueItem[];
  printer: PrinterPreset;
  fit: FitSettings;
  scalePercent: number;
  packingOptions: PackingOptions;
  spools: FilamentSpool[];
  onPackingOptionsChange: (next: PackingOptions) => void;
  onUpdateQueueItem: (uid: string, patch: Partial<BuildQueueItem>) => void;
  onRemoveQueueItem: (uid: string) => void;
  onClearQueue: () => void;
  onAddSpool: (spool: FilamentSpool) => void;
  onRemoveSpool: (spoolId: string) => void;
  onDownloadPlate3MF: (plateIndex: number) => void;
  onInspectPart: (item: BuildQueueItem) => void;
}

export const BuildPlatesPanel: React.FC<BuildPlatesPanelProps> = ({
  plates,
  queue,
  printer,
  fit,
  scalePercent,
  packingOptions,
  spools,
  onPackingOptionsChange,
  onUpdateQueueItem,
  onRemoveQueueItem,
  onClearQueue,
  onAddSpool,
  onRemoveSpool,
  onDownloadPlate3MF,
  onInspectPart,
}) => {
  const [selectedPlateIdx, setSelectedPlateIdx] = useState(1);
  const [showShelf, setShowShelf] = useState(false);
  const [newSpoolBrand, setNewSpoolBrand] = useState('Bambu Lab');
  const [newSpoolName, setNewSpoolName] = useState('PLA Basic Green');
  const [newSpoolHex, setNewSpoolHex] = useState('#237841');

  const activePlate =
    plates.find((p) => p.plateIndex === selectedPlateIdx) ?? plates[0] ?? null;

  const handleAddSpool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpoolName.trim()) return;
    onAddSpool({
      id: `spool_${Date.now()}`,
      brand: newSpoolBrand.trim() || 'Custom',
      material: 'PLA',
      name: newSpoolName.trim(),
      hex: newSpoolHex,
      mappedColorIds: [],
    });
    setNewSpoolName('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Interactive 3D Build Plate Card */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={17} color="var(--blue)" />
            <div>
              <h2 style={{ fontSize: '1.0rem' }}>
                3D Build Plates ({plates.length} {plates.length === 1 ? 'plate' : 'plates'})
              </h2>
              <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                Auto-packed for {printer.brand} {printer.model} ({printer.bedX}×{printer.bedY} mm) — studs-up, zero supports
              </div>
            </div>
          </div>

          {activePlate && (
            <button
              className="brick-btn sm primary"
              onClick={() => onDownloadPlate3MF(activePlate.plateIndex)}
            >
              <Download size={13} /> Plate {activePlate.plateIndex} (.3mf)
            </button>
          )}
        </div>

        <Viewport3D
          mode="plate"
          plate={activePlate}
          printer={printer}
          fit={fit}
          scalePercent={scalePercent}
        />

        {/* Wrapping Plate Selector Grid (no awkward horizontal scrollbar!) */}
        <div className="card-body">
          {plates.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '14px 8px', color: 'var(--muted)', fontSize: '0.85rem' }}>
              No parts in the build queue yet. Import a Rebrickable CSV or add bricks from Part Studio.
            </div>
          ) : (
            <div className="plate-grid-tabs">
              {plates.map((plate) => {
                const isActive = activePlate?.plateIndex === plate.plateIndex;
                return (
                  <button
                    key={plate.plateIndex}
                    type="button"
                    className={`plate-card-tab ${isActive ? 'active' : ''}`}
                    onClick={() => setSelectedPlateIdx(plate.plateIndex)}
                  >
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 5,
                        background: plate.colorHex,
                        border: '1.5px solid rgba(5,19,29,0.28)',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        Plate {plate.plateIndex} · {plate.label}
                      </div>
                      <div style={{ fontSize: '0.69rem', color: 'var(--muted)', fontWeight: 650 }}>
                        {plate.parts.length} pcs · {plate.filamentGrams.toFixed(1)} g · ~
                        {formatPrintDuration(plate.printMinutes)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Packing Options Toolbar */}
          <div
            style={{
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1.5px solid var(--soft)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.79rem', fontWeight: 750, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={packingOptions.onePlatePerColor}
                  onChange={(e) =>
                    onPackingOptionsChange({
                      ...packingOptions,
                      onePlatePerColor: e.target.checked,
                    })
                  }
                />
                One plate per color
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.79rem', fontWeight: 750, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={packingOptions.useFilamentShelf}
                  onChange={(e) =>
                    onPackingOptionsChange({
                      ...packingOptions,
                      useFilamentShelf: e.target.checked,
                    })
                  }
                />
                Map to Filament Shelf ({spools.length})
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.79rem', fontWeight: 750, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={packingOptions.onlyMissingPieces}
                  onChange={(e) =>
                    onPackingOptionsChange({
                      ...packingOptions,
                      onlyMissingPieces: e.target.checked,
                    })
                  }
                />
                Only missing pieces
              </label>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', fontWeight: 750 }}>
                <Settings2 size={13} /> Gap:
                <input
                  type="number"
                  min={2}
                  max={20}
                  className="input-field mono"
                  style={{ width: 52, padding: '3px 6px', fontSize: '0.76rem' }}
                  value={packingOptions.partSpacingMm}
                  onChange={(e) =>
                    onPackingOptionsChange({
                      ...packingOptions,
                      partSpacingMm: Math.max(2, parseInt(e.target.value, 10) || 4),
                    })
                  }
                />
                mm
              </label>
              <button className="brick-btn sm" onClick={() => setShowShelf((v) => !v)}>
                <Palette size={13} /> {showShelf ? 'Hide Shelf' : 'Filament Shelf'}
              </button>
            </div>
          </div>

          {showShelf && (
            <div
              style={{
                marginTop: 12,
                background: 'var(--soft)',
                border: '1.5px solid var(--line)',
                borderRadius: 10,
                padding: 12,
              }}
            >
              <div style={{ fontSize: '0.77rem', fontWeight: 800, marginBottom: 8 }}>
                Your Filament Shelf (maps Rebrickable colors to the closest physical spool)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {spools.map((sp) => (
                  <span
                    key={sp.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'var(--paper)',
                      border: '1.5px solid var(--line)',
                      borderRadius: 7,
                      padding: '4px 8px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                    }}
                  >
                    <span
                      style={{
                        width: 13,
                        height: 13,
                        borderRadius: '50%',
                        background: sp.hex,
                        border: '1px solid rgba(0,0,0,0.28)',
                      }}
                    />
                    {sp.brand} {sp.name}
                    <button
                      type="button"
                      onClick={() => onRemoveSpool(sp.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', padding: 0, display: 'flex' }}
                      aria-label={`Remove ${sp.name}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddSpool} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="color"
                  value={newSpoolHex}
                  onChange={(e) => setNewSpoolHex(e.target.value)}
                  style={{ width: 34, height: 30, padding: 2, borderRadius: 6, border: '1.5px solid var(--line)', cursor: 'pointer' }}
                />
                <input
                  className="input-field"
                  style={{ width: 125 }}
                  placeholder="Brand"
                  value={newSpoolBrand}
                  onChange={(e) => setNewSpoolBrand(e.target.value)}
                />
                <input
                  className="input-field"
                  style={{ flex: 1, minWidth: 150 }}
                  placeholder="Spool name (e.g. PLA+ Pine Green)"
                  value={newSpoolName}
                  onChange={(e) => setNewSpoolName(e.target.value)}
                />
                <button type="submit" className="brick-btn sm dark">
                  <Plus size={13} /> Add Spool
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Build Queue Inventory */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 style={{ fontSize: '0.96rem' }}>Build Queue ({queue.length} line items)</h3>
            <div style={{ fontSize: '0.73rem', color: 'var(--muted)' }}>
              Adjust quantities or check off owned pieces
            </div>
          </div>
          {queue.length > 0 && (
            <button className="brick-btn sm" onClick={onClearQueue}>
              <Trash2 size={13} /> Clear
            </button>
          )}
        </div>
        <div className="card-body">
          {queue.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>Queue is empty.</div>
          ) : (
            <>
              <div className="data-table-wrap desktop-table-only">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Part</th>
                      <th>Color</th>
                      <th style={{ width: 84 }}>Needed</th>
                      {packingOptions.onlyMissingPieces && <th style={{ width: 84 }}>Owned</th>}
                      <th style={{ width: 76 }}>Print</th>
                      <th style={{ width: 108 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.map((item) => {
                      const color = getLegoColor(item.colorId);
                      const toPrint = packingOptions.onlyMissingPieces
                        ? Math.max(0, item.quantity - item.ownedQty)
                        : item.quantity;
                      return (
                        <tr key={item.uid}>
                          <td>
                            <span className="mono" style={{ fontWeight: 800, color: 'var(--red)', marginRight: 6 }}>
                              {item.spec.id}
                            </span>
                            <span style={{ fontWeight: 700 }}>{item.spec.name}</span>
                          </td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                              <span
                                style={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: 4,
                                  background: color.hex,
                                  border: '1.5px solid rgba(0,0,0,0.28)',
                                }}
                              />
                              {color.name}
                            </span>
                          </td>
                          <td>
                            <input
                              type="number"
                              min={1}
                              max={999}
                              className="input-field mono"
                              style={{ width: 62, padding: '3px 6px' }}
                              value={item.quantity}
                              onChange={(e) =>
                                onUpdateQueueItem(item.uid, {
                                  quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                                })
                              }
                            />
                          </td>
                          {packingOptions.onlyMissingPieces && (
                            <td>
                              <input
                                type="number"
                                min={0}
                                max={item.quantity}
                                className="input-field mono"
                                style={{ width: 62, padding: '3px 6px' }}
                                value={item.ownedQty}
                                onChange={(e) =>
                                  onUpdateQueueItem(item.uid, {
                                    ownedQty: Math.max(0, parseInt(e.target.value, 10) || 0),
                                  })
                                }
                              />
                            </td>
                          )}
                          <td className="mono" style={{ fontWeight: 800 }}>
                            ×{toPrint}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button className="brick-btn sm" onClick={() => onInspectPart(item)}>
                                3D
                              </button>
                              <button
                                className="brick-btn sm"
                                onClick={() => onRemoveQueueItem(item.uid)}
                                aria-label={`Remove ${item.spec.name}`}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Portrait Queue Cards */}
              <div className="mobile-row-list">
                {queue.map((item) => {
                  const color = getLegoColor(item.colorId);
                  const toPrint = packingOptions.onlyMissingPieces
                    ? Math.max(0, item.quantity - item.ownedQty)
                    : item.quantity;
                  return (
                    <div key={item.uid} className="mobile-row-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div>
                          <span className="mono" style={{ fontWeight: 800, color: 'var(--red)', marginRight: 6 }}>
                            {item.spec.id}
                          </span>
                          <span style={{ fontWeight: 750, fontSize: '0.82rem' }}>{item.spec.name}</span>
                        </div>
                        <span className="solid-tag mono">×{toPrint}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 700 }}>
                          <span
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 4,
                              background: color.hex,
                              border: '1.5px solid rgba(0,0,0,0.28)',
                            }}
                          />
                          {color.name}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input
                            type="number"
                            min={1}
                            max={999}
                            className="input-field mono"
                            style={{ width: 56, padding: '3px 6px' }}
                            value={item.quantity}
                            onChange={(e) =>
                              onUpdateQueueItem(item.uid, {
                                quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                              })
                            }
                          />
                          <button className="brick-btn sm" onClick={() => onInspectPart(item)}>
                            3D
                          </button>
                          <button
                            className="brick-btn sm"
                            onClick={() => onRemoveQueueItem(item.uid)}
                            aria-label={`Remove ${item.spec.name}`}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
