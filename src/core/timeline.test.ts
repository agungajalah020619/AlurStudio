import { describe, expect, it } from 'vitest';
import {
  addAssetToTimeline,
  addStickerClipToTimeline,
  addSubtitlesToTimeline,
  addTextClipToTimeline,
  commitHistoryState,
  computeClipAnimationState,
  createHistoryState,
  createInitialProject,
  deleteClip,
  findTargetClipAtPlayhead,
  isTrackCompatibleWithClip,
  moveClip,
  redoHistory,
  snapTimeToTargets,
  splitClipAtTime,
  trimClipEnd,
  trimClipHeadToPlayhead,
  trimClipStart,
  trimClipTailToPlayhead,
  undoHistory,
  updateClipAnimation,
  updateClipSpeed,
  updateStickerClip,
  updateTextClip,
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

  it('adds text clips to the overlay track at the requested time', () => {
    const { project: proj } = addTextClipToTimeline(createInitialProject('Text'), { startTime: 2 });

    expect(proj.clips).toHaveLength(1);
    const clip = proj.clips[0];
    expect(clip.trackId).toBe('track-overlay');
    expect(clip.kind).toBe('text');
    expect(clip.assetId).toBe('');
    expect(clip.startTime).toBe(2);
    expect(clip.duration).toBe(5);
    expect(clip.sourceStart).toBe(0);
    expect(clip.text?.content).toBe('Teks Anda');
    expect(clip.name).toBe('Teks Anda');
  });

  it('applies preset styles and stacks text clips without overlapping', () => {
    let proj = createInitialProject('TextStack');
    proj = addTextClipToTimeline(proj, { startTime: 0, text: { fontSize: 96, bold: true } }).project;
    proj = addTextClipToTimeline(proj, { startTime: 0 }).project;

    expect(proj.clips).toHaveLength(2);
    expect(proj.clips[0].text?.fontSize).toBe(96);
    expect(proj.clips[1].startTime).toBe(5);
  });

  it('updates text style and splits text clips keeping zero source offsets', () => {
    const added = addTextClipToTimeline(createInitialProject('TextSplit'), { startTime: 0 });

    const styled = updateTextClip(added.project, added.clipId, { content: 'Halo', color: '#ffcc00' });
    const styledClip = styled.clips.find((c) => c.id === added.clipId)!;
    expect(styledClip.text?.content).toBe('Halo');
    expect(styledClip.text?.color).toBe('#ffcc00');
    expect(styledClip.name).toBe('Teks Anda');

    const split = splitClipAtTime(styled, added.clipId, 2);
    expect(split.rightClipId).not.toBeNull();
    const [left, right] = split.project.clips;
    expect(left.duration).toBe(2);
    expect(right.startTime).toBe(2);
    expect(right.sourceStart).toBe(0);
    expect(right.text?.content).toBe('Halo');
  });

  it('trims text clip duration freely without source limits', () => {
    const added = addTextClipToTimeline(createInitialProject('TextTrim'), { startTime: 0 });

    const extended = trimClipEnd(added.project, added.clipId, 0, 12);
    expect(extended.clips[0].duration).toBe(12);

    const trimmed = trimClipStart(extended, added.clipId, 0, 3);
    expect(trimmed.clips[0].startTime).toBe(3);
    expect(trimmed.clips[0].duration).toBe(9);
    expect(trimmed.clips[0].sourceStart).toBe(0);
  });

  it('adds sticker clips to the overlay track and updates their glyph and size', () => {
    const added = addStickerClipToTimeline(createInitialProject('Sticker'), '🎉', { startTime: 1 });

    const clip = added.project.clips[0];
    expect(clip.trackId).toBe('track-overlay');
    expect(clip.kind).toBe('sticker');
    expect(clip.assetId).toBe('');
    expect(clip.startTime).toBe(1);
    expect(clip.sticker?.glyph).toBe('🎉');
    expect(clip.sticker?.size).toBe(160);

    const resized = updateStickerClip(added.project, added.clipId, { size: 240 });
    expect(resized.clips[0].sticker?.size).toBe(240);
  });

  it('keeps text and sticker clips off the audio track', () => {
    const proj = createInitialProject('Routing');
    const audioTrack = proj.tracks.find((t) => t.kind === 'audio')!;
    const overlayTrack = proj.tracks.find((t) => t.kind === 'overlay')!;

    expect(isTrackCompatibleWithClip(audioTrack, 'text')).toBe(false);
    expect(isTrackCompatibleWithClip(audioTrack, 'sticker')).toBe(false);
    expect(isTrackCompatibleWithClip(overlayTrack, 'text')).toBe(true);
    expect(isTrackCompatibleWithClip(overlayTrack, 'sticker')).toBe(true);

    const added = addStickerClipToTimeline(proj, '⭐', { startTime: 0 });
    const moved = moveClip(added.project, added.clipId, 0, 'track-audio');
    const movedClip = moved.clips.find((c) => c.id === added.clipId)!;
    expect(movedClip.trackId).toBe('track-overlay');
  });

  it('imports SRT subtitle cues cleanly positioned at the bottom and computes clip animations', () => {
    const base = createInitialProject('Subs');
    const subRes = addSubtitlesToTimeline(base, [
      { index: 1, startTime: 0.5, duration: 2, text: 'Baris pertama' },
      { index: 2, startTime: 3.0, duration: 2.5, text: 'Baris kedua' },
    ]);

    expect(subRes.addedCount).toBe(2);
    expect(subRes.project.clips[0].transform.y).toBe(34);
    expect(subRes.project.clips[0].text?.content).toBe('Baris pertama');

    const withAnim = updateClipAnimation(subRes.project, subRes.project.clips[0].id, {
      in: 'pop',
      out: 'fade',
      duration: 0.5,
    });
    const animatedClip = withAnim.clips[0];
    const startState = computeClipAnimationState(animatedClip, 0.5);
    const midState = computeClipAnimationState(animatedClip, 1.5);
    const endState = computeClipAnimationState(animatedClip, 2.45);

    expect(startState.opacityFactor).toBe(0);
    expect(midState).toEqual({ opacityFactor: 1, scaleFactor: 1 });
    expect(endState.opacityFactor).toBeLessThan(0.2);
  });
});
