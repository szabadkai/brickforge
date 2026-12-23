import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sliders, Target } from 'lucide-react';
import type {
  BrickSpec,
  BuildQueueItem,
  FilamentSpool,
  FitSettings,
} from './types/brick';
import { DEFAULT_FIT_SETTINGS, FIT_PROFILES, assessStudClutch } from './data/fitProfiles';
import { PART_BY_ID, getPartById } from './data/catalog';
import { DEFAULT_FILAMENT_SHELF, getLegoColor } from './data/colors';
import { PRINTER_PRESETS, getPrinterPreset } from './data/printers';
import { findCuratedSet } from './data/sets';
import { generateBrickMesh } from './engine/brickGenerator';
import {
  DEFAULT_PACKING_OPTIONS,
  packBuildQueue,
  type PackingOptions,
} from './engine/platePacker';
import {
  parseRebrickableCsv,
  SAMPLE_REBRICKABLE_CSVS,
  type RebrickableCsvImportResult,
  type RebrickableCsvRow,
} from './engine/rebrickableCsv';
import {
  exportBinarySTL,
  exportPlates3MF,
  exportProjectZip,
  exportSinglePart3MF,
  triggerBrowserDownload,
  type SkippedCsvPart,
} from './engine/exporters';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { SetBanner } from './components/SetBanner';
import { FitSidebar } from './components/FitSidebar';
import { Viewport3D, type ColorViewMode } from './components/Viewport3D';
import { RebrickableCsvPanel } from './components/RebrickableCsvPanel';
import { PartStudioPanel } from './components/PartStudioPanel';
import { BuildPlatesPanel } from './components/BuildPlatesPanel';
import { RefitPanel } from './components/RefitPanel';
import { CalibrateModal, HelpModal } from './components/Modals';

function csvRowsToQueue(rows: RebrickableCsvRow[]): BuildQueueItem[] {
  return rows
    .filter((r) => r.spec !== null && r.included && r.quantity > 0)
    .map((r) => ({
      uid: `csv_${r.rowKey}`,
      spec: r.spec!,
      colorId: r.colorId,
      quantity: r.quantity,
      ownedQty: 0,
    }));
}

function csvRowsToSkipped(rows: RebrickableCsvRow[]): SkippedCsvPart[] {
  return rows
    .filter((r) => r.spec === null || !r.included)
    .map((r) => ({
      partNum: r.rawPartNum,
      partName: r.rawPartName,
      colorId: r.colorId,
      colorName: r.colorName,
      quantity: r.quantity,
      reason: r.spec === null ? r.matchNote : 'Unchecked by user',
    }));
}

