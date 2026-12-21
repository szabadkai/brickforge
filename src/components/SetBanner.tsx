import React from 'react';
import {
  Clock,
  Download,
  FileArchive,
  FileSpreadsheet,
  Layers,
  Package,
  Palette,
  Scale,
} from 'lucide-react';
import type { PackedPlate, PrinterPreset } from '../types/brick';
import { getPrintersByBrand } from '../data/printers';
import { formatPrintDuration } from '../engine/platePacker';

interface SetBannerProps {
  projectName: string;
  projectSubtitle: string;
  plates: PackedPlate[];
  scalePercent: number;
  printer: PrinterPreset;
  onPrinterChange: (printerId: string) => void;
  onDownloadAll3MF: () => void;
  onDownloadBundleZip: () => void;
  onDownloadActivePartSTL: () => void;
  onOpenCsvTab: () => void;
  activePartId: string;
  isExporting: boolean;
}

export const SetBanner: React.FC<SetBannerProps> = ({
  projectName,
  projectSubtitle,
  plates,
  scalePercent,
  printer,
  onPrinterChange,
  onDownloadAll3MF,
  onDownloadBundleZip,
  onDownloadActivePartSTL,
  onOpenCsvTab,
  activePartId,
  isExporting,
}) => {
  const totalPieces = plates.reduce((s, p) => s + p.parts.length, 0);
  const uniqueColors = new Set(plates.flatMap((p) => p.parts.map((pt) => pt.colorName))).size;
  const totalGrams = plates.reduce((s, p) => s + p.filamentGrams, 0);
  const totalMinutes = plates.reduce((s, p) => s + p.printMinutes, 0);
  const brandGroups = getPrintersByBrand();

  return (
    <section className="set-banner-wrap">
      <div className="set-banner">
        <div className="set-banner-left">
          <div className="set-badge-brick" aria-hidden="true">
            <span style={{ fontSize: '0.62rem', letterSpacing: '0.06em', opacity: 0.78 }}>PLATES</span>
            <span style={{ fontSize: '1.25rem', lineHeight: 1 }}>{plates.length}</span>
          </div>
          <div>
            <h1 className="set-banner-title">{projectName}</h1>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(5,19,29,0.72)', marginTop: 2 }}>
              {projectSubtitle}
            </div>
            <div className="set-banner-meta">
              <span className="stat-chip">
                <Package size={12} /> {totalPieces} {totalPieces === 1 ? 'piece' : 'pieces'}
              </span>
              <span className="stat-chip">
                <Palette size={12} /> {uniqueColors} {uniqueColors === 1 ? 'color' : 'colors'}
              </span>
              <span className="stat-chip">
                <Layers size={12} /> {plates.length} {plates.length === 1 ? 'plate' : 'plates'}
              </span>
              <span className="stat-chip">
                <Scale size={12} /> {totalGrams.toFixed(1)} g PLA
              </span>
              <span className="stat-chip">
                <Clock size={12} /> ~{formatPrintDuration(totalMinutes)}
              </span>
              <span className="stat-chip mono">{scalePercent}% scale</span>
            </div>
          </div>
        </div>

        <div className="set-banner-actions">
          <div className="printer-picker">
            <label htmlFor="printer-select">Printer ({printer.bedX}×{printer.bedY} mm)</label>
            <select
              id="printer-select"
              className="select-field"
              value={printer.id}
              onChange={(e) => onPrinterChange(e.target.value)}
            >
              {brandGroups.map((g) => (
                <optgroup key={g.brand} label={g.brand}>
                  {g.printers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.brand} {p.model} ({p.bedX}×{p.bedY})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <button
            className="brick-btn primary"
            onClick={onDownloadAll3MF}
            disabled={totalPieces === 0 || isExporting}
            title={`Download color-grouped ${printer.slicer} .3mf project`}
          >
            <Download size={15} />
            {isExporting ? 'Generating...' : `Download ${printer.slicer === 'Bambu Studio' ? 'Bambu' : printer.slicer} .3MF`}
          </button>

          <button
            className="brick-btn dark"
            onClick={onDownloadBundleZip}
            disabled={totalPieces === 0 || isExporting}
            title="Download full ZIP with per-plate .3mf files, color-sorted STLs, BOM.csv & skipped parts"
          >
            <FileArchive size={15} />
            Print Bundle (.zip)
          </button>

          <button
            className="brick-btn"
            onClick={onDownloadActivePartSTL}
            title={`Download single binary STL for ${activePartId}`}
          >
            <Download size={14} /> {activePartId}.stl
          </button>

          <button
            className="brick-btn"
            style={{ background: 'rgba(255,255,255,0.88)' }}
            onClick={onOpenCsvTab}
            title="Import a Rebrickable Parts CSV file"
          >
            <FileSpreadsheet size={14} /> Import CSV
          </button>
        </div>
      </div>
    </section>
  );
};
