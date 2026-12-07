import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildFfmpegExportArgs,
  parseFfmpegProgressTimeUs,
} from '../src/core/exportPlan';
import type {
  ExportProgressEvent,
  ExportSettings,
  MediaAsset,
  MediaKind,
  ProjectState,
} from '../src/shared/types';

export interface BinaryPaths {
  ffmpegPath: string;
  ffprobePath: string;
  available: boolean;
}

const activeExportJobs = new Map<string, ChildProcessWithoutNullStreams>();
const allowedMediaFiles = new Set<string>();

export function registerAllowedMediaFile(filePath: string): void {
  if (filePath) {
    allowedMediaFiles.add(path.resolve(filePath));
  }
}

export function isAllowedMediaFile(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  if (allowedMediaFiles.has(resolved)) return true;
  const cacheRoot = path.resolve(getCacheDir());
  return resolved.startsWith(cacheRoot + path.sep);
}

export function getCacheDir(): string {
  const dir = path.join(os.tmpdir(), 'capcut-desktop-clone-cache');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function toMediaUrl(filePath: string): string {
  registerAllowedMediaFile(filePath);
  const encoded = encodeURIComponent(path.resolve(filePath));
  return `capcut-media://local/file?path=${encoded}`;
}

export function resolveBinaries(): BinaryPaths {
  const candidates = (exeName: string): string[] => {
    const list: string[] = [];
    const localAppData = process.env.LOCALAPPDATA || '';
    if (localAppData) {
      const wingetRoot = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
      if (fs.existsSync(wingetRoot)) {
        for (const entry of fs.readdirSync(wingetRoot)) {
          if (entry.toLowerCase().includes('ffmpeg')) {
            const pkgDir = path.join(wingetRoot, entry);
            for (const sub of fs.readdirSync(pkgDir)) {
              const binCandidate = path.join(pkgDir, sub, 'bin', exeName);
              if (fs.existsSync(binCandidate)) {
                list.push(binCandidate);
              }
            }
          }
        }
      }
    }
    list.push(exeName);
    return list;
  };

  const pickExecutable = (exeName: string): string | null => {
    for (const candidate of candidates(exeName)) {
      if (candidate.includes(path.sep)) {
        if (fs.existsSync(candidate)) return candidate;
      } else {
        const pathDirs = (process.env.PATH || '').split(path.delimiter);
        for (const dir of pathDirs) {
          const full = path.join(dir, exeName);
          if (fs.existsSync(full)) return full;
        }
      }
    }
    return null;
  };

  const ffmpeg = pickExecutable(process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
  const ffprobe = pickExecutable(process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
  return {
    ffmpegPath: ffmpeg || 'ffmpeg',
    ffprobePath: ffprobe || 'ffprobe',
    available: Boolean(ffmpeg && ffprobe),
  };
}

function runCommandStdout(bin: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(`${path.basename(bin)} failed (${code}): ${stderr.slice(0, 300)}`));
      }
    });
  });
}

function runCommandBuffer(bin: string, args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { windowsHide: true });
    const chunks: Buffer[] = [];
    let stderr = '';
    proc.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) {
        resolve(Buffer.concat(chunks));
      } else {
        reject(new Error(`${path.basename(bin)} failed (${code}): ${stderr.slice(0, 300)}`));
      }
    });
  });
}

function inferKind(filePath: string, hasVideo: boolean, hasAudio: boolean): MediaKind {
  const ext = path.extname(filePath).toLowerCase();
  if (['.png', '.jpg', '.jpeg', '.webp', '.bmp'].includes(ext)) return 'image';
  if (['.mp3', '.wav', '.aac', '.m4a', '.ogg', '.flac'].includes(ext)) return 'audio';
  if (!hasVideo && hasAudio) return 'audio';
  return 'video';
}

function parseFps(rate?: string): number {
  if (!rate || !rate.includes('/')) return 30;
  const [numStr, denStr] = rate.split('/');
  const num = Number(numStr);
  const den = Number(denStr);
  if (!num || !den) return 30;
  return Math.max(1, Math.min(120, Math.round(num / den)));
}

