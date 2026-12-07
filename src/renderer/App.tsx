import { useCallback, useEffect, useMemo, useState } from 'react';
import { computeTimelineDuration } from '../core/exportPlan';
import {
  addAssetToTimeline,
  commitHistoryState,
  createHistoryState,
  createInitialProject,
  defaultClipTransform,
  deleteClip,
  redoHistory,
  undoHistory,
  updateClipAudio,
  updateClipSpeed,
  updateClipTransform,
} from '../core/timeline';
import type { MediaAsset, MediaKind, ProjectState, WorkspaceTab } from '../shared/types';
import { InspectorPanel } from './components/InspectorPanel';
import { MediaPanel } from './components/MediaPanel';
import { PreviewPlayer } from './components/PreviewPlayer';
import { TopBar } from './components/TopBar';

async function readWebFileAsAsset(file: File): Promise<MediaAsset> {
  const objectUrl = URL.createObjectURL(file);
  let kind: MediaKind = 'video';
  if (file.type.startsWith('image/')) kind = 'image';
  else if (file.type.startsWith('audio/')) kind = 'audio';

  let duration = 5;
  let width = 1920;
  let height = 1080;

  if (kind === 'video') {
    await new Promise<void>((resolve) => {
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.src = objectUrl;
      vid.onloadedmetadata = () => {
        duration = vid.duration || 5;
        width = vid.videoWidth || 1920;
        height = vid.videoHeight || 1080;
        resolve();
      };
      vid.onerror = () => resolve();
    });
  } else if (kind === 'audio') {
    await new Promise<void>((resolve) => {
      const aud = document.createElement('audio');
      aud.preload = 'metadata';
      aud.src = objectUrl;
      aud.onloadedmetadata = () => {
        duration = aud.duration || 5;
        resolve();
      };
      aud.onerror = () => resolve();
    });
  }

  return {
    id: `asset-${Math.random().toString(36).slice(2, 10)}`,
    name: file.name,
    path: file.name,
    mediaUrl: objectUrl,
    kind,
    duration,
    width,
    height,
    fps: 30,
    hasAudio: kind !== 'image',
    thumbnailUrl: kind === 'image' ? objectUrl : '',
    filmstripUrls: kind === 'image' ? [objectUrl] : [],
    waveform: [],
    fileSize: file.size,
  };
}

