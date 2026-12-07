import { describe, expect, it } from 'vitest';
import { parseSrtSubtitles, parseSrtTimestamp } from './srt';

describe('SRT parser', () => {
  it('parses SRT timestamps with comma or dot decimal separators', () => {
    expect(parseSrtTimestamp('00:00:01,250')).toBe(1.25);
    expect(parseSrtTimestamp('01:02:03.500')).toBe(3723.5);
    expect(parseSrtTimestamp('invalid')).toBeNull();
  });

  it('parses multi-line SRT blocks and strips simple formatting tags', () => {
    const sample = `\uFEFF1
00:00:00,500 --> 00:00:03,000
<i>Selamat datang</i> di
CapCut Clone

2
00:00:03,500 --> 00:00:06,250
<b>Edit video cepat</b> dan rapi
`;

    const cues = parseSrtSubtitles(sample);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toEqual({
      index: 1,
      startTime: 0.5,
      duration: 2.5,
      text: 'Selamat datang di\nCapCut Clone',
    });
    expect(cues[1]).toEqual({
      index: 2,
      startTime: 3.5,
      duration: 2.75,
      text: 'Edit video cepat dan rapi',
    });
  });
});
