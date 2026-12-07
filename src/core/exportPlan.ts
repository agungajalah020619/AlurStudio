import type {
  AspectRatioPreset,
  ExportSettings,
  MediaAsset,
  ProjectState,
  TimelineClip,
} from '../shared/types';

export function roundEven(value: number, minimum = 2): number {
  const rounded = Math.max(minimum, Math.round(value));
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

export function resolveCanvasDimensions(
  aspectRatio: AspectRatioPreset,
  shortSide: 480 | 720 | 1080 | 2160 = 1080
): { width: number; height: number } {
  switch (aspectRatio) {
    case '9:16':
      return { width: shortSide, height: roundEven((shortSide * 16) / 9) };
    case '1:1':
      return { width: shortSide, height: shortSide };
    case '4:3':
      return { width: roundEven((shortSide * 4) / 3), height: shortSide };
    case '16:9':
    default:
      return { width: roundEven((shortSide * 16) / 9), height: shortSide };
  }
}

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const wholeSeconds = Math.floor(safe);
  const mins = Math.floor(wholeSeconds / 60);
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  const remSecs = wholeSeconds % 60;
  const frames = Math.min(fps - 1, Math.floor((safe - wholeSeconds) * fps));

  const hh = hours > 0 ? `${String(hours).padStart(2, '0')}:` : '';
  return `${hh}${String(remMins).padStart(2, '0')}:${String(remSecs).padStart(2, '0')}:${String(
    frames
  ).padStart(2, '0')}`;
}

