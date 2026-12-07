import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { resolveCanvasDimensions } from '../../core/exportPlan';
import type {
  ClipAnimation,
  ClipAudioSettings,
  ClipInAnimation,
  ClipOutAnimation,
  ClipTransform,
  MediaAsset,
  ProjectState,
  StickerClipData,
  TextClipStyle,
  TimelineClip,
} from '../../shared/types';

const FONT_FAMILIES: Array<{ label: string; value: string }> = [
  { label: 'Modern Sans (Segoe UI)', value: "'Inter', 'Segoe UI', system-ui, sans-serif" },
  { label: 'Poster Tebal (Impact)', value: "'Impact', 'Arial Black', sans-serif" },
  { label: 'Serif Elegan (Georgia)', value: "'Georgia', 'Times New Roman', serif" },
  { label: 'Monospace (Consolas)', value: "'Consolas', 'Courier New', monospace" },
  { label: 'Santai (Trebuchet)', value: "'Trebuchet MS', 'Segoe UI', sans-serif" },
];

interface InspectorPanelProps {
  project: ProjectState;
  selectedClip: TimelineClip | null;
  selectedAsset: MediaAsset | null;
  onUpdateTransform: (clipId: string, patch: Partial<ClipTransform>) => void;
  onResetTransform: (clipId: string) => void;
  onUpdateAudio: (clipId: string, patch: Partial<ClipAudioSettings>) => void;
  onUpdateSpeed: (clipId: string, speed: number) => void;
  onUpdateText: (clipId: string, patch: Partial<TextClipStyle>, transient?: boolean) => void;
  onCommitTextEdit: () => void;
  onUpdateSticker: (clipId: string, patch: Partial<StickerClipData>) => void;
  onUpdateAnimation: (clipId: string, patch: Partial<ClipAnimation>) => void;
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
  onUpdateText,
  onCommitTextEdit,
  onUpdateSticker,
  onUpdateAnimation,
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

