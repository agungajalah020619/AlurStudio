import { describe, expect, it } from 'vitest';
import {
  buildAtempoChain,
  buildFfmpegExportArgs,
  formatDurationShort,
  formatTimecode,
  parseFfmpegProgressTimeUs,
  resolveCanvasDimensions,
} from './exportPlan';
import type { MediaAsset, ProjectState, TimelineClip } from '../shared/types';

function makeAsset(overrides: Partial<MediaAsset> = {}): MediaAsset {
  return {
    id: 'asset-1',
    name: 'sample.mp4',
    path: 'C:\\videos\\sample.mp4',
    mediaUrl: 'capcut-media://media?path=sample.mp4',
    kind: 'video',
    duration: 10,
    width: 1920,
    height: 1080,
    fps: 30,
    hasAudio: true,
    thumbnailUrl: '',
    filmstripUrls: [],
    waveform: [],
    fileSize: 1024,
    ...overrides,
  };
}

function makeClip(overrides: Partial<TimelineClip> = {}): TimelineClip {
  return {
    id: 'clip-1',
    assetId: 'asset-1',
    trackId: 'track-main',
    kind: 'video',
    name: 'sample.mp4',
    startTime: 0,
    duration: 5,
    sourceStart: 2,
    speed: 1,
    transform: { scale: 1, x: 0, y: 0, rotation: 0, opacity: 100 },
    audio: { volume: 100, muted: false, fadeIn: 0, fadeOut: 0 },
    ...overrides,
  };
}

function makeProject(clips: TimelineClip[], assets: MediaAsset[]): ProjectState {
  return {
    id: 'proj-1',
    name: 'Test Project',
    aspectRatio: '16:9',
    fps: 30,
    tracks: [
      { id: 'track-main', kind: 'main', label: 'Main Track', muted: false, hidden: false, locked: false },
      { id: 'track-overlay', kind: 'overlay', label: 'Overlay', muted: false, hidden: false, locked: false },
      { id: 'track-audio', kind: 'audio', label: 'Audio', muted: false, hidden: false, locked: false },
    ],
    clips,
    mediaPool: assets,
  };
}

describe('exportPlan helpers', () => {
  it('resolves even dimensions across aspect ratio presets', () => {
    expect(resolveCanvasDimensions('16:9', 1080)).toEqual({ width: 1920, height: 1080 });
    expect(resolveCanvasDimensions('9:16', 1080)).toEqual({ width: 1080, height: 1920 });
    expect(resolveCanvasDimensions('1:1', 720)).toEqual({ width: 720, height: 720 });
    expect(resolveCanvasDimensions('4:3', 720)).toEqual({ width: 960, height: 720 });
  });

  it('formats timecode and duration cleanly', () => {
    expect(formatTimecode(0, 30)).toBe('00:00:00');
    expect(formatTimecode(65.5, 30)).toBe('01:05:15');
    expect(formatDurationShort(125)).toBe('02:05');
  });

  it('chains atempo filters cleanly for extreme speeds', () => {
    expect(buildAtempoChain(1)).toEqual([]);
    expect(buildAtempoChain(4)).toEqual(['atempo=2.0', 'atempo=2.0000']);
    expect(buildAtempoChain(0.25)).toEqual(['atempo=0.5', 'atempo=0.5000']);
  });

  it('parses FFmpeg progress timestamps accurately', () => {
    expect(parseFfmpegProgressTimeUs('frame=42\nout_time_us=1500000\nprogress=continue')).toBe(1.5);
    expect(parseFfmpegProgressTimeUs('progress=end')).toBeNull();
  });
});

describe('buildFfmpegExportArgs', () => {
  it('builds valid single-clip export plan with trim, audio mix, and output target', () => {
    const project = makeProject([makeClip({ startTime: 1, duration: 4, sourceStart: 2 })], [makeAsset()]);
    const plan = buildFfmpegExportArgs(project, {
      title: 'Out',
      outputPath: 'C:\\out\\final.mp4',
      width: 1920,
      height: 1080,
      fps: 30,
      crf: 20,
      preset: 'veryfast',
    });

    expect(plan.totalDuration).toBe(5);
    expect(plan.hasVideoClips).toBe(true);
    expect(plan.hasAudioClips).toBe(true);
    expect(plan.args).toContain('-ss');
    expect(plan.args).toContain('2.0000');
    expect(plan.args).toContain('C:\\out\\final.mp4');

    const filterArg = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(filterArg).toContain("enable='between(t,1.0000,5.0000)'");
    expect(filterArg).toContain('adelay=1000|1000');
    expect(filterArg).toContain('amix=inputs=2');
  });

  it('excludes muted clips and hidden tracks cleanly', () => {
    const project = makeProject(
      [
        makeClip({ id: 'c1', audio: { volume: 100, muted: true, fadeIn: 0, fadeOut: 0 } }),
        makeClip({ id: 'c2', trackId: 'track-overlay', kind: 'image', assetId: 'img-1', startTime: 2, duration: 3 }),
      ],
      [
        makeAsset(),
        makeAsset({ id: 'img-1', kind: 'image', name: 'logo.png', path: 'C:\\logo.png', hasAudio: false }),
      ]
    );
    project.tracks[1].hidden = true;

    const plan = buildFfmpegExportArgs(project, {
      title: 'Out',
      outputPath: 'C:\\out\\muted.mp4',
      width: 1280,
      height: 720,
      fps: 30,
      crf: 23,
      preset: 'ultrafast',
    });

    expect(plan.hasAudioClips).toBe(false);
    expect(plan.hasVideoClips).toBe(true);
    expect(plan.args.filter((a) => a === '-i').length).toBe(1);
  });
});