async function generateWaveform(ffmpegPath: string, filePath: string, bars = 96): Promise<number[]> {
  try {
    const pcm = await runCommandBuffer(ffmpegPath, [
      '-v',
      'error',
      '-i',
      filePath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '4000',
      '-f',
      'f32le',
      'pipe:1',
    ]);
    const sampleCount = Math.floor(pcm.byteLength / 4);
    if (sampleCount === 0) return [];
    const floats = new Float32Array(pcm.buffer, pcm.byteOffset, sampleCount);
    const step = Math.max(1, Math.floor(sampleCount / bars));
    const peaks: number[] = [];
    let maxPeak = 0.001;
    for (let i = 0; i < bars; i++) {
      const start = i * step;
      const end = Math.min(sampleCount, start + step);
      let peak = 0;
      for (let j = start; j < end; j++) {
        const abs = Math.abs(floats[j]);
        if (abs > peak) peak = abs;
      }
      if (peak > maxPeak) maxPeak = peak;
      peaks.push(peak);
    }
    return peaks.map((p) => Number((p / maxPeak).toFixed(3)));
  } catch {
    return [];
  }
}

async function generateThumbnails(
  ffmpegPath: string,
  filePath: string,
  kind: MediaKind,
  duration: number,
  assetHash: string
): Promise<{ thumbnailUrl: string; filmstripUrls: string[] }> {
  if (kind === 'audio') {
    return { thumbnailUrl: '', filmstripUrls: [] };
  }
  const cacheDir = path.join(getCacheDir(), assetHash);
  fs.mkdirSync(cacheDir, { recursive: true });
  const thumbPath = path.join(cacheDir, 'thumb.jpg');

  if (kind === 'image') {
    await runCommandStdout(ffmpegPath, [
      '-y',
      '-v',
      'error',
      '-i',
      filePath,
      '-vf',
      'scale=320:-2',
      '-q:v',
      '4',
      thumbPath,
    ]);
    const url = toMediaUrl(thumbPath);
    return { thumbnailUrl: url, filmstripUrls: [url] };
  }

  const seekThumb = Math.min(Math.max(0.2, duration * 0.15), Math.max(0.2, duration - 0.1));
  await runCommandStdout(ffmpegPath, [
    '-y',
    '-v',
    'error',
    '-ss',
    seekThumb.toFixed(3),
    '-i',
    filePath,
    '-frames:v',
    '1',
    '-vf',
    'scale=320:-2',
    '-q:v',
    '4',
    thumbPath,
  ]);

  const filmstripUrls: string[] = [];
  const frameCount = Math.min(8, Math.max(3, Math.ceil(duration / 2)));
  for (let i = 0; i < frameCount; i++) {
    const t = duration <= 0.4 ? 0 : (i / frameCount) * Math.max(0.1, duration - 0.15);
    const framePath = path.join(cacheDir, `strip_${i}.jpg`);
    try {
      await runCommandStdout(ffmpegPath, [
        '-y',
        '-v',
        'error',
        '-ss',
        t.toFixed(3),
        '-i',
        filePath,
        '-frames:v',
        '1',
        '-vf',
        'scale=160:-2',
        '-q:v',
        '6',
        framePath,
      ]);
      if (fs.existsSync(framePath)) {
        filmstripUrls.push(toMediaUrl(framePath));
      }
    } catch {
      // Skip individual missing frame
    }
  }

  return {
    thumbnailUrl: fs.existsSync(thumbPath) ? toMediaUrl(thumbPath) : '',
    filmstripUrls,
  };
}

