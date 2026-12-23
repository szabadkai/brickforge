import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileArchive,
  FileSpreadsheet,
  Layers,
  Sparkles,
  Upload,
  Wrench,
} from 'lucide-react';
import type { BrickSpec, PartFamily } from '../types/brick';
import type { RebrickableCsvImportResult, RebrickableCsvRow } from '../engine/rebrickableCsv';
import { SAMPLE_REBRICKABLE_CSVS } from '../engine/rebrickableCsv';
import { triggerBrowserDownload } from '../engine/exporters';

interface RebrickableCsvPanelProps {
  csvResult: RebrickableCsvImportResult | null;
  includeSpares: boolean;
  onToggleIncludeSpares: (next: boolean) => void;
  onImportText: (rawText: string, filename: string) => void;
  onUpdateRow: (rowKey: string, patch: Partial<RebrickableCsvRow>) => void;
  onPreviewRow: (row: RebrickableCsvRow) => void;
  selectedRowKey: string | null;
  onLoadIntoPlates: () => void;
  onDirectExport3MF: () => void;
  onDirectExportZip: () => void;
  isExporting: boolean;
  slicerName: string;
}

const MATCH_LABELS: Record<RebrickableCsvRow['matchKind'], string> = {
  exact: 'Exact match',
  alias: 'Mold alias',
  baseMold: 'Base mold',
  synthesized: 'Synthesized',
  manual: 'Substituted',
  unsupported: 'Unsupported',
};

const INITIAL_ROW_LIMIT = 20;

