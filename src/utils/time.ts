export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
  }
  return `${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export function formatShortTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${ms}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

export function aspectRatioDimensions(
  ratio: '16:9' | '9:16' | '1:1' | '4:5' | '21:9' | '4:3',
  baseHeight = 1080
): { width: number; height: number } {
  const map: Record<string, [number, number]> = {
    '16:9': [16, 9],
    '9:16': [9, 16],
    '1:1': [1, 1],
    '4:5': [4, 5],
    '21:9': [21, 9],
    '4:3': [4, 3],
  };
  const [rw, rh] = map[ratio] || [16, 9];
  if (rw >= rh) {
    const height = baseHeight;
    const width = Math.round((height * rw) / rh / 2) * 2;
    return { width, height };
  } else {
    const width = Math.round((baseHeight * rw) / rh / 2) * 2;
    // For vertical (9:16), 1080p means 1080x1920
    const vWidth = baseHeight;
    const vHeight = Math.round((vWidth * rh) / rw / 2) * 2;
    void width;
    return { width: vWidth, height: vHeight };
  }
}

export function formatSRTTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 1000);
  const pad = (n: number, d = 2) => String(n).padStart(d, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

export function parseSRT(srt: string): { startTime: number; endTime: number; text: string }[] {
  const blocks = srt.replace(/\r/g, '').trim().split(/\n\n+/);
  const cues: { startTime: number; endTime: number; text: string }[] = [];
  const toSec = (ts: string) => {
    const m = ts.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) return 0;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const [startStr, endStr] = lines[timeLineIdx].split('-->');
    const text = lines.slice(timeLineIdx + 1).join('\n');
    if (text) {
      cues.push({ startTime: toSec(startStr), endTime: toSec(endStr), text });
    }
  }
  return cues;
}
