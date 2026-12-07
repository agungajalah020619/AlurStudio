import { useCallback, useEffect, useMemo, useState } from 'react';
import { computeTimelineDuration } from '../core/exportPlan';
import {
  addAssetToTimeline,
  commitHistoryState,
  createHistoryState,
  createInitialProject,
  defaultClipTransform,
  deleteClip,
  findTargetClipAtPlayhead,
  redoHistory,
  splitClipAtTime,
  toggleTrackFlag,
  trimClipHeadToPlayhead,
  trimClipTailToPlayhead,
  undoHistory,
  updateClipAudio,
  updateClipSpeed,
  updateClipTransform,
} from '../core/timeline';
import type { MediaAsset, MediaKind, ProjectState, WorkspaceTab } from '../shared/types';
import { InspectorPanel } from './components/InspectorPanel';
import { MediaPanel } from './components/MediaPanel';
import { PreviewPlayer } from './components/PreviewPlayer';
import { TimelineDock } from './components/TimelineDock';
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
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [importing, setImporting] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  const totalDuration = useMemo(() => computeTimelineDuration(project.clips), [project.clips]);

  const applyProjectChange = useCallback(
    (updater: (prev: ProjectState) => ProjectState, recordHistory = true) => {
      setHistory((curr) => {
        const next = updater(curr.present);
        return recordHistory ? commitHistoryState(curr, next) : { ...curr, present: next };
      });
    },
    []
  );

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
    (asset: MediaAsset, trackId?: string, startTime?: number) => {
      let createdId = '';
      applyProjectChange((prev) => {
        const res = addAssetToTimeline(prev, asset, { trackId, startTime });
        createdId = res.clipId;
        return res.project;
      });
      if (createdId) setSelectedClipId(createdId);
    },
    [applyProjectChange]
  );

  const handleSplitAtPlayhead = useCallback(() => {
    const target = findTargetClipAtPlayhead(project, selectedClipId, playhead);
    if (!target) return;
    let nextRightId: string | null = null;
    applyProjectChange((prev) => {
      const res = splitClipAtTime(prev, target.id, playhead);
      nextRightId = res.rightClipId;
      return res.project;
    });
    if (nextRightId) setSelectedClipId(nextRightId);
  }, [applyProjectChange, playhead, project, selectedClipId]);

  const handleTrimHeadToPlayhead = useCallback(() => {
    const target = findTargetClipAtPlayhead(project, selectedClipId, playhead);
    if (!target) return;
    const asset = project.mediaPool.find((a) => a.id === target.assetId);
    applyProjectChange((prev) =>
      trimClipHeadToPlayhead(prev, target.id, asset?.duration || target.duration, playhead)
    );
  }, [applyProjectChange, playhead, project, selectedClipId]);

  const handleTrimTailToPlayhead = useCallback(() => {
    const target = findTargetClipAtPlayhead(project, selectedClipId, playhead);
    if (!target) return;
    const asset = project.mediaPool.find((a) => a.id === target.assetId);
    applyProjectChange((prev) =>
      trimClipTailToPlayhead(prev, target.id, asset?.duration || target.duration, playhead)
    );
  }, [applyProjectChange, playhead, project, selectedClipId]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedClipId) return;
    applyProjectChange((prev) => deleteClip(prev, selectedClipId));
    setSelectedClipId(null);
  }, [applyProjectChange, selectedClipId]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!isPlaying && totalDuration > 0 && playhead >= totalDuration) {
          setPlayhead(0);
        }
        setIsPlaying((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        setHistory(undoHistory);
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        setHistory(redoHistory);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlayhead((p) => Math.max(0, p - 1 / Math.max(1, project.fps)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlayhead((p) => Math.min(totalDuration, p + 1 / Math.max(1, project.fps)));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleDeleteSelected,
    handleSplitAtPlayhead,
    isPlaying,
    playhead,
    project.fps,
    totalDuration,
  ]);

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
          onAddToTimeline={(asset) => handleAddToTimeline(asset)}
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
          onDeleteClip={handleDeleteSelected}
        />
      </main>

      <TimelineDock
        project={project}
        playhead={playhead}
        totalDuration={totalDuration}
        selectedClipId={selectedClipId}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        snapEnabled={snapEnabled}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        onUndo={() => setHistory(undoHistory)}
        onRedo={() => setHistory(redoHistory)}
        onSeek={(t) => setPlayhead(Math.max(0, t))}
        onSelectClip={setSelectedClipId}
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onTrimHeadToPlayhead={handleTrimHeadToPlayhead}
        onTrimTailToPlayhead={handleTrimTailToPlayhead}
        onDeleteSelected={handleDeleteSelected}
        onToggleTrackFlag={(trackId, flag) =>
          applyProjectChange((p) => toggleTrackFlag(p, trackId, flag))
        }
        onDropAssetOnTrack={(assetId, trackId, startTime) => {
          const asset = project.mediaPool.find((a) => a.id === assetId);
          if (asset) handleAddToTimeline(asset, trackId, startTime);
        }}
        onTransientProject={(next) => setHistory((curr) => ({ ...curr, present: next }))}
        onCommitProject={(before, after) =>
          setHistory((curr) => commitHistoryState({ ...curr, present: before }, after))
        }
      />
    </div>
  );
}
