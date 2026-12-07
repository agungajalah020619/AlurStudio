import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Eye,
  EyeOff,
  Film,
  Layers,
  Lock,
  Magnet,
  Maximize2,
  Music,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { formatDurationShort } from '../../core/exportPlan';
import {
  findTargetClipAtPlayhead,
  moveClip,
  snapTimeToTargets,
  trimClipEnd,
  trimClipStart,
} from '../../core/timeline';
import type { MediaAsset, ProjectState, TimelineClip, TimelineTrack } from '../../shared/types';

interface TimelineDockProps {
  project: ProjectState;
  playhead: number;
  totalDuration: number;
  selectedClipId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSeek: (time: number) => void;
  onSelectClip: (clipId: string | null) => void;
  onSplitAtPlayhead: () => void;
  onTrimHeadToPlayhead: () => void;
  onTrimTailToPlayhead: () => void;
  onDeleteSelected: () => void;
  onToggleTrackFlag: (trackId: string, flag: 'muted' | 'hidden' | 'locked') => void;
  onDropAssetOnTrack: (assetId: string, trackId: string, startTime: number) => void;
  onTransientProject: (next: ProjectState) => void;
  onCommitProject: (before: ProjectState, after: ProjectState) => void;
}

function trackHeight(kind: TimelineTrack['kind']): number {
  if (kind === 'main') return 64;
  if (kind === 'overlay') return 54;
  return 52;
}

function tickStepForZoom(pxPerSec: number): { major: number; minor: number } {
  if (pxPerSec >= 130) return { major: 1, minor: 0.25 };
  if (pxPerSec >= 65) return { major: 2, minor: 0.5 };
  if (pxPerSec >= 35) return { major: 5, minor: 1 };
  return { major: 10, minor: 2 };
}

