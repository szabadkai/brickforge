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

  const visibleRows = csvResult
    ? csvResult.rows.filter((r) => {
        if (filterMode === 'matched') return r.spec !== null;
        if (filterMode === 'unsupported') return r.spec === null;
        return true;
      })
    : [];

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Hero Rebrickable CSV Dropzone Card */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileSpreadsheet size={18} color="var(--red)" />
            <div>
              <h2 style={{ fontSize: '1.05rem' }}>Rebrickable CSV to Printable Files</h2>
              <div style={{ fontSize: '0.77rem', color: 'var(--muted)' }}>
                Drop any Rebrickable Parts CSV, <span className="mono">inventory_parts.csv</span>, or BrickLink XML — generates fit-compensated <span className="mono">.3mf</span> &amp; <span className="mono">.stl</span> plates automatically.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              className="brick-btn sm"
              onClick={() => setShowPasteBox((v) => !v)}
            >
              <ClipboardPaste size={13} /> {showPasteBox ? 'Hide Paste Box' : 'Paste CSV Text'}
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
              title="Download an example Rebrickable CSV file to your computer"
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
            <Upload size={28} color="var(--red)" style={{ marginBottom: 6 }} />
            <div style={{ fontSize: '0.98rem', fontWeight: 850 }}>
              Click to select a Rebrickable CSV file, or drag &amp; drop it here
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 4 }}>
              Supports <span className="mono">Part,Color,Quantity,Is Spare</span> ·{' '}
              <span className="mono">inventory_parts.csv</span> · custom named CSVs · BrickLink <span className="mono">.xml</span>
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--muted)', marginTop: 8 }}>
              <strong>Tip:</strong> On <span className="mono">rebrickable.com</span>, open any Set or MOC → click <strong>Export Parts</strong> → <strong>Rebrickable Parts CSV</strong> → drop here.
            </div>
          </div>

          {showPasteBox && (
            <div style={{ marginTop: 12 }}>
              <textarea
                className="input-field mono"
                rows={5}
                style={{ width: '100%', fontSize: '0.78rem', resize: 'vertical' }}
                placeholder={`Part,Color,Quantity,Is Spare\n3001,4,6,False\n3020,14,4,False\n3069b,15,4,False`}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
                <button
                  className="brick-btn sm primary"
                  disabled={!pasteText.trim()}
                  onClick={() => {
                    onImportText(pasteText, 'pasted_rebrickable.csv');
                    setShowPasteBox(false);
                  }}
                >
                  Parse Pasted CSV
                </button>
              </div>
            </div>
          )}

          {/* One-click Sample Rebrickable CSVs */}
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Try real Rebrickable CSVs:
            </span>
            {SAMPLE_REBRICKABLE_CSVS.map((sample) => (
              <button
                key={sample.id}
                className="brick-btn sm"
                onClick={() => onImportText(sample.csv, sample.filename)}
                title={sample.description}
              >
                <Sparkles size={12} color="var(--blue)" /> {sample.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Parsed CSV Resolution Report & Action Table */}
      {csvResult && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 style={{ fontSize: '0.98rem' }}>
                Imported: <span className="mono">{csvResult.sourceName}</span>
              </h3>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: 2 }}>
                Click any matched part row to inspect its 3D fit-compensated geometry above.
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                className="brick-btn primary"
                disabled={activeIncludedPieces === 0 || isExporting}
                onClick={onDirectExport3MF}
              >
                <Download size={15} />
                {isExporting ? 'Generating...' : `Generate ${slicerName} .3MF`}
              </button>
              <button
                className="brick-btn dark"
                disabled={activeIncludedPieces === 0 || isExporting}
                onClick={onDirectExportZip}
              >
                <FileArchive size={15} />
                Full Bundle (.zip)
              </button>
              <button
                className="brick-btn blue"
                disabled={activeIncludedPieces === 0}
                onClick={onLoadIntoPlates}
              >
                <Layers size={15} /> View Build Plates
              </button>
            </div>
          </div>

          <div className="card-body">
            {csvResult.warnings.length > 0 && (
              <div
                style={{
                  background: '#fffbeb',
                  border: '1.5px solid #f59e0b',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  marginBottom: 12,
                  color: '#92400e',
                }}
              >
                {csvResult.warnings.join(' · ')}
              </div>
            )}

            {/* KPI Summary Cards */}
            <div className="csv-stats-grid" style={{ marginTop: 0, marginBottom: 14 }}>
              <div className="kpi-tile">
                <div className="kpi-tile-label">Printable Pieces</div>
                <div className="kpi-tile-val" style={{ color: 'var(--green)' }}>
                  {activeIncludedPieces}
                  <span style={{ fontSize: '0.76rem', color: 'var(--muted)', fontWeight: 700, marginLeft: 6 }}>
                    ({coveragePct}%)
                  </span>
                </div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-tile-label">Unique Mold Types</div>
                <div className="kpi-tile-val">
                  {csvResult.matchedPartsCount}
                  <span style={{ fontSize: '0.76rem', color: 'var(--muted)', fontWeight: 700, marginLeft: 5 }}>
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
                <div className="kpi-tile-label">Skipped / Specialty</div>
                <div
                  className="kpi-tile-val"
                  style={{ color: csvResult.unsupportedPartsCount > 0 ? 'var(--red)' : 'var(--muted)' }}
                >
                  {csvResult.unsupportedPartsCount}
                  <span style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 700, marginLeft: 5 }}>
                    ({csvResult.unsupportedPieceCount} pcs)
                  </span>
                </div>
              </div>
            </div>

            {/* Filter & Spares Toolbar */}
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
                  Ready to print ({csvResult.matchedPartsCount})
                </button>
                <button
                  className={`cat-pill ${filterMode === 'unsupported' ? 'active' : ''}`}
                  onClick={() => setFilterMode('unsupported')}
                >
                  Needs mapping / Skipped ({csvResult.unsupportedPartsCount})
                </button>
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.79rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={includeSpares}
                  onChange={(e) => onToggleIncludeSpares(e.target.checked)}
                />
                Include spare parts ({csvResult.sparePieceCount} spares in CSV)
              </label>
            </div>

            {/* Parts Resolution Table */}
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 34 }}>Print</th>
                    <th>Part ID</th>
                    <th>Color</th>
                    <th style={{ width: 82 }}>Qty</th>
                    <th>Resolution</th>
                    <th>Action</th>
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
                            <div className="mono" style={{ fontWeight: 700 }}>
                              {row.rawPartNum}
                            </div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--muted)' }}>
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
                            <div style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: 2 }}>
                              {row.matchNote}
                            </div>
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            {row.spec ? (
                              <button
                                className="brick-btn sm"
                                onClick={() => onPreviewRow(row)}
                              >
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
                            <td colSpan={6} style={{ background: '#f8fafc', padding: 10 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: 800 }}>
                                  Substitute <span className="mono">{row.rawPartNum}</span> with:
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
                                <button
                                  className="brick-btn sm green"
                                  onClick={() => applySubstitution(row)}
                                >
                                  Apply Substitution
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {csvResult.unsupportedPartsCount > 0 && (
              <div style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 10 }}>
                <strong>Note:</strong> Any skipped specialty/minifig rows are automatically exported into{' '}
                <span className="mono">skipped_parts_rebrickable.csv</span> inside your Print Bundle ZIP so you can upload only the remaining pieces to BrickLink or Rebrickable.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
