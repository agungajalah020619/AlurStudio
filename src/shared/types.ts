export type MediaKind = 'video' | 'audio' | 'image';

/** Everything that can appear as a clip; text and sticker clips have no media asset. */
export type ClipKind = MediaKind | 'text' | 'sticker';

export type AspectRatioPreset = '16:9' | '9:16' | '1:1' | '4:3';

export type WorkspaceTab =
  | 'media'
  | 'audio'
  | 'text'
  | 'stickers'
  | 'effects'
  | 'transitions'
  | 'filters'
  | 'adjustment';

export interface MediaAsset {
  id: string;
  name: string;
  path: string;
  mediaUrl: string;
  kind: MediaKind;
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  thumbnailUrl: string;
  filmstripUrls: string[];
  waveform: number[];
  fileSize: number;
}

export interface ClipTransform {
  /** 1.0 = 100% fit inside canvas */
  scale: number;
  /** Horizontal offset as percentage of canvas width (-100 to 100, 0 = center) */
  x: number;
  /** Vertical offset as percentage of canvas height (-100 to 100, 0 = center) */
  y: number;
  /** Clockwise degrees (-180 to 180) */
  rotation: number;
  /** Opacity from 0 to 100 */
  opacity: number;
}

export interface ClipAudioSettings {
  /** Volume from 0 to 200 (100 = normal) */
  volume: number;
  muted: boolean;
  /** Fade in duration in seconds */
  fadeIn: number;
  /** Fade out duration in seconds */
  fadeOut: number;
}

export type ClipInAnimation = 'none' | 'fade' | 'pop';
export type ClipOutAnimation = 'none' | 'fade';

export interface ClipAnimation {
  in: ClipInAnimation;
  out: ClipOutAnimation;
  /** Duration in seconds for each transition */
  duration: number;
}

export interface TextClipStyle {
  content: string;
  /** Font size in px measured on a 1080px-tall canvas; the preview scales it to the stage */
  fontSize: number;
  fontFamily?: string;
  color: string;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  /** CSS color, or 'transparent' for no background box */
  backgroundColor: string;
  outlineColor?: string;
  outlineWidth?: number;
  shadow?: boolean;
}

export interface StickerClipData {
  glyph: string;
  /** Glyph size in px measured on a 1080px-tall canvas */
  size: number;
}

export interface TimelineClip {
  id: string;
  /** Reference into mediaPool; empty string for text and sticker clips */
  assetId: string;
  trackId: string;
  kind: ClipKind;
  name: string;
  /** Timeline start offset in seconds */
  startTime: number;
  /** Clip duration on timeline in seconds */
  duration: number;
  /** Trim offset inside source file in seconds */
  sourceStart: number;
  /** Playback speed multiplier (0.25 to 4.0) */
  speed: number;
  transform: ClipTransform;
  audio: ClipAudioSettings;
  /** Present when kind === 'text' */
  text?: TextClipStyle;
  /** Present when kind === 'sticker' */
  sticker?: StickerClipData;
  /** Optional entrance/exit animation for visual/overlay clips */
  animation?: ClipAnimation;
}

export interface TimelineTrack {
  id: string;
  kind: 'main' | 'overlay' | 'audio';
  label: string;
  muted: boolean;
  hidden: boolean;
  locked: boolean;
}

export interface ProjectState {
  id: string;
  name: string;
  aspectRatio: AspectRatioPreset;
  fps: number;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  mediaPool: MediaAsset[];
}

export interface ExportSettings {
  title: string;
  outputPath: string;
  width: number;
  height: number;
  fps: number;
  crf: number;
  preset: 'ultrafast' | 'veryfast' | 'medium';
}

export interface ExportProgressEvent {
  jobId: string;
  status: 'running' | 'done' | 'error' | 'cancelled';
  progress: number;
  outTimeSec: number;
  outputPath?: string;
  fileSizeBytes?: number;
  message?: string;
}

export interface ProjectFilePayload {
  version: 1;
  savedAt: string;
  project: ProjectState;
}

export interface DesktopApi {
  platform: string;
  isElectron: boolean;
  minimizeWindow: () => Promise<void>;
  maximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;
  isWindowMaximized: () => Promise<boolean>;
  onMaximizeChange: (cb: (maximized: boolean) => void) => () => void;
  openMediaDialog: () => Promise<MediaAsset[]>;
  importMediaPaths: (filePaths: string[]) => Promise<MediaAsset[]>;
  getDroppedFilePath: (file: File) => string;
  chooseExportPath: (defaultName: string) => Promise<string | null>;
  startExport: (project: ProjectState, settings: ExportSettings) => Promise<{ jobId: string }>;
  cancelExport: (jobId: string) => Promise<boolean>;
  onExportProgress: (cb: (event: ExportProgressEvent) => void) => () => void;
  revealFileInFolder: (filePath: string) => Promise<void>;
  saveProjectDialog: (project: ProjectState) => Promise<{ saved: boolean; filePath?: string }>;
  openProjectDialog: () => Promise<{ canceled: boolean; project?: ProjectState; filePath?: string }>;
  openSrtDialog: () => Promise<{ canceled: boolean; fileName?: string; content?: string }>;
  checkFfmpegAvailable: () => Promise<{ available: boolean; ffmpegPath: string; ffprobePath: string }>;
}

declare global {
  interface Window {
    capcutApi?: DesktopApi;
  }
}
