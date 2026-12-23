import React, { useState } from 'react';
import {
  Blocks,
  FileSpreadsheet,
  HelpCircle,
  LayoutGrid,
  Search,
  Sliders,
  Wrench,
} from 'lucide-react';

export type WorkspaceTab = 'csv' | 'studio' | 'plates' | 'refit';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  totalQueuePieces: number;
  totalPlates: number;
  studFitMm: number;
  mobileFitOpen: boolean;
  onToggleMobileFit: () => void;
  onQuickLoadSetOrPart: (query: string) => void;
  onOpenHelp: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onTabChange,
  totalQueuePieces,
  totalPlates,
  studFitMm,
  mobileFitOpen,
  onToggleMobileFit,
  onQuickLoadSetOrPart,
  onOpenHelp,
}) => {
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onQuickLoadSetOrPart(query.trim());
    setQuery('');
  };

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button className="brand-mark" onClick={() => onTabChange('csv')} title="BrickForge Home">
          <span className="brand-brick" aria-hidden="true" />
          <div style={{ textAlign: 'left' }}>
            <div className="brand-title">BRICKFORGE</div>
            <div className="brand-sub">Print bricks that clutch</div>
          </div>
        </button>

        <nav className="nav-tabs" aria-label="Workspace modes">
          <button
            className={`nav-tab ${activeTab === 'csv' ? 'active' : ''}`}
            onClick={() => onTabChange('csv')}
          >
            <FileSpreadsheet size={15} />
            <span>CSV Import</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'studio' ? 'active' : ''}`}
            onClick={() => onTabChange('studio')}
          >
            <Blocks size={15} />
            <span>Part Studio</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'plates' ? 'active' : ''}`}
            onClick={() => onTabChange('plates')}
          >
            <LayoutGrid size={15} />
            <span>Plates</span>
            {totalPlates > 0 && (
              <span className="tab-pill blue">
                {totalPlates} · {totalQueuePieces}
              </span>
            )}
          </button>

          <button
            className={`nav-tab ${activeTab === 'refit' ? 'active' : ''}`}
            onClick={() => onTabChange('refit')}
          >
            <Wrench size={15} />
            <span>STL Refit</span>
          </button>
        </nav>

        <div className="topbar-spacer" />

        <div className="topbar-right">
          <form className="set-quickload" onSubmit={handleSubmit}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: 9, color: 'var(--muted)', pointerEvents: 'none' }}
              />
              <input
                type="text"
                className="input-field mono"
                style={{ paddingLeft: 28, width: 168 }}
                placeholder="Set 31160 / part 3001"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="brick-btn sm dark">
              Load
            </button>
          </form>

          <button
            className={`brick-btn sm mobile-fit-trigger ${mobileFitOpen ? 'blue' : ''}`}
            onClick={onToggleMobileFit}
            aria-expanded={mobileFitOpen}
          >
            <Sliders size={13} />
            Fit {studFitMm >= 0 ? '+' : ''}
            {studFitMm.toFixed(3)}
          </button>

          <button
            className="brick-btn sm"
            onClick={onOpenHelp}
            title="How BrickForge works"
            aria-label="How BrickForge works"
          >
            <HelpCircle size={14} />
            <span className="help-btn-label">Guide</span>
          </button>
        </div>
      </div>
    </header>
  );
};
