export interface SrtCue {
  index: number;
  startTime: number;
  duration: number;
  text: string;
}

export function parseSrtTimestamp(raw: string): number | null {
  const match = /^(\d{1,3}):(\d{2}):(\d{2})[,.](\d{1,3})$/.exec(raw.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const millis = Number(match[4].padEnd(3, '0'));
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds) || !Number.isFinite(millis)) {
    return null;
  }
  return Number((hours * 3600 + minutes * 60 + seconds + millis / 1000).toFixed(3));
}

function stripSubtitleMarkup(text: string): string {
  return text.replace(/<\/?(?:i|b|u|font)[^>]*>/gi, '').trim();
}

export function parseSrtSubtitles(rawContent: string): SrtCue[] {
  const normalized = rawContent.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: SrtCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);
    if (lines.length < 2) continue;

    let timeLineIdx = lines.findIndex((line) => line.includes('-->'));
    if (timeLineIdx === -1) continue;

    const indexCandidate = timeLineIdx > 0 ? Number(lines[timeLineIdx - 1].trim()) : cues.length + 1;
    const [startRaw, endRaw] = lines[timeLineIdx].split('-->');
    if (!startRaw || !endRaw) continue;

    const startTime = parseSrtTimestamp(startRaw);
    const endTime = parseSrtTimestamp(endRaw.trim().split(/\s+/)[0] || '');
    if (startTime === null || endTime === null || endTime <= startTime) continue;

    const body = stripSubtitleMarkup(lines.slice(timeLineIdx + 1).join('\n'));
    if (!body) continue;

    cues.push({
      index: Number.isFinite(indexCandidate) ? indexCandidate : cues.length + 1,
      startTime,
      duration: Math.max(0.2, Number((endTime - startTime).toFixed(3))),
      text: body,
    });
  }

  return cues.sort((a, b) => a.startTime - b.startTime);
}