export function formatDurationShort(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalSec = Math.floor(safe);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseFfmpegProgressTimeUs(chunk: string): number | null {
  const matches = [...chunk.matchAll(/out_time_us=(\d+)/g)];
  if (matches.length > 0) {
    const raw = Number(matches[matches.length - 1][1]);
    return Number.isFinite(raw) ? raw / 1_000_000 : null;
  }
  const msMatches = [...chunk.matchAll(/out_time_ms=(\d+)/g)];
  if (msMatches.length > 0) {
    const raw = Number(msMatches[msMatches.length - 1][1]);
    return Number.isFinite(raw) ? raw / 1_000_000 : null;
  }
  return null;
}

export function buildAtempoChain(speed: number): string[] {
  const clamped = Math.min(4.0, Math.max(0.25, speed));
  if (Math.abs(clamped - 1.0) < 0.001) {
    return [];
  }
  const filters: string[] = [];
  let remaining = clamped;
  while (remaining > 2.0) {
    filters.push('atempo=2.0');
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }
  filters.push(`atempo=${remaining.toFixed(4)}`);
  return filters;
}

export function computeTimelineDuration(clips: TimelineClip[]): number {
  if (clips.length === 0) return 0;
  return clips.reduce((max, clip) => Math.max(max, clip.startTime + clip.duration), 0);
}

export interface BuiltFfmpegPlan {
  args: string[];
  totalDuration: number;
  hasVideoClips: boolean;
  hasAudioClips: boolean;
}

export function buildFfmpegExportArgs(
  project: ProjectState,
  settings: ExportSettings
): BuiltFfmpegPlan {
  const width = roundEven(settings.width);
  const height = roundEven(settings.height);
  const fps = Math.max(15, Math.min(60, Math.round(settings.fps)));
  const totalDuration = Math.max(0.1, computeTimelineDuration(project.clips));

  const assetMap = new Map<string, MediaAsset>(project.mediaPool.map((a) => [a.id, a]));
  const trackMap = new Map(project.tracks.map((t) => [t.id, t]));

  const trackRank = (trackId: string): number => {
    const track = trackMap.get(trackId);
    if (!track) return 1;
    if (track.kind === 'main') return 0;
    if (track.kind === 'overlay') return 1;
    return 2;
  };

  const visualClips = project.clips
    .filter((clip) => {
      const track = trackMap.get(clip.trackId);
      const asset = assetMap.get(clip.assetId);
      if (!asset || !track || track.hidden) return false;
      return clip.kind === 'video' || clip.kind === 'image';
    })
    .sort((a, b) => {
      const rankDiff = trackRank(a.trackId) - trackRank(b.trackId);
      return rankDiff !== 0 ? rankDiff : a.startTime - b.startTime;
    });

  const audioClips = project.clips
    .filter((clip) => {
      const track = trackMap.get(clip.trackId);
      const asset = assetMap.get(clip.assetId);
      if (!asset || !track || track.muted || clip.audio.muted) return false;
      if (clip.audio.volume <= 0) return false;
      if (clip.kind === 'audio') return true;
      return clip.kind === 'video' && asset.hasAudio && !track.hidden;
    })
    .sort((a, b) => a.startTime - b.startTime);

  const inputArgs: string[] = [];
  const clipInputIndex = new Map<string, number>();
  let nextInputIdx = 0;

  const ensureInputForClip = (clip: TimelineClip, asset: MediaAsset): number => {
    if (clipInputIndex.has(clip.id)) {
      return clipInputIndex.get(clip.id)!;
    }
    const idx = nextInputIdx++;
    if (asset.kind === 'image') {
      inputArgs.push('-loop', '1', '-t', clip.duration.toFixed(4), '-i', asset.path);
    } else {
      const sourceReadDuration = Math.max(0.05, clip.duration * clip.speed);
      inputArgs.push(
        '-ss',
        Math.max(0, clip.sourceStart).toFixed(4),
        '-t',
        sourceReadDuration.toFixed(4),
        '-i',
        asset.path
      );
    }
    clipInputIndex.set(clip.id, idx);
    return idx;
  };

  for (const clip of visualClips) {
    const asset = assetMap.get(clip.assetId)!;
    ensureInputForClip(clip, asset);
  }
  for (const clip of audioClips) {
    const asset = assetMap.get(clip.assetId)!;
    ensureInputForClip(clip, asset);
  }

  const filterLines: string[] = [];
  let currentVideoLabel = 'vbase0';
  filterLines.push(
    `color=c=black:s=${width}x${height}:r=${fps}:d=${totalDuration.toFixed(4)},format=rgba[${currentVideoLabel}]`
  );

  visualClips.forEach((clip, idx) => {
    const asset = assetMap.get(clip.assetId)!;
    const inputIdx = clipInputIndex.get(clip.id)!;
    const srcW = asset.width > 0 ? asset.width : width;
    const srcH = asset.height > 0 ? asset.height : height;
    const fitFactor = Math.min(width / srcW, height / srcH);
    const scaleFactor = Math.max(0.1, Math.min(4, clip.transform.scale));
    const targetW = roundEven(srcW * fitFactor * scaleFactor);
    const targetH = roundEven(srcH * fitFactor * scaleFactor);
    const offsetX = Math.round((clip.transform.x / 100) * width);
    const offsetY = Math.round((clip.transform.y / 100) * height);
    const opacity = Math.max(0, Math.min(1, clip.transform.opacity / 100));

    const vPrep = `vclip_${idx}`;
    const vSteps: string[] = [
      `fps=${fps}`,
      `scale=${targetW}:${targetH}`,
      'setsar=1',
      'format=rgba',
    ];

    if (Math.abs(clip.transform.rotation) > 0.05) {
      const rad = (clip.transform.rotation * Math.PI) / 180;
      vSteps.push(
        `rotate=${rad.toFixed(5)}:ow='rotw(${rad.toFixed(5)})':oh='roth(${rad.toFixed(5)})':c=none`
      );
    }
    if (opacity < 0.999) {
      vSteps.push(`colorchannelmixer=aa=${opacity.toFixed(3)}`);
    }

    const startStr = clip.startTime.toFixed(4);
    const endStr = (clip.startTime + clip.duration).toFixed(4);
    const speedFactor = clip.kind === 'image' ? 1 : Math.max(0.25, Math.min(4, clip.speed));
    vSteps.push(`setpts=(PTS-STARTPTS)/${speedFactor.toFixed(4)}+${startStr}/TB`);

    filterLines.push(`[${inputIdx}:v]${vSteps.join(',')}[${vPrep}]`);

    const nextVideoLabel = `vcomp_${idx}`;
    filterLines.push(
      `[${currentVideoLabel}][${vPrep}]overlay=x=(W-w)/2+${offsetX}:y=(H-h)/2+${offsetY}:enable='between(t,${startStr},${endStr})':eof_action=pass[${nextVideoLabel}]`
    );
    currentVideoLabel = nextVideoLabel;
  });

  const finalVideoLabel = 'vout';
  filterLines.push(`[${currentVideoLabel}]format=yuv420p[${finalVideoLabel}]`);

  let currentAudioLabel = 'aout';
  const baseAudioLabel = 'abase0';
  filterLines.push(
    `anullsrc=r=48000:cl=stereo:d=${totalDuration.toFixed(4)}[${baseAudioLabel}]`
  );

  if (audioClips.length === 0) {
    currentAudioLabel = baseAudioLabel;
  } else {
    const audioMixLabels: string[] = [baseAudioLabel];
    audioClips.forEach((clip, idx) => {
      const inputIdx = clipInputIndex.get(clip.id)!;
      const aLabel = `aclip_${idx}`;
      const delayMs = Math.max(0, Math.round(clip.startTime * 1000));
      const gain = Math.max(0, Math.min(2.5, clip.audio.volume / 100));
      const aSteps: string[] = [
        'aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo',
        ...buildAtempoChain(clip.speed),
        `atrim=start=0:duration=${clip.duration.toFixed(4)}`,
        'asetpts=PTS-STARTPTS',
        `volume=${gain.toFixed(3)}`,
      ];

      if (clip.audio.fadeIn > 0.01) {
        const dIn = Math.min(clip.duration * 0.5, clip.audio.fadeIn);
        aSteps.push(`afade=t=in:st=0:d=${dIn.toFixed(3)}`);
      }
      if (clip.audio.fadeOut > 0.01) {
        const dOut = Math.min(clip.duration * 0.5, clip.audio.fadeOut);
        const stOut = Math.max(0, clip.duration - dOut);
        aSteps.push(`afade=t=out:st=${stOut.toFixed(3)}:d=${dOut.toFixed(3)}`);
      }

      if (delayMs > 0) {
        aSteps.push(`adelay=${delayMs}|${delayMs}`);
      }

      filterLines.push(`[${inputIdx}:a]${aSteps.join(',')}[${aLabel}]`);
      audioMixLabels.push(aLabel);
    });

    filterLines.push(
      `${audioMixLabels.map((l) => `[${l}]`).join('')}amix=inputs=${
        audioMixLabels.length
      }:duration=first:dropout_transition=0:normalize=0[${currentAudioLabel}]`
    );
  }

  const args: string[] = [
    '-y',
    ...inputArgs,
    '-filter_complex',
    filterLines.join(';'),
    '-map',
    `[${finalVideoLabel}]`,
    '-map',
    `[${currentAudioLabel}]`,
    '-t',
    totalDuration.toFixed(4),
    '-c:v',
    'libx264',
    '-preset',
    settings.preset,
    '-crf',
    String(settings.crf),
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    '-progress',
    'pipe:1',
    '-nostats',
    settings.outputPath,
  ];

  return {
    args,
    totalDuration,
    hasVideoClips: visualClips.length > 0,
    hasAudioClips: audioClips.length > 0,
  };
}