  const isOverlayClip = selectedClip.kind === 'text' || selectedClip.kind === 'sticker';
  const hasSpeedControl = selectedClip.kind === 'video' || selectedClip.kind === 'audio';
  const textClip = selectedClip.kind === 'text' ? selectedClip.text : undefined;
  const stickerClip = selectedClip.kind === 'sticker' ? selectedClip.sticker : undefined;
  const effectiveTab =
    selectedClip.kind === 'audio' && tab === 'video'
      ? 'audio'
      : isOverlayClip
        ? 'video'
        : tab;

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
        {hasSpeedControl && (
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
            {textClip && (
              <div className="cc-prop-group">
                <span style={{ fontWeight: 600 }}>Teks</span>
                <label className="cc-form-field">
                  <span>Isi Teks</span>
                  <textarea
                    className="cc-inspector-textarea"
                    value={textClip.content}
                    onChange={(e) => onUpdateText(selectedClip.id, { content: e.target.value }, true)}
                    onBlur={() => onCommitTextEdit()}
                  />
                </label>

                <div>
                  <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                    <span className="cc-prop-label">Ukuran</span>
                    <span className="cc-prop-val">{textClip.fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    className="cc-slider"
                    style={{ width: '100%' }}
                    min={16}
                    max={200}
                    value={textClip.fontSize}
                    onChange={(e) =>
                      onUpdateText(selectedClip.id, { fontSize: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="cc-prop-row">
                  <span className="cc-prop-label">Gaya</span>
                  <div className="cc-toggle-row">
                    <button
                      type="button"
                      className={`cc-style-toggle ${textClip.bold ? 'active' : ''}`}
                      aria-pressed={textClip.bold}
                      aria-label="Tebal"
                      title="Tebal"
                      onClick={() => onUpdateText(selectedClip.id, { bold: !textClip.bold })}
                    >
                      <Bold size={13} />
                    </button>
                    <button
                      type="button"
                      className={`cc-style-toggle ${textClip.italic ? 'active' : ''}`}
                      aria-pressed={textClip.italic}
                      aria-label="Miring"
                      title="Miring"
                      onClick={() =>
                        onUpdateText(selectedClip.id, { italic: !textClip.italic })
                      }
                    >
                      <Italic size={13} />
                    </button>
                  </div>
                </div>

                <div className="cc-prop-row">
                  <span className="cc-prop-label">Perataan</span>
                  <div className="cc-toggle-row">
                    {(['left', 'center', 'right'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        className={`cc-style-toggle ${textClip.align === align ? 'active' : ''}`}
                        aria-pressed={textClip.align === align}
                        aria-label={`Rata ${align === 'left' ? 'kiri' : align === 'center' ? 'tengah' : 'kanan'}`}
                        title={`Rata ${align === 'left' ? 'kiri' : align === 'center' ? 'tengah' : 'kanan'}`}
                        onClick={() => onUpdateText(selectedClip.id, { align })}
                      >
                        {align === 'left' ? (
                          <AlignLeft size={13} />
                        ) : align === 'center' ? (
                          <AlignCenter size={13} />
                        ) : (
                          <AlignRight size={13} />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="cc-form-field">
                  <span>Warna Teks</span>
                  <input
                    type="color"
                    className="cc-color-input"
                    value={textClip.color}
                    onChange={(e) => onUpdateText(selectedClip.id, { color: e.target.value }, true)}
                    onBlur={() => onCommitTextEdit()}
                  />
                </label>

                <label className="cc-form-field">
                  <span>Warna Latar</span>
                  <input
                    type="color"
                    className="cc-color-input"
                    value={
                      textClip.backgroundColor === 'transparent'
                        ? '#0b0d10'
                        : textClip.backgroundColor
                    }
                    onChange={(e) =>
                      onUpdateText(selectedClip.id, { backgroundColor: e.target.value }, true)
                    }
                    onBlur={() => onCommitTextEdit()}
                  />
                </label>
                <button
                  type="button"
                  className="cc-btn-ghost"
                  style={{ alignSelf: 'flex-start', fontSize: 11 }}
                  onClick={() => onUpdateText(selectedClip.id, { backgroundColor: 'transparent' })}
                >
                  Tanpa latar
                </button>

                <label className="cc-form-field">
                  <span>Jenis Huruf (Font)</span>
                  <select
                    className="cc-select-input"
                    value={textClip.fontFamily || FONT_FAMILIES[0].value}
                    onChange={(e) => onUpdateText(selectedClip.id, { fontFamily: e.target.value })}
                  >
                    {FONT_FAMILIES.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div>
                  <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                    <span className="cc-prop-label">Garis Tepi (Outline)</span>
                    <span className="cc-prop-val">{textClip.outlineWidth ?? 0}px</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="range"
                      className="cc-slider"
                      style={{ flex: 1 }}
                      min={0}
                      max={12}
                      value={textClip.outlineWidth ?? 0}
                      onChange={(e) =>
                        onUpdateText(selectedClip.id, { outlineWidth: Number(e.target.value) })
                      }
                    />
                    <input
                      aria-label="Warna Garis Tepi"
                      type="color"
                      className="cc-color-input"
                      style={{ width: 34, flexShrink: 0 }}
                      value={textClip.outlineColor || '#000000'}
                      onChange={(e) =>
                        onUpdateText(selectedClip.id, { outlineColor: e.target.value }, true)
                      }
                      onBlur={() => onCommitTextEdit()}
                    />
                  </div>
                </div>

                <div className="cc-prop-row">
                  <span className="cc-prop-label">Bayangan Teks</span>
                  <input
                    type="checkbox"
                    checked={Boolean(textClip.shadow)}
                    onChange={(e) => onUpdateText(selectedClip.id, { shadow: e.target.checked })}
                  />
                </div>
              </div>
            )}

            {(textClip || stickerClip) && (
              <div className="cc-prop-group">
                <span style={{ fontWeight: 600 }}>Animasi Masuk &amp; Keluar</span>
                <div className="cc-form-grid">
                  <label className="cc-form-field">
                    <span>Masuk</span>
                    <select
                      className="cc-select-input"
                      value={selectedClip.animation?.in || 'none'}
                      onChange={(e) =>
                        onUpdateAnimation(selectedClip.id, {
                          in: e.target.value as ClipInAnimation,
                        })
                      }
                    >
                      <option value="none">Tidak Ada</option>
                      <option value="fade">Fade In</option>
                      <option value="pop">Pop In</option>
                    </select>
                  </label>
                  <label className="cc-form-field">
                    <span>Keluar</span>
                    <select
                      className="cc-select-input"
                      value={selectedClip.animation?.out || 'none'}
                      onChange={(e) =>
                        onUpdateAnimation(selectedClip.id, {
                          out: e.target.value as ClipOutAnimation,
                        })
                      }
                    >
                      <option value="none">Tidak Ada</option>
                      <option value="fade">Fade Out</option>
                    </select>
                  </label>
                </div>
                <div>
                  <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                    <span className="cc-prop-label">Durasi Animasi</span>
                    <span className="cc-prop-val">
                      {(selectedClip.animation?.duration ?? 0.4).toFixed(1)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    className="cc-slider"
                    style={{ width: '100%' }}
                    min={0.1}
                    max={1.5}
                    step={0.1}
                    value={selectedClip.animation?.duration ?? 0.4}
                    onChange={(e) =>
                      onUpdateAnimation(selectedClip.id, { duration: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
            )}

            {stickerClip && (
              <div className="cc-prop-group">
                <div className="cc-prop-row">
                  <span style={{ fontWeight: 600 }}>Stiker</span>
                  <span style={{ fontSize: 24, lineHeight: 1 }}>{stickerClip.glyph}</span>
                </div>
                <div>
                  <div className="cc-prop-row" style={{ marginBottom: 4 }}>
                    <span className="cc-prop-label">Ukuran</span>
                    <span className="cc-prop-val">{stickerClip.size}px</span>
                  </div>
                  <input
                    type="range"
                    className="cc-slider"
                    style={{ width: '100%' }}
                    min={48}
                    max={400}
                    value={stickerClip.size}
                    onChange={(e) =>
                      onUpdateSticker(selectedClip.id, { size: Number(e.target.value) })
                    }
                  />
                </div>
                <p className="cc-prop-hint">
                  Ganti stiker lewat panel Stiker di kiri; geser posisinya langsung di pratinjau.
                </p>
              </div>
            )}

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

        {effectiveTab === 'speed' && hasSpeedControl && (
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
