import {
  Maximize,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatTimecode } from '../../core/exportPlan';
import { computeClipAnimationState } from '../../core/timeline';
import type {
  AspectRatioPreset,
  MediaAsset,
  ProjectState,
  TimelineClip,
} from '../../shared/types';

interface PreviewPlayerProps {
  project: ProjectState;
  playhead: number;
  totalDuration: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  previewMuted: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSelectClip: (clipId: string) => void;
  onAspectRatioChange: (ratio: AspectRatioPreset) => void;
  onTogglePreviewMuted: () => void;
  onDragClipPosition: (clipId: string, xPct: number, yPct: number) => void;
}

const ASPECT_RATIOS: AspectRatioPreset[] = ['16:9', '9:16', '1:1', '4:3'];

function aspectNumeric(ratio: AspectRatioPreset): number {
  switch (ratio) {
    case '9:16':
      return 9 / 16;
    case '1:1':
      return 1;
    case '4:3':
      return 4 / 3;
    case '16:9':
    default:
      return 16 / 9;
  }
}

export function PreviewPlayer({
  project,
  playhead,
  totalDuration,
  isPlaying,
  selectedClipId,
  previewMuted,
  onTogglePlay,
  onSeek,
  onSelectClip,
  onAspectRatioChange,
  onTogglePreviewMuted,
  onDragClipPosition,
}: PreviewPlayerProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mediaRefs = useRef<Map<string, HTMLVideoElement | HTMLAudioElement>>(new Map());
  const [stageSize, setStageSize] = useState({ width: 640, height: 360 });
  const dragState = useRef<{
    clipId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const assetMap = useMemo(
    () => new Map<string, MediaAsset>(project.mediaPool.map((a) => [a.id, a])),
    [project.mediaPool]
  );

  const trackMap = useMemo(
    () => new Map(project.tracks.map((t) => [t.id, t])),
    [project.tracks]
  );

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const availW = Math.max(240, el.clientWidth - 28);
      const availH = Math.max(180, el.clientHeight - 28);
      const targetAspect = aspectNumeric(project.aspectRatio);
      let w = availW;
      let h = w / targetAspect;
      if (h > availH) {
        h = availH;
        w = h * targetAspect;
      }
      setStageSize({ width: Math.floor(w), height: Math.floor(h) });
    };
    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(el);
    return () => obs.disconnect();
  }, [project.aspectRatio]);

  // Synchronize video & audio elements to playhead and playing state
  useEffect(() => {
    for (const clip of project.clips) {
      if (clip.kind === 'image') continue;
      const el = mediaRefs.current.get(clip.id);
      if (!el) continue;

      const track = trackMap.get(clip.trackId);
      const isHidden = track?.hidden ?? false;
      const isTrackMuted = track?.muted ?? false;
      const isActive =
        playhead >= clip.startTime - 0.001 && playhead < clip.startTime + clip.duration - 0.001;

      if (!isActive || (clip.kind === 'video' && isHidden)) {
        if (!el.paused) el.pause();
        continue;
      }

      const expectedSourceTime = Math.max(
        0,
        (playhead - clip.startTime) * clip.speed + clip.sourceStart
      );

      el.playbackRate = Math.max(0.25, Math.min(4, clip.speed));
      const effectiveMuted = previewMuted || isTrackMuted || clip.audio.muted || clip.audio.volume === 0;
      el.muted = effectiveMuted;
      el.volume = Math.min(1, Math.max(0, clip.audio.volume / 100));

      const drift = Math.abs(el.currentTime - expectedSourceTime);
      const maxDrift = isPlaying ? 0.25 : 0.025;
      if (drift > maxDrift && Number.isFinite(expectedSourceTime)) {
        try {
          el.currentTime = expectedSourceTime;
        } catch {
          // Ignore seek before metadata ready
        }
      }

      if (isPlaying && el.paused) {
        void el.play().catch(() => {});
      } else if (!isPlaying && !el.paused) {
        el.pause();
      }
    }
  }, [playhead, isPlaying, previewMuted, project.clips, trackMap]);

  const orderedClips = useMemo(() => {
    const rank = (c: TimelineClip) => {
      const kind = trackMap.get(c.trackId)?.kind;
      if (kind === 'main') return 0;
      if (kind === 'overlay') return 1;
      return 2;
    };
    return [...project.clips].sort((a, b) => rank(a) - rank(b));
  }, [project.clips, trackMap]);

  const startPreviewDrag = (clip: TimelineClip, e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectClip(clip.id);
    dragState.current = {
      clipId: clip.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: clip.transform.x,
      origY: clip.transform.y,
    };

    const onMove = (ev: MouseEvent) => {
      if (!dragState.current) return;
      const dxPct = ((ev.clientX - dragState.current.startClientX) / stageSize.width) * 100;
      const dyPct = ((ev.clientY - dragState.current.startClientY) / stageSize.height) * 100;
      onDragClipPosition(
        dragState.current.clipId,
        Number((dragState.current.origX + dxPct).toFixed(1)),
        Number((dragState.current.origY + dyPct).toFixed(1))
      );
    };

    const onUp = () => {
      dragState.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const frameStep = 1 / Math.max(1, project.fps);
  const anyVisualActive = orderedClips.some((c) => {
    const track = trackMap.get(c.trackId);
    if (!track || track.hidden || c.kind === 'audio') return false;
    return playhead >= c.startTime - 0.001 && playhead < c.startTime + c.duration - 0.001;
  });

  return (
    <section className="cc-player-panel">
      <div className="cc-panel-header">
        <span className="cc-panel-title">Pemutar Pratinjau</span>
        <span style={{ fontSize: 11, color: '#9ca3af' }}>
          Rasio {project.aspectRatio} · {project.fps} FPS
        </span>
      </div>

      <div ref={stageRef} className="cc-player-stage">
        <div
          className="cc-canvas-frame"
          style={{ width: stageSize.width, height: stageSize.height }}
        >
          {orderedClips.map((clip) => {
            const track = trackMap.get(clip.trackId);
            if (!track) return null;

            const isActive =
              playhead >= clip.startTime - 0.001 && playhead < clip.startTime + clip.duration - 0.001;

            if (clip.kind === 'text' || clip.kind === 'sticker') {
              const overlayVisible = isActive && !track.hidden;
              const overlaySelected = selectedClipId === clip.id && overlayVisible;
              // Text and sticker sizes are stored at a 1080px-tall canvas baseline.
              const canvasScale = stageSize.height / 1080;
              const anim = computeClipAnimationState(clip, playhead);
              const combinedScale = clip.transform.scale * anim.scaleFactor;
              const combinedOpacity = (clip.transform.opacity / 100) * anim.opacityFactor;

              return (
                <div
                  key={clip.id}
                  className={`cc-stage-layer ${overlayVisible ? 'interactive' : ''}`}
                  style={{
                    display: overlayVisible ? 'grid' : 'none',
                    opacity: combinedOpacity,
                  }}
                  onMouseDown={(e) => startPreviewDrag(clip, e)}
                >
                  <div
                    className="cc-stage-overlay-pos"
                    style={{ transform: `translate(${clip.transform.x}%, ${clip.transform.y}%)` }}
                  >
                    {clip.kind === 'text' && clip.text ? (
                      <div
                        className={`cc-stage-text ${overlaySelected ? 'selected' : ''}`}
                        style={{
                          fontSize: Math.max(8, clip.text.fontSize * canvasScale),
                          fontFamily: clip.text.fontFamily || "'Inter', 'Segoe UI', system-ui, sans-serif",
                          color: clip.text.color,
                          fontWeight: clip.text.bold ? 700 : 400,
                          fontStyle: clip.text.italic ? 'italic' : 'normal',
                          textAlign: clip.text.align,
                          backgroundColor:
                            clip.text.backgroundColor === 'transparent'
                              ? 'transparent'
                              : clip.text.backgroundColor,
                          WebkitTextStroke:
                            (clip.text.outlineWidth ?? 0) > 0
                              ? `${Math.max(1, (clip.text.outlineWidth ?? 0) * canvasScale * 2)}px ${
                                  clip.text.outlineColor || '#000000'
                                }`
                              : undefined,
                          paintOrder: 'stroke fill',
                          textShadow: clip.text.shadow ? '0 3px 10px rgba(0,0,0,0.85)' : undefined,
                          transform: `scale(${combinedScale}) rotate(${clip.transform.rotation}deg)`,
                        }}
                      >
                        {clip.text.content}
                      </div>
                    ) : clip.sticker ? (
                      <div
                        className={`cc-stage-sticker ${overlaySelected ? 'selected' : ''}`}
                        style={{
                          fontSize: Math.max(12, clip.sticker.size * canvasScale),
                          transform: `scale(${combinedScale}) rotate(${clip.transform.rotation}deg)`,
                        }}
                      >
                        {clip.sticker.glyph}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            }

            const asset = assetMap.get(clip.assetId);
            if (!asset) return null;

            const visible = isActive && !track.hidden && clip.kind !== 'audio';

            if (clip.kind === 'audio') {
              return (
                <audio
                  key={clip.id}
                  ref={(node) => {
                    if (node) mediaRefs.current.set(clip.id, node);
                    else mediaRefs.current.delete(clip.id);
                  }}
                  src={asset.mediaUrl}
                  preload="auto"
                />
              );
            }

            const transformStyle = `translate(${clip.transform.x}%, ${clip.transform.y}%) scale(${clip.transform.scale}) rotate(${clip.transform.rotation}deg)`;

            return (
              <div
                key={clip.id}
                className={`cc-stage-layer ${visible ? 'interactive' : ''}`}
                style={{
                  display: visible ? 'grid' : 'none',
                  opacity: clip.transform.opacity / 100,
                }}
                onMouseDown={(e) => startPreviewDrag(clip, e)}
              >
                {clip.kind === 'image' ? (
                  <img
                    src={asset.mediaUrl}
                    alt={clip.name}
                    draggable={false}
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                      transform: transformStyle,
                    }}
                  />
                ) : (
                  <video
                    ref={(node) => {
                      if (node) mediaRefs.current.set(clip.id, node);
                      else mediaRefs.current.delete(clip.id);
                    }}
                    src={asset.mediaUrl}
                    preload="auto"
                    playsInline
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                      transform: transformStyle,
                    }}
                  />
                )}
                {selectedClipId === clip.id && visible && <div className="cc-stage-selection-box" />}
              </div>
            );
          })}

          {!anyVisualActive && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                placeItems: 'center',
                color: '#9ca3af',
                fontSize: 12,
                textAlign: 'center',
                padding: 16,
              }}
            >
              {project.clips.length === 0
                ? 'Impor media lalu klik + untuk mulai mengedit'
                : 'Tidak ada klip visual di posisi playhead'}
            </div>
          )}
        </div>
      </div>

      <div className="cc-player-controls">
        <div className="cc-timecode">
          <span style={{ color: '#00cae0' }}>{formatTimecode(playhead, project.fps)}</span>
          <span style={{ color: '#6b7280' }}> / {formatTimecode(totalDuration, project.fps)}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="cc-btn-ghost"
            onClick={() => onSeek(0)}
            title="Kembali ke awal"
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            className="cc-btn-ghost"
            onClick={() => onSeek(Math.max(0, playhead - frameStep))}
            title="Mundur 1 frame"
          >
            <SkipBack size={14} />
          </button>
          <button
            type="button"
            className="cc-play-btn"
            onClick={onTogglePlay}
            title="Putar / Jeda (Space)"
          >
            {isPlaying ? <Pause size={15} /> : <Play size={15} style={{ marginLeft: 2 }} />}
          </button>
          <button
            type="button"
            className="cc-btn-ghost"
            onClick={() => onSeek(Math.min(totalDuration, playhead + frameStep))}
            title="Maju 1 frame"
          >
            <SkipForward size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <select
            aria-label="Rasio Aspek"
            value={project.aspectRatio}
            onChange={(e) => onAspectRatioChange(e.target.value as AspectRatioPreset)}
            style={{
              background: '#202229',
              border: '1px solid #2a2d36',
              borderRadius: 5,
              padding: '3px 7px',
              fontSize: 11,
              outline: 'none',
            }}
          >
            {ASPECT_RATIOS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="cc-btn-ghost"
            onClick={onTogglePreviewMuted}
            title={previewMuted ? 'Nyalakan suara pratinjau' : 'Bisukan pratinjau'}
          >
            {previewMuted ? <VolumeX size={14} color="#ef4444" /> : <Volume2 size={14} />}
          </button>

          <button
            type="button"
            className="cc-btn-ghost"
            onClick={() => {
              if (stageRef.current?.requestFullscreen) {
                if (document.fullscreenElement) void document.exitFullscreen();
                else void stageRef.current.requestFullscreen();
              }
            }}
            title="Layar penuh pratinjau"
          >
            <Maximize size={13} />
          </button>
        </div>
      </div>
    </section>
  );
}