export const RebrickableCsvPanel: React.FC<RebrickableCsvPanelProps> = ({
  csvResult,
  includeSpares,
  onToggleIncludeSpares,
  onImportText,
  onUpdateRow,
  onPreviewRow,
  selectedRowKey,
  onLoadIntoPlates,
  onDirectExport3MF,
  onDirectExportZip,
  isExporting,
  slicerName,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'matched' | 'unsupported'>('all');
  const [showAllRows, setShowAllRows] = useState(false);
  const [mappingRowKey, setMappingRowKey] = useState<string | null>(null);
  const [subFamily, setSubFamily] = useState<PartFamily>('brick');
  const [subW, setSubW] = useState(1);
  const [subL, setSubL] = useState(2);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setShowAllRows(false);
      onImportText(content, file.name);
    };
    reader.readAsText(file);
  };

  const applySubstitution = (row: RebrickableCsvRow) => {
    const heightPlates =
      subFamily === 'plate' || subFamily === 'tile' || subFamily === 'roundPlate' || subFamily === 'jumper'
        ? 1
        : subFamily === 'technicBeam'
          ? 2
          : 3;
    const spec: BrickSpec = {
      id: row.rawPartNum,
      name: `${subFamily} ${subW} × ${subL} (sub for ${row.rawPartNum})`,
      category: 'Bricks',
      family: subFamily,
      width: subW,
      length: subL,
      heightPlates,
      slopeStudRow: subFamily === 'slope' ? (subL >= 2 ? 1 : 0) : undefined,
      beamThick: subFamily === 'technicBeam' ? true : undefined,
    };
    onUpdateRow(row.rowKey, {
      spec,
      matchKind: 'manual',
      matchNote: `Manual substitution → ${subFamily} ${subW}×${subL}`,
      included: true,
    });
    setMappingRowKey(null);
  };

  const allFilteredRows = csvResult
    ? csvResult.rows.filter((r) => {
        if (filterMode === 'matched') return r.spec !== null;
        if (filterMode === 'unsupported') return r.spec === null;
        return true;
      })
    : [];

  const visibleRows = showAllRows
    ? allFilteredRows
    : allFilteredRows.slice(0, INITIAL_ROW_LIMIT);

  const activeIncludedPieces = csvResult
    ? csvResult.rows.reduce((s, r) => s + (r.spec && r.included ? r.quantity : 0), 0)
    : 0;
  const activeColors = csvResult
    ? new Set(csvResult.rows.filter((r) => r.spec && r.included).map((r) => r.colorId)).size
    : 0;
  const totalCsvPieces = csvResult
    ? csvResult.matchedPieceCount + csvResult.unsupportedPieceCount
    : 0;
  const coveragePct =
    totalCsvPieces > 0 ? Math.round((csvResult!.matchedPieceCount / totalCsvPieces) * 100) : 0;

  const renderSubstitutionEditor = (row: RebrickableCsvRow) => (
    <div
      style={{
        background: 'var(--soft)',
        border: '1.5px solid var(--line)',
        borderRadius: 8,
        padding: 10,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap',
      }}
    >
      <span style={{ fontSize: '0.75rem', fontWeight: 800 }}>
        Map <span className="mono">{row.rawPartNum}</span>:
      </span>
      <select
        className="select-field"
        value={subFamily}
        onChange={(e) => setSubFamily(e.target.value as PartFamily)}
      >
        <option value="brick">Brick</option>
        <option value="plate">Plate</option>
        <option value="tile">Tile</option>
        <option value="slope">Slope 45°</option>
        <option value="roundBrick">Round Brick</option>
        <option value="roundPlate">Round Plate</option>
        <option value="technicBeam">Technic Beam</option>
      </select>
      <label style={{ fontSize: '0.75rem', fontWeight: 700 }}>
        W:
        <input
          type="number"
          min={1}
          max={16}
          className="input-field mono"
          style={{ width: 52, marginLeft: 4 }}
          value={subW}
          onChange={(e) => setSubW(Math.max(1, parseInt(e.target.value, 10) || 1))}
        />
      </label>
      <label style={{ fontSize: '0.75rem', fontWeight: 700 }}>
        L:
        <input
          type="number"
          min={1}
          max={16}
          className="input-field mono"
          style={{ width: 52, marginLeft: 4 }}
          value={subL}
          onChange={(e) => setSubL(Math.max(1, parseInt(e.target.value, 10) || 1))}
        />
      </label>
      <button className="brick-btn sm green" onClick={() => applySubstitution(row)}>
        Apply
      </button>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Rebrickable CSV Dropzone Card */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileSpreadsheet size={18} color="var(--red)" />
            <div>
              <h2 style={{ fontSize: '1.02rem' }}>Rebrickable CSV to Printable Files</h2>
              <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                Drop a Rebrickable Parts CSV, <span className="mono">inventory_parts.csv</span>, or BrickLink XML.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="brick-btn sm" onClick={() => setShowPasteBox((v) => !v)}>
              <ClipboardPaste size={13} /> {showPasteBox ? 'Hide Paste' : 'Paste CSV'}
            </button>
            <button
              className="brick-btn sm"
              onClick={() =>
                triggerBrowserDownload(
                  SAMPLE_REBRICKABLE_CSVS[0].csv,
                  SAMPLE_REBRICKABLE_CSVS[0].filename,
                  'text/csv'
                )
              }
            >
              <Download size={13} /> Sample .CSV
            </button>
          </div>
        </div>

        <div className="card-body">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,.xml,text/csv,application/xml"
            style={{ display: 'none' }}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
          >
            <Upload size={24} color="var(--red)" style={{ marginBottom: 6 }} />
            <div style={{ fontSize: '0.94rem', fontWeight: 850 }}>
              Select a Rebrickable CSV file, or drag &amp; drop here
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 4 }}>
              On <span className="mono">rebrickable.com</span> → Set/MOC → <strong>Export Parts</strong> → <strong>Rebrickable Parts CSV</strong>
            </div>
          </div>

          {showPasteBox && (
            <div style={{ marginTop: 12 }}>
              <textarea
                className="input-field mono"
                rows={5}
                style={{ width: '100%', fontSize: '0.78rem', resize: 'vertical' }}
                placeholder={`Part,Color,Quantity,Is Spare\n3001,4,6,False\n3020,14,4,False`}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
                <button
                  className="brick-btn sm primary"
                  disabled={!pasteText.trim()}
                  onClick={() => {
                    setShowAllRows(false);
                    onImportText(pasteText, 'pasted_rebrickable.csv');
                    setShowPasteBox(false);
                  }}
                >
                  Parse Pasted CSV
                </button>
              </div>
            </div>
          )}

          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 850, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Try sample CSVs:
            </span>
            {SAMPLE_REBRICKABLE_CSVS.map((sample) => (
              <button
                key={sample.id}
                className="brick-btn sm"
                onClick={() => {
                  setShowAllRows(false);
                  onImportText(sample.csv, sample.filename);
                }}
                title={sample.description}
              >
                <Sparkles size={12} color="var(--blue)" /> {sample.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Parsed CSV Resolution Report & Parts List */}
      {csvResult && (
        <div className="card">
          <div className="card-header">
            <div style={{ minWidth: 0 }}>
              <h3 style={{ fontSize: '0.96rem', wordBreak: 'break-word' }}>
                Imported: <span className="mono">{csvResult.sourceName}</span>
              </h3>
              <div style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 2 }}>
                Tap any matched part to inspect its 3D fit-compensated geometry above.
              </div>
            </div>

            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              <button
                className="brick-btn sm primary"
                disabled={activeIncludedPieces === 0 || isExporting}
                onClick={onDirectExport3MF}
              >
                <Download size={14} />
                {isExporting ? 'Generating...' : `${slicerName} .3MF`}
              </button>
              <button
                className="brick-btn sm dark"
                disabled={activeIncludedPieces === 0 || isExporting}
                onClick={onDirectExportZip}
              >
                <FileArchive size={14} /> Bundle (.zip)
              </button>
              <button
                className="brick-btn sm blue"
                disabled={activeIncludedPieces === 0}
                onClick={onLoadIntoPlates}
              >
                <Layers size={14} /> Plates
              </button>
            </div>
          </div>

          <div className="card-body">
            {csvResult.warnings.length > 0 && (
              <div
                style={{
                  background: '#fffbeb',
                  border: '1.5px solid #e59a08',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  marginBottom: 12,
                  color: '#854d0e',
                }}
              >
                {csvResult.warnings.join(' · ')}
              </div>
            )}

            <div className="csv-stats-grid">
              <div className="kpi-tile">
                <div className="kpi-tile-label">Printable Pieces</div>
                <div className="kpi-tile-val" style={{ color: 'var(--green)' }}>
                  {activeIncludedPieces}
                  <span style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 700, marginLeft: 5 }}>
                    ({coveragePct}%)
                  </span>
                </div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-tile-label">Molds Matched</div>
                <div className="kpi-tile-val">
                  {csvResult.matchedPartsCount}
                  <span style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 700, marginLeft: 4 }}>
                    / {csvResult.totalRows}
                  </span>
                </div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-tile-label">Color Plates</div>
                <div className="kpi-tile-val" style={{ color: 'var(--blue)' }}>
                  {activeColors}
                </div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-tile-label">Skipped</div>
                <div
                  className="kpi-tile-val"
                  style={{ color: csvResult.unsupportedPartsCount > 0 ? 'var(--red)' : 'var(--muted)' }}
                >
                  {csvResult.unsupportedPartsCount}
                  <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700, marginLeft: 4 }}>
                    ({csvResult.unsupportedPieceCount} pcs)
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                marginBottom: 10,
              }}
            >
              <div className="cat-pills">
                <button
                  className={`cat-pill ${filterMode === 'all' ? 'active' : ''}`}
                  onClick={() => setFilterMode('all')}
                >
                  All ({csvResult.rows.length})
                </button>
                <button
                  className={`cat-pill ${filterMode === 'matched' ? 'active' : ''}`}
                  onClick={() => setFilterMode('matched')}
                >
                  Ready ({csvResult.matchedPartsCount})
                </button>
                <button
                  className={`cat-pill ${filterMode === 'unsupported' ? 'active' : ''}`}
                  onClick={() => setFilterMode('unsupported')}
                >
                  Skipped ({csvResult.unsupportedPartsCount})
                </button>
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.78rem',
                  fontWeight: 750,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={includeSpares}
                  onChange={(e) => onToggleIncludeSpares(e.target.checked)}
                />
                Include spares ({csvResult.sparePieceCount})
              </label>
            </div>

            {/* Desktop & Landscape Table (zero vertical scroll trap!) */}
            <div className="data-table-wrap desktop-table-only">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 34 }}>Print</th>
                    <th>Part ID</th>
                    <th>Color</th>
                    <th style={{ width: 82 }}>Qty</th>
                    <th>Resolution</th>
                    <th style={{ width: 106 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row) => {
                    const isSelected = selectedRowKey === row.rowKey;
                    const isMapping = mappingRowKey === row.rowKey;
                    return (
                      <React.Fragment key={row.rowKey}>
                        <tr
                          className={isSelected ? 'row-selected' : ''}
                          style={{ cursor: row.spec ? 'pointer' : 'default' }}
                          onClick={() => {
                            if (row.spec) onPreviewRow(row);
                          }}
                        >
                          <td onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              disabled={!row.spec}
                              checked={row.included && !!row.spec}
                              onChange={(e) =>
                                onUpdateRow(row.rowKey, { included: e.target.checked })
                              }
                            />
                          </td>
                          <td>
                            <div className="mono" style={{ fontWeight: 750 }}>
                              {row.rawPartNum}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                              {row.spec ? row.spec.name : row.rawPartName || 'Unrecognized mold'}
                            </div>
                          </td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                              <span
                                style={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: 4,
                                  background: row.colorHex,
                                  border: '1.5px solid rgba(5,19,29,0.28)',
                                  flexShrink: 0,
                                }}
                              />
                              <span>{row.colorName}</span>
                              <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                                #{row.colorId}
                              </span>
                            </span>
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <input
                              type="number"
                              min={1}
                              max={999}
                              className="input-field mono"
                              style={{ width: 62, padding: '3px 6px', fontSize: '0.78rem' }}
                              value={row.quantity}
                              onChange={(e) =>
                                onUpdateRow(row.rowKey, {
                                  quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                                })
                              }
                            />
                          </td>
                          <td>
                            <span className={`badge ${row.matchKind}`}>
                              {row.spec ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                              {MATCH_LABELS[row.matchKind]}
                            </span>
                            <div style={{ fontSize: '0.69rem', color: 'var(--muted)', marginTop: 2 }}>
                              {row.matchNote}
                            </div>
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            {row.spec ? (
                              <button className="brick-btn sm" onClick={() => onPreviewRow(row)}>
                                Inspect 3D
                              </button>
                            ) : (
                              <button
                                className="brick-btn sm blue"
                                onClick={() => setMappingRowKey(isMapping ? null : row.rowKey)}
                              >
                                <Wrench size={12} /> {isMapping ? 'Cancel' : 'Substitute'}
                              </button>
                            )}
                          </td>
                        </tr>
                        {isMapping && (
                          <tr>
                            <td colSpan={6} style={{ padding: 10 }}>
                              {renderSubstitutionEditor(row)}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Portrait Stacked Cards (zero cramped horizontal table!) */}
            <div className="mobile-row-list">
              {visibleRows.map((row) => {
                const isSelected = selectedRowKey === row.rowKey;
                const isMapping = mappingRowKey === row.rowKey;
                return (
                  <div
                    key={row.rowKey}
                    className={`mobile-row-card ${isSelected ? 'selected' : ''}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
                        <input
                          type="checkbox"
                          style={{ marginTop: 3 }}
                          disabled={!row.spec}
                          checked={row.included && !!row.spec}
                          onChange={(e) =>
                            onUpdateRow(row.rowKey, { included: e.target.checked })
                          }
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="mono" style={{ fontWeight: 800, fontSize: '0.84rem' }}>
                            {row.rawPartNum}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', lineHeight: 1.3 }}>
                            {row.spec ? row.spec.name : row.rawPartName || 'Unrecognized mold'}
                          </div>
                        </div>
                      </label>
                      <span className={`badge ${row.matchKind}`}>
                        {row.spec ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                        {MATCH_LABELS[row.matchKind]}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 700 }}>
                        <span
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: 4,
                            background: row.colorHex,
                            border: '1.5px solid rgba(5,19,29,0.28)',
                          }}
                        />
                        {row.colorName}
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <label style={{ fontSize: '0.74rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          Qty
                          <input
                            type="number"
                            min={1}
                            max={999}
                            className="input-field mono"
                            style={{ width: 56, padding: '3px 6px', fontSize: '0.78rem' }}
                            value={row.quantity}
                            onChange={(e) =>
                              onUpdateRow(row.rowKey, {
                                quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                              })
                            }
                          />
                        </label>
                        {row.spec ? (
                          <button className="brick-btn sm" onClick={() => onPreviewRow(row)}>
                            3D
                          </button>
                        ) : (
                          <button
                            className="brick-btn sm blue"
                            onClick={() => setMappingRowKey(isMapping ? null : row.rowKey)}
                          >
                            <Wrench size={12} /> {isMapping ? 'Cancel' : 'Map'}
                          </button>
                        )}
                      </div>
                    </div>

                    {isMapping && renderSubstitutionEditor(row)}
                  </div>
                );
              })}
            </div>

            {allFilteredRows.length > INITIAL_ROW_LIMIT && (
              <div style={{ marginTop: 10, textAlign: 'center' }}>
                <button
                  className="brick-btn sm"
                  onClick={() => setShowAllRows((v) => !v)}
                >
                  {showAllRows
                    ? `Show first ${INITIAL_ROW_LIMIT} rows`
                    : `Show all ${allFilteredRows.length} rows (+${allFilteredRows.length - INITIAL_ROW_LIMIT} more)`}
                </button>
              </div>
            )}

            {csvResult.unsupportedPartsCount > 0 && (
              <div style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 10 }}>
                Skipped parts are automatically saved to{' '}
                <span className="mono">skipped_parts_rebrickable.csv</span> in your ZIP bundle.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
