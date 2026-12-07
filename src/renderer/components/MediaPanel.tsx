import { Film, FolderPlus, Image as ImageIcon, Music, Plus, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { formatDurationShort } from '../../core/exportPlan';
import type { MediaAsset, MediaKind, WorkspaceTab } from '../../shared/types';

interface MediaPanelProps {
  activeTab: WorkspaceTab;
  mediaPool: MediaAsset[];
  importing: boolean;
  onImportDialog: () => void;
  onImportPaths: (paths: string[]) => void;
  onImportWebFiles: (files: FileList) => void;
  onAddToTimeline: (asset: MediaAsset) => void;
}

export function MediaPanel({
  activeTab,
  mediaPool,
  importing,
  onImportDialog,
  onImportPaths,
  onImportWebFiles,
  onAddToTimeline,
}: MediaPanelProps) {
  const [filterKind, setFilterKind] = useState<'all' | MediaKind>('all');
  const [draggingOver, setDraggingOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (activeTab !== 'media' && activeTab !== 'audio') {
    return (
      <aside className="cc-panel">
        <div className="cc-panel-header">
          <span className="cc-panel-title" style={{ textTransform: 'capitalize' }}>
            {activeTab}
          </span>
        </div>
        <div
          style={{
            flex: 1,
            display: 'grid',
            placeItems: 'center',
            padding: 20,
            textAlign: 'center',
            color: '#9ca3af',
          }}
        >
          <div>
            <p style={{ fontWeight: 600, color: '#f3f4f6', marginBottom: 6 }}>
              Modul Tahap Lanjutan
            </p>
            <p style={{ fontSize: 11, lineHeight: 1.5 }}>
              Panel ini disiapkan untuk fase berikutnya (Teks, Stiker, Efek, Transisi, dan
              Penyesuaian Warna). Saat ini gunakan tab Media &amp; Audio.
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const effectiveFilter = activeTab === 'audio' ? 'audio' : filterKind;
  const visibleAssets = mediaPool.filter((a) =>
    effectiveFilter === 'all' ? true : a.kind === effectiveFilter
  );

  const handleTriggerImport = () => {
    if (window.capcutApi?.isElectron) {
      onImportDialog();
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingOver(false);
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    if (window.capcutApi?.isElectron) {
      const paths: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const p = window.capcutApi.getDroppedFilePath(files[i]);
        if (p) paths.push(p);
      }
      if (paths.length > 0) {
        onImportPaths(paths);
      }
    } else {
      onImportWebFiles(files);
    }
  };

  return (
    <aside className="cc-panel">
      <div className="cc-panel-header">
        <span className="cc-panel-title">
          {activeTab === 'audio' ? 'Pustaka Audio' : 'Media Lokal'}
        </span>
        <button
          type="button"
          className="cc-btn-ghost"
          onClick={handleTriggerImport}
          disabled={importing}
          style={{ color: '#00cae0', fontWeight: 600 }}
        >
          <FolderPlus size={14} /> Impor
        </button>
      </div>

      {activeTab === 'media' && (
        <div className="cc-media-filters">
          {(
            [
              ['all', 'Semua'],
              ['video', 'Video'],
              ['image', 'Gambar'],
              ['audio', 'Audio'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`cc-filter-chip ${filterKind === id ? 'active' : ''}`}
              onClick={() => setFilterKind(id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,audio/*,image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportWebFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div
        className={`cc-dropzone ${draggingOver ? 'dragging' : ''}`}
        onClick={handleTriggerImport}
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingOver(true);
        }}
        onDragLeave={() => setDraggingOver(false)}
        onDrop={handleDrop}
      >
        <Upload size={18} color="#00cae0" />
        <span style={{ fontWeight: 600, color: '#f3f4f6' }}>
          {importing ? 'Memproses media...' : 'Klik atau seret file ke sini'}
        </span>
        <span style={{ fontSize: 10, color: '#9ca3af' }}>
          MP4, MOV, MKV, MP3, WAV, PNG, JPG
        </span>
      </div>

      <div className="cc-media-grid">
        {visibleAssets.map((asset) => {
          const Icon =
            asset.kind === 'audio' ? Music : asset.kind === 'image' ? ImageIcon : Film;
          return (
            <div
              key={asset.id}
              className="cc-media-card"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/capcut-asset', asset.id);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onDoubleClick={() => onAddToTimeline(asset)}
            >
              <div className="cc-media-thumb">
                {asset.thumbnailUrl ? (
                  <img src={asset.thumbnailUrl} alt={asset.name} draggable={false} />
                ) : (
                  <Icon size={24} color="#4b5563" />
                )}
                <span className="cc-media-duration">{formatDurationShort(asset.duration)}</span>
                <button
                  type="button"
                  className="cc-media-add"
                  title="Tambahkan ke Timeline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddToTimeline(asset);
                  }}
                >
                  <Plus size={14} strokeWidth={2.5} />
                </button>
              </div>
              <div className="cc-media-meta">
                <Icon size={12} color="#00cae0" style={{ flexShrink: 0 }} />
                <span className="cc-media-name" title={asset.name}>
                  {asset.name}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