const INITIAL_SAMPLE = SAMPLE_REBRICKABLE_CSVS[0];
const INITIAL_CSV_RESULT = parseRebrickableCsv(
  INITIAL_SAMPLE.csv,
  INITIAL_SAMPLE.filename,
  false
);

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('csv');
  const [fit, setFit] = useState<FitSettings>({ ...DEFAULT_FIT_SETTINGS });
  const [profileId, setProfileId] = useState<string>('default-100');
  const [scalePercent, setScalePercent] = useState<number>(100);
  const [printerId, setPrinterId] = useState<string>(PRINTER_PRESETS[0].id);
  const [mobileFitOpen, setMobileFitOpen] = useState<boolean>(false);

  // Active 3D part inspector state
  const [activeSpec, setActiveSpec] = useState<BrickSpec>(PART_BY_ID['3001']);
  const [activeColorId, setActiveColorId] = useState<number>(4);
  const [colorViewMode, setColorViewMode] = useState<ColorViewMode>('fitZones');

  // Rebrickable CSV state
  const [rawCsvState, setRawCsvState] = useState<{ text: string; filename: string }>({
    text: INITIAL_SAMPLE.csv,
    filename: INITIAL_SAMPLE.filename,
  });
  const [includeSpares, setIncludeSpares] = useState<boolean>(false);
  const [csvResult, setCsvResult] = useState<RebrickableCsvImportResult | null>(
    INITIAL_CSV_RESULT
  );
  const [selectedCsvRowKey, setSelectedCsvRowKey] = useState<string | null>(null);

  // Build Queue & Project metadata
  const [projectName, setProjectName] = useState<string>(INITIAL_SAMPLE.label);
  const [projectSubtitle, setProjectSubtitle] = useState<string>(
    `${INITIAL_SAMPLE.filename} · Ready to slice`
  );
  const [queue, setQueue] = useState<BuildQueueItem[]>(() =>
    csvRowsToQueue(INITIAL_CSV_RESULT.rows)
  );
  const [spools, setSpools] = useState<FilamentSpool[]>(DEFAULT_FILAMENT_SHELF);
  const [packingOptions, setPackingOptions] = useState<PackingOptions>({
    ...DEFAULT_PACKING_OPTIONS,
  });

  // Modals & notifications
  const [showCalibrate, setShowCalibrate] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  const printer = useMemo(() => getPrinterPreset(printerId), [printerId]);
  const clutchStatus = useMemo(() => assessStudClutch(fit.studs), [fit.studs]);

  const activeMesh = useMemo(
    () => generateBrickMesh(activeSpec, fit, scalePercent),
    [activeSpec, fit, scalePercent]
  );

  const packedPlates = useMemo(
    () => packBuildQueue(queue, fit, scalePercent, printer, spools, packingOptions),
    [queue, fit, scalePercent, printer, spools, packingOptions]
  );

  const totalQueuePieces = useMemo(
    () => packedPlates.reduce((s, p) => s + p.parts.length, 0),
    [packedPlates]
  );

  const handleProfileSelect = (id: string) => {
    const found = FIT_PROFILES.find((p) => p.id === id);
    if (found) {
      setProfileId(found.id);
      setFit({ ...found.settings });
      notify(`Applied fit profile: ${found.name}`);
    }
  };

  const handlePrinterChange = (id: string) => {
    setPrinterId(id);
    const p = getPrinterPreset(id);
    notify(`Printer set to ${p.brand} ${p.model} (${p.bedX}×${p.bedY} mm)`);
  };

  const runCsvImport = (text: string, filename: string, spares: boolean) => {
    const parsed = parseRebrickableCsv(text, filename, spares);
    setRawCsvState({ text, filename });
    setCsvResult(parsed);
    const nextQueue = csvRowsToQueue(parsed.rows);
    setQueue(nextQueue);
    setProjectName(filename.replace(/\.(csv|xml|txt)$/i, ''));
    setProjectSubtitle(
      `Rebrickable CSV · ${parsed.matchedPartsCount}/${parsed.totalRows} molds matched (${parsed.matchedPieceCount} pcs)`
    );
    const firstMatched = parsed.rows.find((r) => r.spec !== null);
    if (firstMatched && firstMatched.spec) {
      setActiveSpec(firstMatched.spec);
      setActiveColorId(firstMatched.colorId);
      setSelectedCsvRowKey(firstMatched.rowKey);
    }
    notify(
      `Loaded ${filename}: ${parsed.matchedPieceCount} printable pieces across ${parsed.matchedPartsCount} molds!`
    );
  };

  const handleToggleIncludeSpares = (nextSpares: boolean) => {
    setIncludeSpares(nextSpares);
    if (rawCsvState.text) {
      runCsvImport(rawCsvState.text, rawCsvState.filename, nextSpares);
    }
  };

  const handleUpdateCsvRow = (rowKey: string, patch: Partial<RebrickableCsvRow>) => {
    if (!csvResult) return;
    const nextRows = csvResult.rows.map((r) =>
      r.rowKey === rowKey ? { ...r, ...patch } : r
    );
    let matchedPartsCount = 0;
    let matchedPieceCount = 0;
    let unsupportedPartsCount = 0;
    let unsupportedPieceCount = 0;
    for (const r of nextRows) {
      if (r.spec) {
        matchedPartsCount++;
        matchedPieceCount += r.quantity;
      } else {
        unsupportedPartsCount++;
        unsupportedPieceCount += r.quantity;
      }
    }
    const nextResult: RebrickableCsvImportResult = {
      ...csvResult,
      rows: nextRows,
      matchedPartsCount,
      matchedPieceCount,
      unsupportedPartsCount,
      unsupportedPieceCount,
    };
    setCsvResult(nextResult);
    setQueue(csvRowsToQueue(nextRows));
  };

  const handlePreviewCsvRow = (row: RebrickableCsvRow) => {
    if (!row.spec) return;
    setActiveSpec(row.spec);
    setActiveColorId(row.colorId);
    setSelectedCsvRowKey(row.rowKey);
  };

  const loadCuratedSet = (setNumber: string) => {
    const setDef = findCuratedSet(setNumber);
    if (!setDef) return false;
    const items: BuildQueueItem[] = [];
    for (const entry of setDef.items) {
      const spec = getPartById(entry.partId);
      if (!spec) continue;
      items.push({
        uid: `set_${setDef.setNumber}_${entry.partId}_${entry.colorId}`,
        spec,
        colorId: entry.colorId,
        quantity: entry.quantity,
        ownedQty: 0,
      });
    }
    setQueue(items);
    setProjectName(`${setDef.setNumber} · ${setDef.name}`);
    setProjectSubtitle(`Set ${setDef.setNumber}-1 · ${setDef.year} · ${setDef.theme}`);
    if (items[0]) {
      setActiveSpec(items[0].spec);
      setActiveColorId(items[0].colorId);
    }
    setActiveTab('plates');
    notify(`Loaded set ${setDef.setNumber}: ${setDef.name}`);
    return true;
  };

  const handleQuickLoad = (query: string) => {
    if (loadCuratedSet(query)) return;
    const part = getPartById(query);
    if (part) {
      setActiveSpec(part);
      setActiveTab('studio');
      notify(`Loaded part ${part.id} — ${part.name}`);
      return;
    }
    notify(`No built-in set or part "${query}" found — drop its Rebrickable CSV in CSV Import!`);
  };

  const handleAddToQueue = (spec: BrickSpec, colorId: number, qty: number) => {
    setQueue((prev) => {
      const existing = prev.find(
        (it) =>
          it.spec.id === spec.id &&
          it.spec.width === spec.width &&
          it.spec.length === spec.length &&
          it.spec.heightPlates === spec.heightPlates &&
          it.spec.family === spec.family &&
          it.colorId === colorId
      );
      if (existing) {
        return prev.map((it) =>
          it.uid === existing.uid ? { ...it, quantity: it.quantity + qty } : it
        );
      }
      return [
        ...prev,
        {
          uid: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          spec: { ...spec },
          colorId,
          quantity: qty,
          ownedQty: 0,
        },
      ];
    });
    notify(`Added ×${qty} ${spec.name} (${getLegoColor(colorId).name}) to build plates`);
  };

  const handleDownloadActiveSTL = () => {
    const bytes = exportBinarySTL(
      activeMesh,
      `BrickForge ${activeSpec.id} ${activeSpec.name}`
    );
    const cleanId = activeSpec.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    triggerBrowserDownload(bytes, `${cleanId}_${scalePercent}pct.stl`);
    notify(`Exported watertight ${cleanId}_${scalePercent}pct.stl`);
  };

  const handleDownloadActive3MF = () => {
    const color = getLegoColor(activeColorId);
    const bytes = exportSinglePart3MF(
      activeMesh,
      activeSpec,
      color.hex,
      color.name,
      fit
    );
    const cleanId = activeSpec.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    triggerBrowserDownload(bytes, `${cleanId}_${scalePercent}pct.3mf`);
    notify(`Exported ${cleanId}_${scalePercent}pct.3mf`);
  };

  const handleDownloadAll3MF = () => {
    if (packedPlates.length === 0) return;
    setIsExporting(true);
    setTimeout(() => {
      try {
        const bytes = exportPlates3MF(
          packedPlates,
          fit,
          scalePercent,
          printer,
          projectName
        );
        const slug = projectName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 48) || 'brickforge';
        triggerBrowserDownload(bytes, `${slug}_${printer.id}.3mf`);
        notify(
          `Downloaded ${slug}_${printer.id}.3mf (${packedPlates.length} plates · ${totalQueuePieces} pcs)`
        );
      } finally {
        setIsExporting(false);
      }
    }, 20);
  };

  const handleDownloadPlate3MF = (plateIndex: number) => {
    const plate = packedPlates.find((p) => p.plateIndex === plateIndex);
    if (!plate) return;
    setIsExporting(true);
    setTimeout(() => {
      try {
        const bytes = exportPlates3MF(
          packedPlates,
          fit,
          scalePercent,
          printer,
          `${projectName} - Plate ${plateIndex}`,
          plateIndex
        );
        const slug = plate.label.replace(/[^a-zA-Z0-9_-]+/g, '_');
        triggerBrowserDownload(bytes, `plate_${String(plateIndex).padStart(2, '0')}_${slug}.3mf`);
        notify(`Downloaded Plate ${plateIndex} (${plate.label}) .3mf`);
      } finally {
        setIsExporting(false);
      }
    }, 20);
  };

  const handleDownloadBundleZip = () => {
    if (packedPlates.length === 0) return;
    setIsExporting(true);
    setTimeout(() => {
      try {
        const skipped = csvResult ? csvRowsToSkipped(csvResult.rows) : [];
        const bytes = exportProjectZip(
          packedPlates,
          fit,
          scalePercent,
          printer,
          projectName,
          skipped
        );
        const slug = projectName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 48) || 'brickforge';
        triggerBrowserDownload(bytes, `${slug}_print_bundle.zip`, 'application/zip');
        notify(
          `Downloaded ${slug}_print_bundle.zip (${packedPlates.length} plate .3mfs + STLs + BOM.csv)`
        );
      } finally {
        setIsExporting(false);
      }
    }, 20);
  };

  const activeColor = getLegoColor(activeColorId);

  return (
    <div className="app-shell">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        totalQueuePieces={totalQueuePieces}
        totalPlates={packedPlates.length}
        studFitMm={fit.studs}
        mobileFitOpen={mobileFitOpen}
        onToggleMobileFit={() => setMobileFitOpen((v) => !v)}
        onQuickLoadSetOrPart={handleQuickLoad}
        onOpenHelp={() => setShowHelp(true)}
      />

      <SetBanner
        projectName={projectName}
        projectSubtitle={projectSubtitle}
        plates={packedPlates}
        scalePercent={scalePercent}
        printer={printer}
        onPrinterChange={handlePrinterChange}
        onDownloadAll3MF={handleDownloadAll3MF}
        onDownloadBundleZip={handleDownloadBundleZip}
        isExporting={isExporting}
      />

      <main className="workspace-main">
        {/* Compact collapsible Fit summary bar on Mobile & Tablet (stays pinned above open drawer!) */}
        <div className="fit-mobile-drawer-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
            <Sliders size={16} style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ whiteSpace: 'nowrap' }}>
                  Clutch:{' '}
                  <span className="mono">
                    {fit.studs >= 0 ? '+' : ''}
                    {fit.studs.toFixed(3)} mm
                  </span>
                </span>
                <span style={{ color: clutchStatus.color, fontSize: '0.75rem' }}>
                  {clutchStatus.headline.split(':')[0]}
                </span>
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Scale {scalePercent}% · Tubes {fit.tubes >= 0 ? '+' : ''}{fit.tubes.toFixed(3)} mm
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              className="brick-btn sm"
              onClick={() => setShowCalibrate(true)}
            >
              <Target size={13} /> Calibrate
            </button>
            <button
              className={`brick-btn sm ${mobileFitOpen ? 'blue' : 'dark'}`}
              onClick={() => setMobileFitOpen((v) => !v)}
            >
              {mobileFitOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {mobileFitOpen ? 'Hide Fit' : 'Tune Fit'}
            </button>
          </div>
        </div>

        {/* Left Fit Sidebar (always visible on Desktop; opens cleanly via toggle on Mobile/Tablet!) */}
        <div className={`fit-sidebar-desktop-wrap ${mobileFitOpen ? 'mobile-open' : ''}`}>
          <FitSidebar
            fit={fit}
            profileId={profileId}
            scalePercent={scalePercent}
            onFitChange={(next, isCustom) => {
              setFit(next);
              if (isCustom) setProfileId('custom');
            }}
            onProfileSelect={handleProfileSelect}
            onScaleChange={setScalePercent}
            onOpenCalibrate={() => setShowCalibrate(true)}
          />
        </div>

        <div className="workspace-content">
          {/* Interactive 3D Brick Viewport on CSV & Part Studio tabs */}
          {(activeTab === 'csv' || activeTab === 'studio') && (
            <div className="card">
              <Viewport3D
                mode="part"
                mesh={activeMesh}
                partTitle={`${activeSpec.id} ${activeSpec.name} · ${activeColor.name}`}
                partColorHex={activeColor.hex}
                colorMode={colorViewMode}
                onColorModeChange={setColorViewMode}
                fit={fit}
                onDownloadSTL={handleDownloadActiveSTL}
                compact={activeTab === 'csv'}
              />
            </div>
          )}

          {activeTab === 'csv' && (
            <RebrickableCsvPanel
              csvResult={csvResult}
              includeSpares={includeSpares}
              onToggleIncludeSpares={handleToggleIncludeSpares}
              onImportText={(text, filename) => runCsvImport(text, filename, includeSpares)}
              onUpdateRow={handleUpdateCsvRow}
              onPreviewRow={handlePreviewCsvRow}
              selectedRowKey={selectedCsvRowKey}
              onLoadIntoPlates={() => setActiveTab('plates')}
              onDirectExport3MF={handleDownloadAll3MF}
              onDirectExportZip={handleDownloadBundleZip}
              isExporting={isExporting}
              slicerName={printer.slicer}
            />
          )}

          {activeTab === 'studio' && (
            <PartStudioPanel
              activeSpec={activeSpec}
              activeColorId={activeColorId}
              onSelectSpec={setActiveSpec}
              onSelectColor={setActiveColorId}
              onAddToQueue={handleAddToQueue}
              onDownloadPartSTL={handleDownloadActiveSTL}
              onDownloadPart3MF={handleDownloadActive3MF}
              onLoadCuratedSet={loadCuratedSet}
            />
          )}

          {activeTab === 'plates' && (
            <BuildPlatesPanel
              plates={packedPlates}
              queue={queue}
              printer={printer}
              fit={fit}
              scalePercent={scalePercent}
              packingOptions={packingOptions}
              spools={spools}
              onPackingOptionsChange={setPackingOptions}
              onUpdateQueueItem={(uid, patch) =>
                setQueue((prev) =>
                  prev.map((it) => (it.uid === uid ? { ...it, ...patch } : it))
                )
              }
              onRemoveQueueItem={(uid) =>
                setQueue((prev) => prev.filter((it) => it.uid !== uid))
              }
              onClearQueue={() => {
                setQueue([]);
                notify('Cleared build queue');
              }}
              onAddSpool={(sp) => {
                setSpools((prev) => [...prev, sp]);
                notify(`Added spool: ${sp.brand} ${sp.name}`);
              }}
              onRemoveSpool={(id) =>
                setSpools((prev) => prev.filter((s) => s.id !== id))
              }
              onDownloadPlate3MF={handleDownloadPlate3MF}
              onInspectPart={(item) => {
                setActiveSpec(item.spec);
                setActiveColorId(item.colorId);
                setActiveTab('studio');
              }}
            />
          )}

          {activeTab === 'refit' && (
            <RefitPanel fit={fit} onNotify={notify} />
          )}
        </div>
      </main>

      {showCalibrate && (
        <CalibrateModal
          fit={fit}
          onClose={() => setShowCalibrate(false)}
          onApplyZone={(patch, label) => {
            setFit((prev) => ({ ...prev, ...patch }));
            setProfileId('custom');
            notify(`Calibrated fit applied: ${label}`);
          }}
          onInspectStripIn3D={() => {
            setActiveSpec(PART_BY_ID['cal-5']);
            setActiveColorId(14);
            setActiveTab('studio');
          }}
        />
      )}

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

      {toast && <div className="toast-bar">{toast}</div>}
    </div>
  );
};

export default App;
