import { RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { resolveCanvasDimensions } from '../../core/exportPlan';
import type {
  ClipAudioSettings,
  ClipTransform,
  MediaAsset,
  ProjectState,
  TimelineClip,
} from '../../shared/types';

interface InspectorPanelProps {
  project: ProjectState;
  selectedClip: TimelineClip | null;
  selectedAsset: MediaAsset | null;
  onUpdateTransform: (clipId: string, patch: Partial<ClipTransform>) => void;
  onResetTransform: (clipId: string) => void;
  onUpdateAudio: (clipId: string, patch: Partial<ClipAudioSettings>) => void;
  onUpdateSpeed: (clipId: string, speed: number) => void;
  onDeleteClip: (clipId: string) => void;
}

export function InspectorPanel({
  project,
  selectedClip,
  selectedAsset,
  onUpdateTransform,
  onResetTransform,
  onUpdateAudio,
  onUpdateSpeed,
  onDeleteClip,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<'video' | 'audio' | 'speed'>('video');

  if (!selectedClip) {
    const dims = resolveCanvasDimensions(project.aspectRatio, 1080);
    return (
      <aside className="cc-panel">
        <div className="cc-panel-header">
          <span className="cc-panel-title">Detail Proyek</span>
        </div>
        <div className="cc-inspector-body">
          <div className="cc-prop-group">
            <div className="cc-prop-row">
              <span className="cc-prop-label">Nama Proyek</span>
              <span style={{ fontWeight: 600 }}>{project.name}</span>
            </div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Resolusi Kanvas</span>
              <span>
                {dims.width} x {dims.height}
              </span>
            </div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Rasio Aspek</span>
              <span>{project.aspectRatio}</span>
            </div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Frame Rate</span>
              <span>{project.fps} FPS</span>
            </div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Jumlah Klip</span>
              <span>{project.clips.length}</span>
            </div>
          </div>

          <div className="cc-prop-group">
            <div style={{ fontWeight: 600, fontSize: 11, color: '#00cae0' }}>Pintasan Keyboard</div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Putar / Jeda</span>
              <code>Space</code>
            </div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Potong Klip (Split)</span>
              <code>Ctrl + B</code>
            </div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Hapus Klip</span>
              <code>Delete</code>
            </div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Urungkan / Ulangi</span>
              <code>Ctrl + Z / Y</code>
            </div>
            <div className="cc-prop-row">
              <span className="cc-prop-label">Simpan Proyek</span>
              <code>Ctrl + S</code>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  const effectiveTab = selectedClip.kind === 'audio' && tab === 'video' ? 'audio' : tab;

  return (
    <aside className="cc-panel">
      <div className="cc-panel-header">
        <span className="cc-panel-title" style={{ maxWidth: 190, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selectedClip.name}
        </span>
        <button
          type="button"
          className="cc-btn-ghost"
          onClick={() => onDeleteClip(selectedClip.id)}
          title="Hapus klip (Delete)"
          style={{ color: '#ef4444' }}
        >
          <Trash2 size={14} />
        </button>
      </div>

      <div className="cc-tabs-row">
        {selectedClip.kind !== 'audio' && (
          <button
            type="button"
            className={`cc-inspector-tab ${effectiveTab === 'video' ? 'active' : ''}`}
            onClick={() => setTab('video')}
          >
            Dasar
          </button>
        )}
        {(selectedClip.kind === 'audio' || selectedAsset?.hasAudio) && (
          <button
            type="button"
            className={`cc-inspector-tab ${effectiveTab === 'audio' ? 'active' : ''}`}
            onClick={() => setTab('audio')}
          >
            Audio
          </button>
        )}
        {selectedClip.kind !== 'image' && (
          <button
            type="button"
            className={`cc-inspector-tab ${effectiveTab === 'speed' ? 'active' : ''}`}
            onClick={() => setTab('speed')}
          >
            Kecepatan
          </button>
        )}
      </div>

      <div className="cc-inspector-body">
        {effectiveTab === 'video' && selectedClip.kind !== 'audio' && (
          <>
            <div className="cc-prop-group">
              <div className="cc-prop-row">
                <span style={{ fontWeight: 600 }}>Transformasi</span>
                <button
                  type="button"
                  className="cc-btn-ghost"
                  onClick={() => onResetTransform(selectedClip.id)}
                  title="Reset transformasi"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              </div>

              <div>
                <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                  <span className="cc-prop-label">Skala</span>
                  <span className="cc-prop-val">{Math.round(selectedClip.transform.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  className="cc-slider"
                  style={{ width: '100%' }}
                  min={20}
                  max={300}
                  value={Math.round(selectedClip.transform.scale * 100)}
                  onChange={(e) =>
                    onUpdateTransform(selectedClip.id, { scale: Number(e.target.value) / 100 })
                  }
                />
              </div>

              <div className="cc-prop-row">
                <span className="cc-prop-label">Posisi X / Y (%)</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    aria-label="Posisi X"
                    type="number"
                    className="cc-num-input"
                    value={selectedClip.transform.x}
                    onChange={(e) =>
                      onUpdateTransform(selectedClip.id, { x: Number(e.target.value) || 0 })
                    }
                  />
                  <input
                    aria-label="Posisi Y"
                    type="number"
                    className="cc-num-input"
                    value={selectedClip.transform.y}
                    onChange={(e) =>
                      onUpdateTransform(selectedClip.id, { y: Number(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>

              <div>
                <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                  <span className="cc-prop-label">Putar</span>
                  <span className="cc-prop-val">{selectedClip.transform.rotation}°</span>
                </div>
                <input
                  type="range"
                  className="cc-slider"
                  style={{ width: '100%' }}
                  min={-180}
                  max={180}
                  value={selectedClip.transform.rotation}
                  onChange={(e) =>
                    onUpdateTransform(selectedClip.id, { rotation: Number(e.target.value) })
                  }
                />
              </div>

              <div>
                <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                  <span className="cc-prop-label">Opasitas</span>
                  <span className="cc-prop-val">{selectedClip.transform.opacity}%</span>
                </div>
                <input
                  type="range"
                  className="cc-slider"
                  style={{ width: '100%' }}
                  min={0}
                  max={100}
                  value={selectedClip.transform.opacity}
                  onChange={(e) =>
                    onUpdateTransform(selectedClip.id, { opacity: Number(e.target.value) })
                  }
                />
              </div>
            </div>
          </>
        )}

        {effectiveTab === 'audio' && (
          <div className="cc-prop-group">
            <div className="cc-prop-row">
              <span className="cc-prop-label">Bisukan Klip</span>
              <input
                type="checkbox"
                checked={selectedClip.audio.muted}
                onChange={(e) => onUpdateAudio(selectedClip.id, { muted: e.target.checked })}
              />
            </div>

            <div>
              <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                <span className="cc-prop-label">Volume</span>
                <span className="cc-prop-val">{selectedClip.audio.volume}%</span>
              </div>
              <input
                type="range"
                className="cc-slider"
                style={{ width: '100%' }}
                min={0}
                max={200}
                value={selectedClip.audio.volume}
                onChange={(e) =>
                  onUpdateAudio(selectedClip.id, { volume: Number(e.target.value) })
                }
              />
            </div>

            <div>
              <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                <span className="cc-prop-label">Fade In</span>
                <span className="cc-prop-val">{selectedClip.audio.fadeIn.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                className="cc-slider"
                style={{ width: '100%' }}
                min={0}
                max={3}
                step={0.1}
                value={selectedClip.audio.fadeIn}
                onChange={(e) =>
                  onUpdateAudio(selectedClip.id, { fadeIn: Number(e.target.value) })
                }
              />
            </div>

            <div>
              <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                <span className="cc-prop-label">Fade Out</span>
                <span className="cc-prop-val">{selectedClip.audio.fadeOut.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                className="cc-slider"
                style={{ width: '100%' }}
                min={0}
                max={3}
                step={0.1}
                value={selectedClip.audio.fadeOut}
                onChange={(e) =>
                  onUpdateAudio(selectedClip.id, { fadeOut: Number(e.target.value) })
                }
              />
            </div>
          </div>
        )}

        {effectiveTab === 'speed' && selectedClip.kind !== 'image' && (
          <div className="cc-prop-group">
            <div className="cc-prop-row">
              <span className="cc-prop-label">Kecepatan Putar</span>
              <span className="cc-prop-val">{selectedClip.speed.toFixed(2)}x</span>
            </div>
            <div className="cc-speed-grid">
              {[0.5, 1, 1.5, 2].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`cc-speed-chip ${Math.abs(selectedClip.speed - preset) < 0.05 ? 'active' : ''}`}
                  onClick={() => onUpdateSpeed(selectedClip.id, preset)}
                >
                  {preset}x
                </button>
              ))}
            </div>
            <input
              type="range"
              className="cc-slider"
              style={{ width: '100%' }}
              min={0.25}
              max={4}
              step={0.05}
              value={selectedClip.speed}
              onChange={(e) => onUpdateSpeed(selectedClip.id, Number(e.target.value))}
            />
          </div>
        )}
      </div>
    </aside>
  );
}