export async function probeAndImportMedia(filePath: string): Promise<MediaAsset> {
  const resolved = path.resolve(filePath);
  registerAllowedMediaFile(resolved);
  const stats = fs.statSync(resolved);
  const { ffmpegPath, ffprobePath } = resolveBinaries();

  const rawJson = await runCommandStdout(ffprobePath, [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    resolved,
  ]);
  const parsed = JSON.parse(rawJson) as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      width?: number;
      height?: number;
      r_frame_rate?: string;
    }>;
  };

  const streams = parsed.streams || [];
  const videoStream = streams.find((s) => s.codec_type === 'video');
  const audioStream = streams.find((s) => s.codec_type === 'audio');
  const kind = inferKind(resolved, Boolean(videoStream), Boolean(audioStream));
  const rawDuration = Number(parsed.format?.duration || 0);
  const duration = kind === 'image' ? 5 : Math.max(0.5, Number.isFinite(rawDuration) ? rawDuration : 5);
  const hash = crypto
    .createHash('sha1')
    .update(`${resolved}:${stats.mtimeMs}:${stats.size}`)
    .digest('hex')
    .slice(0, 14);

  const [thumbs, waveform] = await Promise.all([
    generateThumbnails(ffmpegPath, resolved, kind, duration, hash),
    audioStream ? generateWaveform(ffmpegPath, resolved) : Promise.resolve([]),
  ]);

  return {
    id: `asset-${crypto.randomUUID().slice(0, 8)}`,
    name: path.basename(resolved),
    path: resolved,
    mediaUrl: toMediaUrl(resolved),
    kind,
    duration: Number(duration.toFixed(3)),
    width: videoStream?.width || 1920,
    height: videoStream?.height || 1080,
    fps: parseFps(videoStream?.r_frame_rate),
    hasAudio: Boolean(audioStream),
    thumbnailUrl: thumbs.thumbnailUrl,
    filmstripUrls: thumbs.filmstripUrls,
    waveform,
    fileSize: stats.size,
  };
}

export function startFfmpegExport(
  project: ProjectState,
  settings: ExportSettings,
  onProgress: (event: ExportProgressEvent) => void
): string {
  for (const asset of project.mediaPool) {
    registerAllowedMediaFile(asset.path);
  }
  const jobId = `export-${crypto.randomUUID().slice(0, 8)}`;
  const { ffmpegPath } = resolveBinaries();
  const plan = buildFfmpegExportArgs(project, settings);

  const proc = spawn(ffmpegPath, plan.args, { windowsHide: true });
  activeExportJobs.set(jobId, proc);

  let stderrTail = '';
  proc.stderr.on('data', (chunk) => {
    stderrTail = (stderrTail + chunk.toString()).slice(-1500);
  });

  proc.stdout.on('data', (chunk) => {
    const text = chunk.toString();
    const outSec = parseFfmpegProgressTimeUs(text);
    if (outSec !== null) {
      const pct = Math.min(99, Math.max(1, Math.round((outSec / plan.totalDuration) * 100)));
      onProgress({
        jobId,
        status: 'running',
        progress: pct,
        outTimeSec: outSec,
      });
    }
  });

  proc.on('close', (code, signal) => {
    const wasTracked = activeExportJobs.delete(jobId);
    if (!wasTracked || signal === 'SIGTERM') {
      onProgress({
        jobId,
        status: 'cancelled',
        progress: 0,
        outTimeSec: 0,
        message: 'Ekspor dibatalkan oleh pengguna.',
      });
      return;
    }

    if (code === 0 && fs.existsSync(settings.outputPath)) {
      const stat = fs.statSync(settings.outputPath);
      onProgress({
        jobId,
        status: 'done',
        progress: 100,
        outTimeSec: plan.totalDuration,
        outputPath: settings.outputPath,
        fileSizeBytes: stat.size,
      });
    } else {
      onProgress({
        jobId,
        status: 'error',
        progress: 0,
        outTimeSec: 0,
        message: stderrTail || `FFmpeg keluar dengan kode ${code}`,
      });
    }
  });

  proc.on('error', (err) => {
    activeExportJobs.delete(jobId);
    onProgress({
      jobId,
      status: 'error',
      progress: 0,
      outTimeSec: 0,
      message: err.message,
    });
  });

  return jobId;
}

export function cancelFfmpegExport(jobId: string): boolean {
  const proc = activeExportJobs.get(jobId);
  if (!proc) return false;
  activeExportJobs.delete(jobId);
  proc.kill('SIGTERM');
  return true;
}