export default function App() {
  const [history, setHistory] = useState(() => createHistoryState(createInitialProject('Proyek CapCut 1')));
  const project = history.present;

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('media');
  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [importing, setImporting] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  const totalDuration = useMemo(() => computeTimelineDuration(project.clips), [project.clips]);

  const applyProjectChange = useCallback(
    (updater: (prev: ProjectState) => ProjectState, recordHistory = true) => {
      setHistory((curr) => {
        const next = updater(curr.present);
        return recordHistory
          ? commitHistoryState(curr, next)
          : { ...curr, present: next };
      });
    },
    []
  );

  // Playback animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setPlayhead((curr) => {
        const next = curr + dt;
        if (totalDuration > 0 && next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDuration]);

  useEffect(() => {
    const api = window.capcutApi;
    if (!api) return;
    void api.isWindowMaximized().then(setIsMaximized);
    return api.onMaximizeChange(setIsMaximized);
  }, []);

  const mergeImportedAssets = useCallback(
    (newAssets: MediaAsset[]) => {
      if (newAssets.length === 0) return;
      applyProjectChange((prev) => ({
        ...prev,
        mediaPool: [...prev.mediaPool, ...newAssets],
      }));
    },
    [applyProjectChange]
  );

  const handleOpenImportDialog = useCallback(async () => {
    if (!window.capcutApi) return;
    setImporting(true);
    try {
      const assets = await window.capcutApi.openMediaDialog();
      mergeImportedAssets(assets);
    } finally {
      setImporting(false);
    }
  }, [mergeImportedAssets]);

  const handleImportPaths = useCallback(
    async (paths: string[]) => {
      if (!window.capcutApi) return;
      setImporting(true);
      try {
        const assets = await window.capcutApi.importMediaPaths(paths);
        mergeImportedAssets(assets);
      } finally {
        setImporting(false);
      }
    },
    [mergeImportedAssets]
  );

  const handleImportWebFiles = useCallback(
    async (files: FileList) => {
      setImporting(true);
      try {
        const imported = await Promise.all([...files].map(readWebFileAsAsset));
        mergeImportedAssets(imported);
      } finally {
        setImporting(false);
      }
    },
    [mergeImportedAssets]
  );

  const handleAddToTimeline = useCallback(
    (asset: MediaAsset) => {
      let createdId = '';
      applyProjectChange((prev) => {
        const res = addAssetToTimeline(prev, asset);
        createdId = res.clipId;
        return res.project;
      });
      if (createdId) setSelectedClipId(createdId);
    },
    [applyProjectChange]
  );

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  const selectedAsset = useMemo(
    () => (selectedClip ? project.mediaPool.find((a) => a.id === selectedClip.assetId) || null : null),
    [project.mediaPool, selectedClip]
  );

  return (
    <div className="cc-shell">
      <TopBar
        projectName={project.name}
        onProjectNameChange={(name) => applyProjectChange((p) => ({ ...p, name }), false)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={() => setHistory(undoHistory)}
        onRedo={() => setHistory(redoHistory)}
        totalDuration={totalDuration}
        clipCount={project.clips.length}
        isMaximized={isMaximized}
        isElectron={Boolean(window.capcutApi?.isElectron)}
        onImportClick={() => void handleOpenImportDialog()}
        onSaveProject={() => void window.capcutApi?.saveProjectDialog(project)}
        onOpenProject={() => {
          void window.capcutApi?.openProjectDialog().then((res) => {
            if (!res.canceled && res.project) {
              setHistory(createHistoryState(res.project));
              setPlayhead(0);
              setSelectedClipId(null);
            }
          });
        }}
        onOpenExport={() => {}}
        onMinimize={() => void window.capcutApi?.minimizeWindow()}
        onMaximize={() => void window.capcutApi?.maximizeWindow()}
        onClose={() => void window.capcutApi?.closeWindow()}
      />

      <main className="cc-workspace">
        <MediaPanel
          activeTab={activeTab}
          mediaPool={project.mediaPool}
          importing={importing}
          onImportDialog={() => void handleOpenImportDialog()}
          onImportPaths={(p) => void handleImportPaths(p)}
          onImportWebFiles={(f) => void handleImportWebFiles(f)}
          onAddToTimeline={handleAddToTimeline}
        />

        <PreviewPlayer
          project={project}
          playhead={playhead}
          totalDuration={totalDuration}
          isPlaying={isPlaying}
          selectedClipId={selectedClipId}
          previewMuted={previewMuted}
          onTogglePlay={() => {
            if (!isPlaying && totalDuration > 0 && playhead >= totalDuration) {
              setPlayhead(0);
            }
            setIsPlaying((prev) => !prev);
          }}
          onSeek={(t) => setPlayhead(Math.max(0, t))}
          onSelectClip={setSelectedClipId}
          onAspectRatioChange={(aspectRatio) =>
            applyProjectChange((p) => ({ ...p, aspectRatio }))
          }
          onTogglePreviewMuted={() => setPreviewMuted((m) => !m)}
          onDragClipPosition={(clipId, x, y) =>
            applyProjectChange((p) => updateClipTransform(p, clipId, { x, y }), false)
          }
        />

        <InspectorPanel
          project={project}
          selectedClip={selectedClip}
          selectedAsset={selectedAsset}
          onUpdateTransform={(clipId, patch) =>
            applyProjectChange((p) => updateClipTransform(p, clipId, patch))
          }
          onResetTransform={(clipId) =>
            applyProjectChange((p) => updateClipTransform(p, clipId, defaultClipTransform()))
          }
          onUpdateAudio={(clipId, patch) =>
            applyProjectChange((p) => updateClipAudio(p, clipId, patch))
          }
          onUpdateSpeed={(clipId, speed) => {
            const clip = project.clips.find((c) => c.id === clipId);
            const asset = clip ? project.mediaPool.find((a) => a.id === clip.assetId) : undefined;
            applyProjectChange((p) =>
              updateClipSpeed(p, clipId, asset?.duration || 10, speed)
            );
          }}
          onDeleteClip={(clipId) => {
            applyProjectChange((p) => deleteClip(p, clipId));
            setSelectedClipId(null);
          }}
        />
      </main>

      <section className="cc-timeline-dock">
        <div className="cc-timeline-toolbar">
          <span style={{ color: '#9ca3af', fontSize: 11 }}>
            Timeline siap untuk {project.clips.length} klip (dock interaktif hadir di modul berikutnya)
          </span>
          <input
            type="range"
            className="cc-slider"
            style={{ width: 220 }}
            min={0}
            max={Math.max(1, totalDuration)}
            step={0.05}
            value={Math.min(playhead, Math.max(1, totalDuration))}
            onChange={(e) => setPlayhead(Number(e.target.value))}
          />
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: 12, overflowX: 'auto' }}>
          {project.clips.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedClipId(c.id)}
              style={{
                padding: '10px 14px',
                borderRadius: 6,
                background: selectedClipId === c.id ? '#17363e' : '#202229',
                border: selectedClipId === c.id ? '1px solid #00cae0' : '1px solid #2a2d36',
                fontSize: 11,
              }}
            >
              {c.name} ({c.duration.toFixed(1)}s)
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
