import { describe, expect, it } from 'vitest';
import {
  addAssetToTimeline,
  commitHistoryState,
  createHistoryState,
  createInitialProject,
  deleteClip,
  findTargetClipAtPlayhead,
  moveClip,
  redoHistory,
  snapTimeToTargets,
  splitClipAtTime,
  trimClipEnd,
  trimClipHeadToPlayhead,
  trimClipStart,
  trimClipTailToPlayhead,
  undoHistory,
  updateClipSpeed,
} from './timeline';
import type { MediaAsset } from '../shared/types';

function makeVideoAsset(id = 'asset-v1', duration = 10): MediaAsset {
  return {
    id,
    name: `${id}.mp4`,
    path: `C:\\${id}.mp4`,
    mediaUrl: `capcut-media://local/file?path=${id}.mp4`,
    kind: 'video',
    duration,
    width: 1920,
    height: 1080,
    fps: 30,
    hasAudio: true,
    thumbnailUrl: '',
    filmstripUrls: [],
    waveform: [],
    fileSize: 5000,
  };
}

function makeAudioAsset(id = 'asset-a1', duration = 15): MediaAsset {
  return {
    ...makeVideoAsset(id, duration),
    name: `${id}.mp3`,
    kind: 'audio',
    thumbnailUrl: '',
  };
}

describe('timeline operations', () => {
  it('places video onto main track and audio onto audio track sequentially', () => {
    let proj = createInitialProject('Test');
    const v1 = makeVideoAsset('v1', 6);
    const v2 = makeVideoAsset('v2', 4);
    const a1 = makeAudioAsset('a1', 12);

    proj = addAssetToTimeline(proj, v1).project;
    proj = addAssetToTimeline(proj, v2).project;
    proj = addAssetToTimeline(proj, a1).project;

    expect(proj.clips).toHaveLength(3);
    expect(proj.clips[0].trackId).toBe('track-main');
    expect(proj.clips[0].startTime).toBe(0);
    expect(proj.clips[1].trackId).toBe('track-main');
    expect(proj.clips[1].startTime).toBe(6);
    expect(proj.clips[2].trackId).toBe('track-audio');
    expect(proj.clips[2].startTime).toBe(0);
  });

  it('splits a clip accurately preserving sourceStart offsets', () => {
    let proj = createInitialProject('Split');
    const v1 = makeVideoAsset('v1', 10);
    const added = addAssetToTimeline(proj, v1);
    proj = added.project;

    const splitRes = splitClipAtTime(proj, added.clipId, 3.5);
    expect(splitRes.rightClipId).not.toBeNull();
    expect(splitRes.project.clips).toHaveLength(2);

    const [left, right] = splitRes.project.clips;
    expect(left.startTime).toBe(0);
    expect(left.duration).toBe(3.5);
    expect(left.sourceStart).toBe(0);

    expect(right.startTime).toBe(3.5);
    expect(right.duration).toBe(6.5);
    expect(right.sourceStart).toBe(3.5);
  });

  it('trims clip start and end cleanly within source boundaries', () => {
    let proj = createInitialProject('Trim');
    const v1 = makeVideoAsset('v1', 8);
    const { project: p1, clipId } = addAssetToTimeline(proj, v1);

    const p2 = trimClipStart(p1, clipId, 8, 2);
    expect(p2.clips[0].startTime).toBe(2);
    expect(p2.clips[0].duration).toBe(6);
    expect(p2.clips[0].sourceStart).toBe(2);

    const p3 = trimClipEnd(p2, clipId, 8, 6.5);
    expect(p3.clips[0].duration).toBe(4.5);
  });

  it('moves clip between video tracks while resolving overlaps', () => {
    let proj = createInitialProject('Move');
    const v1 = makeVideoAsset('v1', 5);
    const v2 = makeVideoAsset('v2', 4);
    const r1 = addAssetToTimeline(proj, v1);
    const r2 = addAssetToTimeline(r1.project, v2);

    const moved = moveClip(r2.project, r2.clipId, 1, 'track-overlay');
    const movedClip = moved.clips.find((c) => c.id === r2.clipId)!;
    expect(movedClip.trackId).toBe('track-overlay');
    expect(movedClip.startTime).toBe(1);
  });

  it('rescales duration proportionally when changing speed', () => {
    let proj = createInitialProject('Speed');
    const v1 = makeVideoAsset('v1', 10);
    const r1 = addAssetToTimeline(proj, v1);
    const faster = updateClipSpeed(r1.project, r1.clipId, 10, 2);

    expect(faster.clips[0].speed).toBe(2);
    expect(faster.clips[0].duration).toBe(5);
  });

  it('snaps near targets and supports undo/redo history', () => {
    const snap = snapTimeToTargets(4.92, [0, 5, 10], 0.15);
    expect(snap).toEqual({ snapped: 5, snapLine: 5 });

    const p0 = createInitialProject('Hist');
    let hist = createHistoryState(p0);
    const v1 = makeVideoAsset('v1', 4);
    const added = addAssetToTimeline(hist.present, v1);
    hist = commitHistoryState(hist, added.project);
    hist = commitHistoryState(hist, deleteClip(hist.present, added.clipId));

    expect(hist.present.clips).toHaveLength(0);
    hist = undoHistory(hist);
    expect(hist.present.clips).toHaveLength(1);
    hist = redoHistory(hist);
    expect(hist.present.clips).toHaveLength(0);
  });

  it('finds active clip at playhead and trims head or tail to playhead cleanly', () => {
    const p0 = createInitialProject('PlayheadTrim');
    const v1 = makeVideoAsset('v1', 10);
    const added = addAssetToTimeline(p0, v1);

    const active = findTargetClipAtPlayhead(added.project, null, 3);
    expect(active?.id).toBe(added.clipId);

    const trimmedHead = trimClipHeadToPlayhead(added.project, added.clipId, 10, 2.5);
    expect(trimmedHead.clips[0].startTime).toBe(2.5);
    expect(trimmedHead.clips[0].sourceStart).toBe(2.5);

    const trimmedTail = trimClipTailToPlayhead(trimmedHead, added.clipId, 10, 6);
    expect(trimmedTail.clips[0].duration).toBe(3.5);
  });
});
