import type {
  ClipAnimation,
  ClipAudioSettings,
  ClipTransform,
  MediaAsset,
  ProjectState,
  StickerClipData,
  TextClipStyle,
  TimelineClip,
  TimelineTrack,
} from '../shared/types';
import type { SrtCue } from './srt';

export const MIN_CLIP_DURATION = 0.2;
export const DEFAULT_TEXT_CLIP_DURATION = 5;
export const DEFAULT_STICKER_CLIP_DURATION = 5;

export function createClipId(): string {
  return `clip-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultTracks(): TimelineTrack[] {
  return [
    { id: 'track-overlay', kind: 'overlay', label: 'Overlay', muted: false, hidden: false, locked: false },
    { id: 'track-main', kind: 'main', label: 'Video Utama', muted: false, hidden: false, locked: false },
    { id: 'track-audio', kind: 'audio', label: 'Audio', muted: false, hidden: false, locked: false },
  ];
}

export function createInitialProject(name = 'Proyek Baru'): ProjectState {
  return {
    id: `proj-${Math.random().toString(36).slice(2, 10)}`,
    name,
    aspectRatio: '16:9',
    fps: 30,
    tracks: createDefaultTracks(),
    clips: [],
    mediaPool: [],
  };
}

export function defaultClipTransform(): ClipTransform {
  return { scale: 1, x: 0, y: 0, rotation: 0, opacity: 100 };
}

export function defaultClipAudio(): ClipAudioSettings {
  return { volume: 100, muted: false, fadeIn: 0, fadeOut: 0 };
}

export function pickDefaultTrackForAsset(project: ProjectState, asset: MediaAsset): TimelineTrack {
  return pickDefaultTrackForKind(project, asset.kind);
}

export function pickDefaultTrackForKind(
  project: ProjectState,
  kind: TimelineClip['kind']
): TimelineTrack {
  if (kind === 'audio') {
    return project.tracks.find((t) => t.kind === 'audio') || project.tracks[0];
  }
  if (kind === 'text' || kind === 'sticker') {
    return project.tracks.find((t) => t.kind === 'overlay') || project.tracks[0];
  }
  return project.tracks.find((t) => t.kind === 'main') || project.tracks[0];
}

/** Clips without a real media source (images, text, stickers) can stretch freely on the timeline. */
function hasFiniteSource(kind: TimelineClip['kind']): boolean {
  return kind === 'video' || kind === 'audio';
}

export function getTrackEndTime(clips: TimelineClip[], trackId: string): number {
  return clips
    .filter((c) => c.trackId === trackId)
    .reduce((max, c) => Math.max(max, c.startTime + c.duration), 0);
}

export function isTrackCompatibleWithClip(track: TimelineTrack, kind: TimelineClip['kind']): boolean {
  if (track.kind === 'audio') return kind === 'audio';
  return kind === 'video' || kind === 'image' || kind === 'text' || kind === 'sticker';
}

export function addAssetToTimeline(
  project: ProjectState,
  asset: MediaAsset,
  options?: { trackId?: string; startTime?: number; clipId?: string }
): { project: ProjectState; clipId: string } {
  const chosenTrack =
    (options?.trackId ? project.tracks.find((t) => t.id === options.trackId) : undefined) ||
    pickDefaultTrackForAsset(project, asset);

  const track = isTrackCompatibleWithClip(chosenTrack, asset.kind)
    ? chosenTrack
    : pickDefaultTrackForAsset(project, asset);

  const startTime =
    options?.startTime !== undefined
      ? Math.max(0, options.startTime)
      : getTrackEndTime(project.clips, track.id);

  const nonOverlappingStart = resolveNonOverlappingStart(
    project.clips.filter((c) => c.trackId === track.id),
    startTime,
    asset.duration
  );

  const newClip: TimelineClip = {
    id: options?.clipId || createClipId(),
    assetId: asset.id,
    trackId: track.id,
    kind: asset.kind,
    name: asset.name,
    startTime: roundTime(nonOverlappingStart),
    duration: roundTime(Math.max(MIN_CLIP_DURATION, asset.duration)),
    sourceStart: 0,
    speed: 1,
    transform: defaultClipTransform(),
    audio: defaultClipAudio(),
  };

  return {
    clipId: newClip.id,
    project: {
      ...project,
      clips: [...project.clips, newClip],
    },
  };
}

export function defaultTextClipStyle(): TextClipStyle {
  return {
    content: 'Teks Anda',
    fontSize: 64,
    fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    color: '#ffffff',
    bold: true,
    italic: false,
    align: 'center',
    backgroundColor: 'transparent',
    outlineColor: '#000000',
    outlineWidth: 0,
    shadow: false,
  };
}

export function defaultClipAnimation(): ClipAnimation {
  return { in: 'none', out: 'none', duration: 0.4 };
}

export function defaultStickerClipData(glyph: string): StickerClipData {
  return { glyph, size: 160 };
}

export interface OverlayClipOptions {
  trackId?: string;
  startTime?: number;
  clipId?: string;
  text?: Partial<TextClipStyle>;
}

export function addTextClipToTimeline(
  project: ProjectState,
  options: OverlayClipOptions = {}
): { project: ProjectState; clipId: string } {
  return addOverlayClip(project, 'text', options);
}

export function addStickerClipToTimeline(
  project: ProjectState,
  glyph: string,
  options: Omit<OverlayClipOptions, 'text'> = {}
): { project: ProjectState; clipId: string } {
  return addOverlayClip(project, 'sticker', { ...options, stickerGlyph: glyph });
}

function addOverlayClip(
  project: ProjectState,
  kind: 'text' | 'sticker',
  options: OverlayClipOptions & { stickerGlyph?: string }
): { project: ProjectState; clipId: string } {
  const chosenTrack =
    (options.trackId ? project.tracks.find((t) => t.id === options.trackId) : undefined) ||
    pickDefaultTrackForKind(project, kind);

  const track = isTrackCompatibleWithClip(chosenTrack, kind)
    ? chosenTrack
    : pickDefaultTrackForKind(project, kind);

  const duration =
    kind === 'text' ? DEFAULT_TEXT_CLIP_DURATION : DEFAULT_STICKER_CLIP_DURATION;
  const startTime =
    options.startTime !== undefined
      ? Math.max(0, options.startTime)
      : getTrackEndTime(project.clips, track.id);

  const nonOverlappingStart = resolveNonOverlappingStart(
    project.clips.filter((c) => c.trackId === track.id),
    startTime,
    duration
  );

  const text = kind === 'text' ? { ...defaultTextClipStyle(), ...options.text } : undefined;
  const sticker =
    kind === 'sticker'
      ? defaultStickerClipData(options.stickerGlyph || '😀')
      : undefined;

  const newClip: TimelineClip = {
    id: options.clipId || createClipId(),
    assetId: '',
    trackId: track.id,
    kind,
    name: kind === 'text' ? text!.content : 'Stiker',
    startTime: roundTime(nonOverlappingStart),
    duration,
    sourceStart: 0,
    speed: 1,
    transform: defaultClipTransform(),
    audio: defaultClipAudio(),
    text,
    sticker,
  };

  return {
    clipId: newClip.id,
    project: {
      ...project,
      clips: [...project.clips, newClip],
    },
  };
}

export function resolveNonOverlappingStart(
  trackClips: TimelineClip[],
  desiredStart: number,
  duration: number,
  ignoreClipId?: string
): number {
  const others = trackClips
    .filter((c) => c.id !== ignoreClipId)
    .sort((a, b) => a.startTime - b.startTime);

  let candidate = Math.max(0, desiredStart);
  for (const other of others) {
    const otherEnd = other.startTime + other.duration;
    if (candidate + duration <= other.startTime + 0.001) {
      break;
    }
    if (candidate < otherEnd - 0.001) {
      candidate = otherEnd;
    }
  }
  return roundTime(candidate);
}

export function snapTimeToTargets(
  rawTime: number,
  targets: number[],
  thresholdSec: number
): { snapped: number; snapLine: number | null } {
  let closest = rawTime;
  let minDiff = thresholdSec;
  let snapLine: number | null = null;

  for (const target of targets) {
    const diff = Math.abs(rawTime - target);
    if (diff <= minDiff) {
      minDiff = diff;
      closest = target;
      snapLine = target;
    }
  }

  return { snapped: roundTime(Math.max(0, closest)), snapLine };
}

export function splitClipAtTime(
  project: ProjectState,
  clipId: string,
  splitTime: number,
  customRightClipId?: string
): { project: ProjectState; rightClipId: string | null } {
  const target = project.clips.find((c) => c.id === clipId);
  if (!target) return { project, rightClipId: null };

  const track = project.tracks.find((t) => t.id === target.trackId);
  if (track?.locked) return { project, rightClipId: null };

  const leftDuration = splitTime - target.startTime;
  const rightDuration = target.startTime + target.duration - splitTime;

  if (leftDuration < MIN_CLIP_DURATION || rightDuration < MIN_CLIP_DURATION) {
    return { project, rightClipId: null };
  }

  const leftClip: TimelineClip = {
    ...target,
    duration: roundTime(leftDuration),
  };

  const rightClipId = customRightClipId || createClipId();
  const rightClip: TimelineClip = {
    ...target,
    id: rightClipId,
    startTime: roundTime(splitTime),
    duration: roundTime(rightDuration),
    sourceStart: hasFiniteSource(target.kind)
      ? roundTime(target.sourceStart + leftDuration * target.speed)
      : 0,
  };

  return {
    rightClipId,
    project: {
      ...project,
      clips: project.clips.flatMap((c) => (c.id === clipId ? [leftClip, rightClip] : [c])),
    },
  };
}

export function trimClipStart(
  project: ProjectState,
  clipId: string,
  assetDuration: number,
  desiredStartTime: number
): ProjectState {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;

  const track = project.tracks.find((t) => t.id === clip.trackId);
  if (track?.locked) return project;

  const clipEnd = clip.startTime + clip.duration;
  const minTimelineDeltaForSource = -clip.sourceStart / clip.speed;
  const minNeighborEnd = project.clips
    .filter((c) => c.trackId === clip.trackId && c.id !== clip.id && c.startTime + c.duration <= clip.startTime + 0.001)
    .reduce((max, c) => Math.max(max, c.startTime + c.duration), 0);

  const minAllowedStart = Math.max(
    minNeighborEnd,
    hasFiniteSource(clip.kind) ? clip.startTime + minTimelineDeltaForSource : 0
  );
  const maxAllowedStart = clipEnd - MIN_CLIP_DURATION;
  const clampedStart = Math.min(maxAllowedStart, Math.max(minAllowedStart, desiredStartTime));

  const deltaTimeline = clampedStart - clip.startTime;
  const nextSourceStart = hasFiniteSource(clip.kind)
    ? Math.max(0, Math.min(assetDuration - MIN_CLIP_DURATION, clip.sourceStart + deltaTimeline * clip.speed))
    : 0;

  const nextDuration = Math.max(MIN_CLIP_DURATION, clipEnd - clampedStart);

  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId
        ? {
            ...c,
            startTime: roundTime(clampedStart),
            duration: roundTime(nextDuration),
            sourceStart: roundTime(nextSourceStart),
          }
        : c
    ),
  };
}

export function trimClipEnd(
  project: ProjectState,
  clipId: string,
  assetDuration: number,
  desiredEndTime: number
): ProjectState {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;

  const track = project.tracks.find((t) => t.id === clip.trackId);
  if (track?.locked) return project;

  const maxSourceSpan = hasFiniteSource(clip.kind)
    ? Math.max(MIN_CLIP_DURATION, (assetDuration - clip.sourceStart) / clip.speed)
    : 600;

  const nextNeighborStart = project.clips
    .filter((c) => c.trackId === clip.trackId && c.id !== clip.id && c.startTime >= clip.startTime + clip.duration - 0.001)
    .reduce((min, c) => Math.min(min, c.startTime), Infinity);

  const maxAllowedEnd = Math.min(nextNeighborStart, clip.startTime + maxSourceSpan);
  const minAllowedEnd = clip.startTime + MIN_CLIP_DURATION;
  const clampedEnd = Math.max(minAllowedEnd, Math.min(maxAllowedEnd, desiredEndTime));

  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId ? { ...c, duration: roundTime(clampedEnd - clip.startTime) } : c
    ),
  };
}

export function findTargetClipAtPlayhead(
  project: ProjectState,
  selectedClipId: string | null,
  playhead: number
): TimelineClip | null {
  const hits = project.clips.filter(
    (c) => playhead > c.startTime + MIN_CLIP_DURATION && playhead < c.startTime + c.duration - MIN_CLIP_DURATION
  );
  if (hits.length === 0) return null;
  if (selectedClipId) {
    const selectedHit = hits.find((c) => c.id === selectedClipId);
    if (selectedHit) return selectedHit;
  }
  const rank = (c: TimelineClip) => {
    const kind = project.tracks.find((t) => t.id === c.trackId)?.kind;
    if (kind === 'main') return 0;
    if (kind === 'overlay') return 1;
    return 2;
  };
  return [...hits].sort((a, b) => rank(a) - rank(b))[0] || null;
}

export function trimClipHeadToPlayhead(
  project: ProjectState,
  clipId: string,
  assetDuration: number,
  playhead: number
): ProjectState {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;
  if (playhead <= clip.startTime + MIN_CLIP_DURATION || playhead >= clip.startTime + clip.duration - MIN_CLIP_DURATION) {
    return project;
  }
  return trimClipStart(project, clipId, assetDuration, playhead);
}

export function trimClipTailToPlayhead(
  project: ProjectState,
  clipId: string,
  assetDuration: number,
  playhead: number
): ProjectState {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;
  if (playhead <= clip.startTime + MIN_CLIP_DURATION || playhead >= clip.startTime + clip.duration - MIN_CLIP_DURATION) {
    return project;
  }
  return trimClipEnd(project, clipId, assetDuration, playhead);
}

export function moveClip(
  project: ProjectState,
  clipId: string,
  desiredStartTime: number,
  targetTrackId?: string
): ProjectState {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;

  const currentTrack = project.tracks.find((t) => t.id === clip.trackId);
  if (currentTrack?.locked) return project;

  const candidateTrack = targetTrackId
    ? project.tracks.find((t) => t.id === targetTrackId)
    : currentTrack;
  const resolvedTrack =
    candidateTrack && !candidateTrack.locked && isTrackCompatibleWithClip(candidateTrack, clip.kind)
      ? candidateTrack
      : currentTrack!;

  const safeStart = resolveNonOverlappingStart(
    project.clips.filter((c) => c.trackId === resolvedTrack.id),
    desiredStartTime,
    clip.duration,
    clip.id
  );

  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId
        ? { ...c, trackId: resolvedTrack.id, startTime: roundTime(safeStart) }
        : c
    ),
  };
}

export function deleteClip(project: ProjectState, clipId: string): ProjectState {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;
  const track = project.tracks.find((t) => t.id === clip.trackId);
  if (track?.locked) return project;
  return {
    ...project,
    clips: project.clips.filter((c) => c.id !== clipId),
  };
}

export function updateClipTransform(
  project: ProjectState,
  clipId: string,
  patch: Partial<ClipTransform>
): ProjectState {
  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId ? { ...c, transform: { ...c.transform, ...patch } } : c
    ),
  };
}

export function updateClipAudio(
  project: ProjectState,
  clipId: string,
  patch: Partial<ClipAudioSettings>
): ProjectState {
  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId ? { ...c, audio: { ...c.audio, ...patch } } : c
    ),
  };
}

export function updateTextClip(
  project: ProjectState,
  clipId: string,
  patch: Partial<TextClipStyle>
): ProjectState {
  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId && c.text ? { ...c, text: { ...c.text, ...patch } } : c
    ),
  };
}

export function updateStickerClip(
  project: ProjectState,
  clipId: string,
  patch: Partial<StickerClipData>
): ProjectState {
  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId && c.sticker ? { ...c, sticker: { ...c.sticker, ...patch } } : c
    ),
  };
}

export function updateClipAnimation(
  project: ProjectState,
  clipId: string,
  patch: Partial<ClipAnimation>
): ProjectState {
  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId
        ? { ...c, animation: { ...(c.animation || defaultClipAnimation()), ...patch } }
        : c
    ),
  };
}

export function addSubtitlesToTimeline(
  project: ProjectState,
  cues: SrtCue[]
): { project: ProjectState; addedCount: number; lastClipId: string | null } {
  if (cues.length === 0) {
    return { project, addedCount: 0, lastClipId: null };
  }
  const overlayTrack =
    project.tracks.find((t) => t.kind === 'overlay') || project.tracks[0];
  let current = project;
  let addedCount = 0;
  let lastClipId: string | null = null;

  for (const cue of cues) {
    const existingOnTrack = current.clips.filter((c) => c.trackId === overlayTrack.id);
    const startTime = resolveNonOverlappingStart(existingOnTrack, cue.startTime, cue.duration);
    const clipId = createClipId();
    const textStyle: TextClipStyle = {
      ...defaultTextClipStyle(),
      content: cue.text,
      fontSize: 44,
      backgroundColor: '#0b0d10',
      outlineColor: '#000000',
      outlineWidth: 2,
      shadow: true,
    };
    const clip: TimelineClip = {
      id: clipId,
      assetId: '',
      trackId: overlayTrack.id,
      kind: 'text',
      name: cue.text.split('\n')[0] || 'Subtitle',
      startTime: roundTime(startTime),
      duration: roundTime(cue.duration),
      sourceStart: 0,
      speed: 1,
      transform: { ...defaultClipTransform(), y: 34 },
      audio: defaultClipAudio(),
      text: textStyle,
    };
    current = {
      ...current,
      clips: [...current.clips, clip],
    };
    addedCount++;
    lastClipId = clipId;
  }

  return { project: current, addedCount, lastClipId };
}

export function computeClipAnimationState(
  clip: TimelineClip,
  playhead: number
): { opacityFactor: number; scaleFactor: number } {
  const anim = clip.animation;
  if (!anim || (anim.in === 'none' && anim.out === 'none')) {
    return { opacityFactor: 1, scaleFactor: 1 };
  }
  const span = Math.max(0.05, Math.min(clip.duration / 2, anim.duration));
  const elapsed = Math.max(0, playhead - clip.startTime);
  const remaining = Math.max(0, clip.startTime + clip.duration - playhead);

  let opacityFactor = 1;
  let scaleFactor = 1;

  if (anim.in === 'fade' && elapsed < span) {
    opacityFactor *= Math.max(0, Math.min(1, elapsed / span));
  } else if (anim.in === 'pop' && elapsed < span) {
    const t = Math.max(0, Math.min(1, elapsed / span));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    scaleFactor *= Math.max(0.45, 0.45 + 0.55 * eased);
    opacityFactor *= Math.min(1, t / 0.55);
  }

  if (anim.out === 'fade' && remaining < span) {
    opacityFactor *= Math.max(0, Math.min(1, remaining / span));
  }

  return {
    opacityFactor: Number(opacityFactor.toFixed(3)),
    scaleFactor: Number(scaleFactor.toFixed(3)),
  };
}

export function updateClipSpeed(
  project: ProjectState,
  clipId: string,
  assetDuration: number,
  nextSpeed: number
): ProjectState {
  const clampedSpeed = Math.max(0.25, Math.min(4.0, Number(nextSpeed.toFixed(2))));
  return {
    ...project,
    clips: project.clips.map((c) => {
      if (c.id !== clipId) return c;
      if (!hasFiniteSource(c.kind)) {
        return { ...c, speed: clampedSpeed };
      }
      const sourceSpan = Math.min(assetDuration - c.sourceStart, c.duration * c.speed);
      const nextDuration = Math.max(MIN_CLIP_DURATION, sourceSpan / clampedSpeed);
      return {
        ...c,
        speed: clampedSpeed,
        duration: roundTime(nextDuration),
      };
    }),
  };
}

export function toggleTrackFlag(
  project: ProjectState,
  trackId: string,
  flag: 'muted' | 'hidden' | 'locked'
): ProjectState {
  return {
    ...project,
    tracks: project.tracks.map((t) => (t.id === trackId ? { ...t, [flag]: !t[flag] } : t)),
  };
}

export interface HistoryState {
  past: ProjectState[];
  present: ProjectState;
  future: ProjectState[];
}

export function createHistoryState(initial: ProjectState): HistoryState {
  return { past: [], present: initial, future: [] };
}

export function commitHistoryState(history: HistoryState, next: ProjectState): HistoryState {
  if (next === history.present) return history;
  const past = [...history.past.slice(-49), history.present];
  return { past, present: next, future: [] };
}

export function undoHistory(history: HistoryState): HistoryState {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future.slice(0, 49)],
  };
}

export function redoHistory(history: HistoryState): HistoryState {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past.slice(-49), history.present],
    present: next,
    future: history.future.slice(1),
  };
}

function roundTime(value: number): number {
  return Math.round(value * 1000) / 1000;
}
