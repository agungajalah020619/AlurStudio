import {
  Download,
  Film,
  FolderOpen,
  Maximize2,
  Minimize2,
  Music,
  Redo2,
  Save,
  Sliders,
  Sparkles,
  Sticker,
  Type,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { formatDurationShort } from '../../core/exportPlan';
import type { WorkspaceTab } from '../../shared/types';

interface TopBarProps {
  projectName: string;
  onProjectNameChange: (name: string) => void;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  totalDuration: number;
  clipCount: number;
  isMaximized: boolean;
  isElectron: boolean;
  onImportClick: () => void;
  onSaveProject: () => void;
  onOpenProject: () => void;
  onOpenExport: () => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
}

const WORKSPACE_TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof Film; ready: boolean }> = [
  { id: 'media', label: 'Media', icon: Film, ready: true },
  { id: 'audio', label: 'Audio', icon: Music, ready: true },
  { id: 'text', label: 'Teks', icon: Type, ready: false },
  { id: 'stickers', label: 'Stiker', icon: Sticker, ready: false },
  { id: 'effects', label: 'Efek', icon: Sparkles, ready: false },
  { id: 'transitions', label: 'Transisi', icon: Wand2, ready: false },
  { id: 'adjustment', label: 'Penyesuaian', icon: Sliders, ready: false },
];

export function TopBar({
  projectName,
  onProjectNameChange,
  activeTab,
  onTabChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  totalDuration,
  clipCount,
  isMaximized,
  isElectron,
  onImportClick,
  onSaveProject,
  onOpenProject,
  onOpenExport,
  onMinimize,
  onMaximize,
  onClose,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="cc-topbar app-drag">
      <div className="cc-topbar-left no-drag" style={{ position: 'relative' }}>
        <button
          type="button"
          className="cc-brand cc-btn-ghost"
          onClick={() => setMenuOpen((prev) => !prev)}
          title="Menu Proyek"
        >
          <span className="cc-brand-badge">CC</span>
          <span style={{ fontWeight: 700, color: '#f3f4f6' }}>Menu</span>
        </button>

        {menuOpen && (
          <div
            style={{
              position: 'absolute',
              top: 40,
              left: 0,
              width: 210,
              background: '#202229',
              border: '1px solid #353945',
              borderRadius: 8,
              padding: 6,
              zIndex: 40,
              boxShadow: '0 14px 30px rgba(0,0,0,0.6)',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <button
              type="button"
              className="cc-btn-ghost"
              style={{ justifyContent: 'flex-start', padding: '7px 10px' }}
              onClick={() => {
                setMenuOpen(false);
                onImportClick();
              }}
            >
              <Film size={14} /> Impor Media
            </button>
            <button
              type="button"
              className="cc-btn-ghost"
              style={{ justifyContent: 'flex-start', padding: '7px 10px' }}
              onClick={() => {
                setMenuOpen(false);
                onOpenProject();
              }}
            >
              <FolderOpen size={14} /> Buka Proyek (Ctrl+O)
            </button>
            <button
              type="button"
              className="cc-btn-ghost"
              style={{ justifyContent: 'flex-start', padding: '7px 10px' }}
              onClick={() => {
                setMenuOpen(false);
                onSaveProject();
              }}
            >
              <Save size={14} /> Simpan Proyek (Ctrl+S)
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 2 }}>
          <button
            type="button"
            className="cc-btn-ghost"
            onClick={onUndo}
            disabled={!canUndo}
            title="Urungkan (Ctrl+Z)"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="cc-btn-ghost"
            onClick={onRedo}
            disabled={!canRedo}
            title="Ulangi (Ctrl+Y)"
          >
            <Redo2 size={14} />
          </button>
        </div>

        <nav className="cc-nav-tabs">
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={`cc-nav-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => onTabChange(tab.id)}
                title={tab.ready ? tab.label : `${tab.label} (Tahap berikutnya)`}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="cc-project-pill no-drag">
        <input
          aria-label="Nama Proyek"
          className="cc-project-input"
          value={projectName}
          onChange={(e) => onProjectNameChange(e.target.value)}
        />
        <span style={{ color: '#6b7280', fontSize: 11 }}>|</span>
        <span style={{ color: '#9ca3af', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
          {formatDurationShort(totalDuration)}
        </span>
      </div>

      <div className="cc-topbar-right no-drag">
        <button
          type="button"
          className="cc-btn-export"
          onClick={onOpenExport}
          disabled={clipCount === 0}
          title={clipCount === 0 ? 'Tambahkan klip ke timeline terlebih dahulu' : 'Ekspor Video MP4'}
        >
          <Download size={13} />
          <span>Ekspor</span>
        </button>

        {isElectron && (
          <div className="cc-win-controls">
            <button type="button" className="cc-win-btn" onClick={onMinimize} title="Minimize">
              <Minimize2 size={13} />
            </button>
            <button
              type="button"
              className="cc-win-btn"
              onClick={onMaximize}
              title={isMaximized ? 'Pulihkan' : 'Perbesar'}
            >
              <Maximize2 size={13} />
            </button>
            <button type="button" className="cc-win-btn close" onClick={onClose} title="Tutup">
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