export function TimelineDock({
  project,
  playhead,
  totalDuration,
  selectedClipId,
  canUndo,
  canRedo,
  snapEnabled,
  onToggleSnap,
  onUndo,
  onRedo,
  onSeek,
  onSelectClip,
  onSplitAtPlayhead,
  onTrimHeadToPlayhead,
  onTrimTailToPlayhead,
  onDeleteSelected,
  onToggleTrackFlag,
  onDropAssetOnTrack,
  onTransientProject,
  onCommitProject,
}: TimelineDockProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [pxPerSec, setPxPerSec] = useState(55);
  const [snapGuideTime, setSnapGuideTime] = useState<number | null>(null);
  const [dropHoverTrackId, setDropHoverTrackId] = useState<string | null>(null);
  const [dragHint, setDragHint] = useState<string | null>(null);

  const assetMap = useMemo(
    () => new Map<string, MediaAsset>(project.mediaPool.map((a) => [a.id, a])),
    [project.mediaPool]
  );

  const timelineSeconds = Math.max(30, Math.ceil(totalDuration + 10));
  const timelineWidthPx = Math.max(960, Math.round(timelineSeconds * pxPerSec));
  const { major: majorStep, minor: minorStep } = tickStepForZoom(pxPerSec);

  const activeClipAtPlayhead = useMemo(
    () => findTargetClipAtPlayhead(project, selectedClipId, playhead),
    [project, selectedClipId, playhead]
  );

  const collectSnapTargets = (excludeClipId: string): number[] => {
    const points = new Set<number>([0, playhead]);
    for (const c of project.clips) {
      if (c.id === excludeClipId) continue;
      points.add(c.startTime);
      points.add(c.startTime + c.duration);
    }
    return [...points];
  };

  const clientXToTimelineTime = (clientX: number): number => {
    const scroller = scrollRef.current;
    if (!scroller) return 0;
    const rect = scroller.getBoundingClientRect();
    const xInside = clientX - rect.left + scroller.scrollLeft;
    return Math.max(0, xInside / pxPerSec);
  };

  const handleRulerScrub = (e: React.MouseEvent) => {
    e.preventDefault();
    onSeek(clientXToTimelineTime(e.clientX));

    const onMove = (ev: MouseEvent) => {
      onSeek(clientXToTimelineTime(ev.clientX));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startClipDrag = (clip: TimelineClip, e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectClip(clip.id);

    const beforeProject = project;
    let latestProject = project;
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origStart = clip.startTime;
    const snapTargets = collectSnapTargets(clip.id);
    const thresholdSec = 10 / pxPerSec;

    const findTrackByPoint = (clientX: number, clientY: number): string | undefined => {
      const elements = document.elementsFromPoint(clientX, clientY);
      const laneEl = elements.find((el) => el instanceof HTMLElement && el.dataset.trackId);
      return laneEl instanceof HTMLElement ? laneEl.dataset.trackId : undefined;
    };

    const onMove = (ev: MouseEvent) => {
      const dt = (ev.clientX - startClientX) / pxPerSec;
      let nextStart = Math.max(0, origStart + dt);

      if (snapEnabled) {
        const startSnap = snapTimeToTargets(nextStart, snapTargets, thresholdSec);
        const endSnap = snapTimeToTargets(nextStart + clip.duration, snapTargets, thresholdSec);
        if (startSnap.snapLine !== null) {
          nextStart = startSnap.snapped;
          setSnapGuideTime(startSnap.snapLine);
        } else if (endSnap.snapLine !== null) {
          nextStart = Math.max(0, endSnap.snapped - clip.duration);
          setSnapGuideTime(endSnap.snapLine);
        } else {
          setSnapGuideTime(null);
        }
      }

      const hoveredTrackId =
        Math.abs(ev.clientY - startClientY) > 20 ? findTrackByPoint(ev.clientX, ev.clientY) : undefined;
      latestProject = moveClip(beforeProject, clip.id, nextStart, hoveredTrackId);
      const updated = latestProject.clips.find((c) => c.id === clip.id);
      if (updated) {
        setDragHint(`${formatDurationShort(updated.startTime)} (${updated.duration.toFixed(1)}s)`);
      }
      onTransientProject(latestProject);
    };

    const onUp = () => {
      setSnapGuideTime(null);
      setDragHint(null);
      if (latestProject !== beforeProject) {
        onCommitProject(beforeProject, latestProject);
      }
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startClipTrim = (clip: TimelineClip, edge: 'left' | 'right', e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectClip(clip.id);

    const beforeProject = project;
    let latestProject = project;
    const startClientX = e.clientX;
    const origStart = clip.startTime;
    const origEnd = clip.startTime + clip.duration;
    const assetDuration = assetMap.get(clip.assetId)?.duration || clip.duration;
    const snapTargets = collectSnapTargets(clip.id);
    const thresholdSec = 10 / pxPerSec;

    const onMove = (ev: MouseEvent) => {
      const dt = (ev.clientX - startClientX) / pxPerSec;
      if (edge === 'left') {
        let desiredStart = Math.max(0, origStart + dt);
        if (snapEnabled) {
          const snap = snapTimeToTargets(desiredStart, snapTargets, thresholdSec);
          desiredStart = snap.snapped;
          setSnapGuideTime(snap.snapLine);
        }
        latestProject = trimClipStart(beforeProject, clip.id, assetDuration, desiredStart);
      } else {
        let desiredEnd = Math.max(0, origEnd + dt);
        if (snapEnabled) {
          const snap = snapTimeToTargets(desiredEnd, snapTargets, thresholdSec);
          desiredEnd = snap.snapped;
          setSnapGuideTime(snap.snapLine);
        }
        latestProject = trimClipEnd(beforeProject, clip.id, assetDuration, desiredEnd);
      }
      const updated = latestProject.clips.find((c) => c.id === clip.id);
      if (updated) {
        setDragHint(`Durasi: ${updated.duration.toFixed(1)}s`);
      }
      onTransientProject(latestProject);
    };

    const onUp = () => {
      setSnapGuideTime(null);
      setDragHint(null);
      if (latestProject !== beforeProject) {
        onCommitProject(beforeProject, latestProject);
      }
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleFitTimeline = () => {
    const scroller = scrollRef.current;
    if (!scroller || totalDuration <= 0.5) {
      setPxPerSec(55);
      return;
    }
    const targetPxPerSec = Math.max(18, Math.min(200, (scroller.clientWidth - 40) / totalDuration));
    setPxPerSec(Math.round(targetPxPerSec));
  };

  const rulerTicks = useMemo(() => {
    const ticks: Array<{ time: number; major: boolean }> = [];
    const steps = Math.ceil(timelineSeconds / minorStep);
    for (let i = 0; i <= steps; i++) {
      const t = Number((i * minorStep).toFixed(3));
      const isMajor = Math.abs(t % majorStep) < 0.005;
      ticks.push({ time: t, major: isMajor });
    }
    return ticks;
  }, [timelineSeconds, minorStep, majorStep]);

  return (
    <section className="cc-timeline-dock">
      <div className="cc-timeline-toolbar">
        <div className="cc-tool-group">
          <button
            type="button"
            className="cc-tool-btn"
            onClick={onUndo}
            disabled={!canUndo}
            title="Urungkan (Ctrl+Z)"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="cc-tool-btn"
            onClick={onRedo}
            disabled={!canRedo}
            title="Ulangi (Ctrl+Y)"
          >
            <Redo2 size={14} />
          </button>

          <span style={{ width: 1, height: 16, background: '#2a2d36', margin: '0 4px' }} />

          <button
            type="button"
            className="cc-tool-btn"
            onClick={onSplitAtPlayhead}
            disabled={!activeClipAtPlayhead}
            title="Potong di Playhead (Ctrl+B)"
          >
            <Scissors size={14} /> Potong
          </button>
          <button
            type="button"
            className="cc-tool-btn"
            onClick={onTrimHeadToPlayhead}
            disabled={!activeClipAtPlayhead}
            title="Potong Bagian Kiri"
          >
            <ArrowLeftToLine size={14} />
          </button>
          <button
            type="button"
            className="cc-tool-btn"
            onClick={onTrimTailToPlayhead}
            disabled={!activeClipAtPlayhead}
            title="Potong Bagian Kanan"
          >
            <ArrowRightToLine size={14} />
          </button>
          <button
            type="button"
            className="cc-tool-btn"
            onClick={onDeleteSelected}
            disabled={!selectedClipId}
            title="Hapus Klip (Delete)"
            style={{ color: selectedClipId ? '#f87171' : undefined }}
          >
            <Trash2 size={14} /> Hapus
          </button>

          {dragHint && (
            <span
              style={{
                marginLeft: 10,
                padding: '2px 8px',
                borderRadius: 4,
                background: 'rgba(0, 202, 224, 0.16)',
                color: '#00cae0',
                fontSize: 11,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {dragHint}
            </span>
          )}
        </div>

        <div className="cc-tool-group">
          <button
            type="button"
            className={`cc-tool-btn ${snapEnabled ? 'active' : ''}`}
            onClick={onToggleSnap}
            title="Tempel Magnetik (Snap)"
          >
            <Magnet size={14} /> Magnet
          </button>

          <span style={{ width: 1, height: 16, background: '#2a2d36', margin: '0 4px' }} />

          <button
            type="button"
            className="cc-tool-btn"
            onClick={() => setPxPerSec((z) => Math.max(15, z - 15))}
            title="Perkecil Timeline"
          >
            <ZoomOut size={14} />
          </button>
          <input
            aria-label="Zoom Timeline"
            type="range"
            className="cc-slider"
            style={{ width: 100 }}
            min={15}
            max={220}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
          />
          <button
            type="button"
            className="cc-tool-btn"
            onClick={() => setPxPerSec((z) => Math.min(220, z + 15))}
            title="Perbesar Timeline"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="cc-tool-btn"
            onClick={handleFitTimeline}
            title="Sesuaikan Panjang Timeline"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>

      <div className="cc-timeline-body">
        <div className="cc-track-headers">
          <div className="cc-ruler-corner">
            <span>Track</span>
            <span>{Math.round(pxPerSec)} px/d</span>
          </div>
          {project.tracks.map((track) => {
            const TrackIcon =
              track.kind === 'main' ? Film : track.kind === 'overlay' ? Layers : Music;
            return (
              <div
                key={track.id}
                className="cc-track-header-row"
                style={{ height: trackHeight(track.kind) }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <TrackIcon size={13} color={track.kind === 'main' ? '#00cae0' : '#9ca3af'} />
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: track.kind === 'main' ? 600 : 500,
                      color: track.kind === 'main' ? '#f3f4f6' : '#d1d5db',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {track.label}
                  </span>
                </div>

                <div className="cc-track-controls">
                  <button
                    type="button"
                    className={`cc-icon-mini ${track.locked ? 'active-warn' : ''}`}
                    onClick={() => onToggleTrackFlag(track.id, 'locked')}
                    title={track.locked ? 'Buka kunci track' : 'Kunci track'}
                  >
                    {track.locked ? <Lock size={12} /> : <Unlock size={12} />}
                  </button>
                  {track.kind !== 'audio' && (
                    <button
                      type="button"
                      className={`cc-icon-mini ${track.hidden ? 'active-warn' : ''}`}
                      onClick={() => onToggleTrackFlag(track.id, 'hidden')}
                      title={track.hidden ? 'Tampilkan track' : 'Sembunyikan track'}
                    >
                      {track.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                  )}
                  <button
                    type="button"
                    className={`cc-icon-mini ${track.muted ? 'active-warn' : ''}`}
                    onClick={() => onToggleTrackFlag(track.id, 'muted')}
                    title={track.muted ? 'Bunyikan track' : 'Bisukan track'}
                  >
                    {track.muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div
          ref={scrollRef}
          className="cc-timeline-scroll"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onSelectClip(null);
            }
          }}
        >
          <div style={{ width: timelineWidthPx, position: 'relative' }}>
            <div className="cc-ruler" onMouseDown={handleRulerScrub}>
              {rulerTicks.map((tick) => (
                <div
                  key={tick.time}
                  className="cc-ruler-tick"
                  style={{
                    left: tick.time * pxPerSec,
                    height: tick.major ? 14 : 6,
                  }}
                >
                  {tick.major && (
                    <span className="cc-ruler-tick-label">{formatDurationShort(tick.time)}</span>
                  )}
                </div>
              ))}
            </div>

            {project.tracks.map((track) => {
              const laneClips = project.clips.filter((c) => c.trackId === track.id);
              const height = trackHeight(track.kind);

              return (
                <div
                  key={track.id}
                  data-track-id={track.id}
                  className={`cc-track-lane ${track.kind} ${dropHoverTrackId === track.id ? 'drop-hover' : ''}`}
                  style={{ height, opacity: track.hidden ? 0.45 : 1 }}
                  onClick={() => onSelectClip(null)}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes('application/capcut-asset')) {
                      e.preventDefault();
                      setDropHoverTrackId(track.id);
                    }
                  }}
                  onDragLeave={() => setDropHoverTrackId(null)}
                  onDrop={(e) => {
                    setDropHoverTrackId(null);
                    const assetId = e.dataTransfer.getData('application/capcut-asset');
                    if (!assetId) return;
                    e.preventDefault();
                    const dropTime = clientXToTimelineTime(e.clientX);
                    onDropAssetOnTrack(assetId, track.id, dropTime);
                  }}
                >
                  {laneClips.map((clip) => {
                    const asset = assetMap.get(clip.assetId);
                    const widthPx = Math.max(18, clip.duration * pxPerSec);
                    const leftPx = clip.startTime * pxPerSec;
                    const isSelected = selectedClipId === clip.id;
                    const filmTiles = Math.max(1, Math.ceil(widthPx / 56));
                    const stripUrls = asset?.filmstripUrls || [];
                    const isTextClip = clip.kind === 'text';
                    const isStickerClip = clip.kind === 'sticker';

                    return (
                      <div
                        key={clip.id}
                        className={`cc-clip ${clip.kind === 'audio' ? 'audio' : ''} ${
                          isTextClip ? 'text' : ''
                        } ${isStickerClip ? 'sticker' : ''} ${isSelected ? 'selected' : ''}`}
                        style={{ left: leftPx, width: widthPx }}
                        onMouseDown={(e) => startClipDrag(clip, e)}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectClip(clip.id);
                        }}
                      >
                        {clip.kind !== 'audio' && stripUrls.length > 0 && (
                          <div className="cc-clip-filmstrip">
                            {Array.from({ length: filmTiles }).map((_, tileIdx) => {
                              const src = stripUrls[tileIdx % stripUrls.length];
                              return <img key={tileIdx} src={src} alt="" draggable={false} />;
                            })}
                          </div>
                        )}

                        {clip.kind === 'audio' && asset && asset.waveform.length > 0 && (
                          <div className="cc-clip-waveform">
                            {asset.waveform.slice(0, 72).map((peak, barIdx) => (
                              <span
                                key={barIdx}
                                className="cc-clip-waveform-bar"
                                style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                              />
                            ))}
                          </div>
                        )}

                        <div className="cc-clip-overlay-info">
                          <span className="cc-clip-title">
                            {isStickerClip
                              ? `${clip.sticker?.glyph || ''} ${clip.name}`
                              : isTextClip
                                ? clip.text?.content || clip.name
                                : clip.name}
                          </span>
                          <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                            {Math.abs(clip.speed - 1) > 0.05 && (
                              <span className="cc-clip-badge">{clip.speed.toFixed(1)}x</span>
                            )}
                            {clip.audio.muted && <VolumeX size={10} color="#fca5a5" />}
                          </div>
                        </div>

                        <div
                          className="cc-trim-handle left"
                          title="Geser untuk potong awal"
                          onMouseDown={(e) => startClipTrim(clip, 'left', e)}
                        />
                        <div
                          className="cc-trim-handle right"
                          title="Geser untuk potong akhir"
                          onMouseDown={(e) => startClipTrim(clip, 'right', e)}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {snapGuideTime !== null && (
              <div className="cc-snap-guide" style={{ left: snapGuideTime * pxPerSec }} />
            )}

            <div className="cc-playhead" style={{ left: playhead * pxPerSec }}>
              <div className="cc-playhead-cap" onMouseDown={handleRulerScrub} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
