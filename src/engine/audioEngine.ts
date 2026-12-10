import { Clip, MediaAsset, Track } from '../types/editor';

// Real Web Audio synthesizer + multi-track timeline audio mixer + offline renderer for export

const decodedBufferCache = new Map<string, AudioBuffer>();

function getSampleRate(): number {
  return 44100;
}

export function synthesizeProceduralAudioBuffer(
  proceduralId: string,
  durationSec: number,
  sampleRate = getSampleRate()
): AudioBuffer {
  const cacheKey = `${proceduralId}_${Math.round(durationSec * 10)}_${sampleRate}`;
  const existing = decodedBufferCache.get(cacheKey);
  if (existing) return existing;

  const length = Math.max(1, Math.floor(durationSec * sampleRate));
  const ctx = new OfflineAudioContext(2, length, sampleRate);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let l = 0;
    let r = 0;

    if (proceduralId === 'audio_lofi') {
      const bpm = 82;
      const beat = (t * bpm) / 60;
      const step = Math.floor(beat * 2) % 8;
      const chords = [261.63, 329.63, 392.0, 493.88, 220.0, 261.63, 329.63, 392.0];
      const base = chords[Math.floor(beat / 4) % 2 === 0 ? 0 : 4];
      const pad =
        Math.sin(2 * Math.PI * base * t) * 0.12 +
        Math.sin(2 * Math.PI * base * 1.25 * t) * 0.09 +
        Math.sin(2 * Math.PI * base * 1.5 * t) * 0.08;
      const beatFrac = beat % 1;
      const kick = step % 4 === 0 ? Math.sin(2 * Math.PI * (110 * Math.exp(-beatFrac * 18)) * beatFrac) * Math.exp(-beatFrac * 10) * 0.38 : 0;
      const hat = (Math.random() * 2 - 1) * Math.exp(-((beat * 2) % 1) * 35) * 0.05;
      const melFreq = chords[step];
      const melEnv = Math.exp(-((beat * 2) % 1) * 5);
      const mel = Math.sin(2 * Math.PI * melFreq * 2 * t) * melEnv * 0.09;
      l = pad + kick + hat + mel;
      r = pad * 0.96 + kick + hat * 0.8 + mel * 1.05;
    } else if (proceduralId === 'audio_synth') {
      const bpm = 118;
      const beat = (t * bpm) / 60;
      const arpNotes = [110, 130.81, 164.81, 196, 220, 196, 164.81, 130.81];
      const idx = Math.floor(beat * 4) % arpNotes.length;
      const f = arpNotes[idx];
      const saw = ((t * f) % 1) * 2 - 1;
      const env = Math.exp(-((beat * 4) % 1) * 6);
      const kick = Math.sin(2 * Math.PI * (140 * Math.exp(-(beat % 1) * 20)) * (beat % 1)) * Math.exp(-(beat % 1) * 10) * 0.4;
      const lead = Math.sin(2 * Math.PI * f * 2 * t) * env * 0.16;
      l = saw * env * 0.12 + kick + lead;
      r = saw * env * 0.1 + kick + lead * 1.1;
    } else if (proceduralId === 'audio_cinematic') {
      const swell = Math.min(1, t / Math.max(1, durationSec * 0.6));
      const drone =
        Math.sin(2 * Math.PI * 65.41 * t) * 0.22 +
        Math.sin(2 * Math.PI * 98.0 * t) * 0.16 +
        Math.sin(2 * Math.PI * 130.81 * t + Math.sin(t * 0.8)) * 0.12 +
        Math.sin(2 * Math.PI * 196.0 * t) * 0.08;
      l = drone * swell;
      r = drone * swell * (0.95 + 0.05 * Math.sin(t));
    } else if (proceduralId === 'audio_pop') {
      const bpm = 124;
      const beat = (t * bpm) / 60;
      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
      const f = notes[Math.floor(beat * 2) % notes.length];
      const pluck = Math.sin(2 * Math.PI * f * t) * Math.exp(-((beat * 2) % 1) * 8) * 0.22;
      const kick = Math.sin(2 * Math.PI * (120 * Math.exp(-(beat % 1) * 22)) * (beat % 1)) * Math.exp(-(beat % 1) * 12) * 0.38;
      l = pluck + kick;
      r = pluck * 0.92 + kick;
    } else if (proceduralId === 'sfx_whoosh') {
      const env = Math.sin((t / durationSec) * Math.PI);
      const noise = Math.random() * 2 - 1;
      const sweep = Math.sin(2 * Math.PI * (180 + 520 * env) * t) * 0.18;
      l = (noise * 0.35 + sweep) * env;
      r = (noise * 0.35 + sweep) * env;
    } else if (proceduralId === 'sfx_pop') {
      const env = Math.exp(-t * 18);
      const freq = 260 + 620 * Math.exp(-t * 25);
      l = Math.sin(2 * Math.PI * freq * t) * env * 0.6;
      r = l;
    } else if (proceduralId === 'sfx_bass_drop') {
      const env = Math.exp(-t * 2.2);
      const freq = 140 * Math.exp(-t * 2.4) + 32;
      l = Math.sin(2 * Math.PI * freq * t) * env * 0.7;
      r = l;
    } else if (proceduralId === 'sfx_ding') {
      const env = Math.exp(-t * 4.5);
      l = (Math.sin(2 * Math.PI * 880 * t) * 0.35 + Math.sin(2 * Math.PI * 1318.5 * t) * 0.25) * env;
      r = l;
    } else if (proceduralId === 'sfx_glitch') {
      const gate = Math.floor(t * 24) % 2 === 0 ? 1 : 0.15;
      l = ((Math.random() * 2 - 1) * 0.25 + Math.sin(2 * Math.PI * (420 + (Math.floor(t * 30) % 5) * 190) * t) * 0.25) * gate * Math.exp(-t * 2.5);
      r = -l * 0.85;
    } else if (proceduralId === 'sfx_camera') {
      const click1 = Math.exp(-Math.pow((t - 0.04) * 90, 2)) * (Math.random() * 2 - 1) * 0.7;
      const click2 = Math.exp(-Math.pow((t - 0.14) * 80, 2)) * (Math.random() * 2 - 1) * 0.5;
      l = click1 + click2;
      r = l;
    }

    left[i] = Math.max(-0.95, Math.min(0.95, l));
    right[i] = Math.max(-0.95, Math.min(0.95, r));
  }

  decodedBufferCache.set(cacheKey, buffer);
  return buffer;
}

export async function loadAudioBufferForAsset(asset: MediaAsset): Promise<AudioBuffer | null> {
  if (asset.proceduralId && asset.proceduralId.startsWith('audio_') || asset.proceduralId?.startsWith('sfx_')) {
    return synthesizeProceduralAudioBuffer(asset.proceduralId, asset.duration);
  }
  if (!asset.url || asset.url.startsWith('procedural://')) return null;
  const cached = decodedBufferCache.get(asset.id);
  if (cached) return cached;
  try {
    const resp = await fetch(asset.url);
    const arrayBuf = await resp.arrayBuffer();
    const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const decoded = await audioCtx.decodeAudioData(arrayBuf);
    await audioCtx.close();
    decodedBufferCache.set(asset.id, decoded);
    return decoded;
  } catch {
    return null;
  }
}

export function extractWaveformFromBuffer(buffer: AudioBuffer, bars = 80): number[] {
  const data = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(data.length / bars));
  const peaks: number[] = [];
  for (let i = 0; i < bars; i++) {
    let max = 0;
    const start = i * blockSize;
    for (let j = 0; j < blockSize && start + j < data.length; j += Math.max(1, Math.floor(blockSize / 32))) {
      const v = Math.abs(data[start + j]);
      if (v > max) max = v;
    }
    peaks.push(Math.max(0.08, Math.min(1, max)));
  }
  return peaks;
}

// Live playback Web Audio engine
class TimelineAudioPlayer {
  private ctx: AudioContext | null = null;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioBufferSourceNode[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  stopAll(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeSources = [];
    this.activeNodes = [];
  }

  async startFrom(
    startTime: number,
    clips: Clip[],
    tracks: Track[],
    assets: MediaAsset[],
    masterVolume: number,
    masterMuted: boolean
  ): Promise<void> {
    this.stopAll();
    if (masterMuted || masterVolume <= 0) return;

    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const trackMap = new Map(tracks.map((t) => [t.id, t]));
    const assetMap = new Map(assets.map((a) => [a.id, a]));

    const audioClips = clips.filter((c) => {
      if (c.type !== 'audio' && c.type !== 'video') return false;
      if (c.audio.muted || c.audio.volume <= 0) return false;
      const trk = trackMap.get(c.trackId);
      if (!trk || trk.muted) return false;
      return c.startTime + c.duration > startTime;
    });

    for (const clip of audioClips) {
      if (!clip.assetId) continue;
      const asset = assetMap.get(clip.assetId);
      if (!asset) continue;
      const buffer = await loadAudioBufferForAsset(asset);
      if (!buffer) continue;

      const trk = trackMap.get(clip.trackId)!;
      const delay = Math.max(0, clip.startTime - startTime);
      const offsetIntoClip = Math.max(0, startTime - clip.startTime);
      const remainingDuration = clip.duration - offsetIntoClip;
      if (remainingDuration <= 0.02) continue;

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      // Speed & voice effect playback rate
      let rate = clip.speed.rate || 1;
      if (clip.audio.voiceEffect === 'chipmunk') rate *= 1.45;
      else if (clip.audio.voiceEffect === 'deep') rate *= 0.72;
      if (clip.audio.pitch !== 0) {
        rate *= Math.pow(2, clip.audio.pitch / 12);
      }
      source.playbackRate.value = Math.max(0.25, Math.min(4, rate));

      // Chain: source -> EQ (low/mid/high) -> voice filter -> panner -> gain -> destination
      let tail: AudioNode = source;

      if (clip.audio.eqLow !== 0 || clip.audio.eqMid !== 0 || clip.audio.eqHigh !== 0) {
        const low = ctx.createBiquadFilter();
        low.type = 'lowshelf';
        low.frequency.value = 220;
        low.gain.value = clip.audio.eqLow;

        const mid = ctx.createBiquadFilter();
        mid.type = 'peaking';
        mid.frequency.value = 1000;
        mid.gain.value = clip.audio.eqMid;

        const high = ctx.createBiquadFilter();
        high.type = 'highshelf';
        high.frequency.value = 4000;
        high.gain.value = clip.audio.eqHigh;

        tail.connect(low);
        low.connect(mid);
        mid.connect(high);
        this.activeNodes.push(low, mid, high);
        tail = high;
      }

      if (clip.audio.voiceEffect === 'radio' || clip.audio.voiceEffect === 'megaphone') {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = clip.audio.voiceEffect === 'megaphone' ? 1800 : 1200;
        bp.Q.value = clip.audio.voiceEffect === 'megaphone' ? 2.5 : 1.4;
        tail.connect(bp);
        this.activeNodes.push(bp);
        tail = bp;
      } else if (clip.audio.voiceEffect === 'echo') {
        const delayNode = ctx.createDelay();
        delayNode.delayTime.value = 0.24;
        const fb = ctx.createGain();
        fb.gain.value = 0.35;
        tail.connect(delayNode);
        delayNode.connect(fb);
        fb.connect(delayNode);
        delayNode.connect(ctx.destination);
        this.activeNodes.push(delayNode, fb);
      }

      if (clip.audio.pan !== 0 && typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, clip.audio.pan / 100));
        tail.connect(panner);
        this.activeNodes.push(panner);
        tail = panner;
      }

      const gain = ctx.createGain();
      const baseGain = (clip.audio.volume / 100) * (trk.volume / 100) * (masterVolume / 100);
      const startAt = now + delay;
      const endAt = startAt + remainingDuration;

      gain.gain.setValueAtTime(baseGain, startAt);
      if (clip.audio.fadeIn > 0 && offsetIntoClip < clip.audio.fadeIn) {
        const fadeRemaining = clip.audio.fadeIn - offsetIntoClip;
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.linearRampToValueAtTime(baseGain, startAt + fadeRemaining);
      }
      if (clip.audio.fadeOut > 0) {
        const fadeStart = Math.max(startAt, endAt - clip.audio.fadeOut);
        gain.gain.setValueAtTime(baseGain, fadeStart);
        gain.gain.linearRampToValueAtTime(0.0001, endAt);
      }

      tail.connect(gain);
      gain.connect(ctx.destination);
      this.activeNodes.push(gain);

      const sourceOffset = (clip.trimStart + offsetIntoClip * rate) % Math.max(0.1, buffer.duration);
      try {
        source.start(startAt, sourceOffset, remainingDuration * rate);
        this.activeSources.push(source);
      } catch {
        // ignore invalid range
      }
    }
  }
}

export const timelineAudioPlayer = new TimelineAudioPlayer();

// Render mixed timeline audio offline for MP4 / WAV export
export async function renderOfflineMixedAudio(
  startTime: number,
  endTime: number,
  clips: Clip[],
  tracks: Track[],
  assets: MediaAsset[],
  masterVolume: number,
  masterMuted: boolean,
  sampleRate = 44100
): Promise<AudioBuffer> {
  const duration = Math.max(0.2, endTime - startTime);
  const offline = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);
  if (masterMuted || masterVolume <= 0) {
    return offline.startRendering();
  }

  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  for (const clip of clips) {
    if (clip.type !== 'audio' && clip.type !== 'video') continue;
    if (clip.audio.muted || clip.audio.volume <= 0 || !clip.assetId) continue;
    const trk = trackMap.get(clip.trackId);
    if (!trk || trk.muted) continue;

    const clipEnd = clip.startTime + clip.duration;
    if (clipEnd <= startTime || clip.startTime >= endTime) continue;

    const asset = assetMap.get(clip.assetId);
    if (!asset) continue;
    const buffer = await loadAudioBufferForAsset(asset);
    if (!buffer) continue;

    const src = offline.createBufferSource();
    src.buffer = buffer;
    let rate = clip.speed.rate || 1;
    if (clip.audio.voiceEffect === 'chipmunk') rate *= 1.45;
    else if (clip.audio.voiceEffect === 'deep') rate *= 0.72;
    if (clip.audio.pitch !== 0) rate *= Math.pow(2, clip.audio.pitch / 12);
    src.playbackRate.value = Math.max(0.25, Math.min(4, rate));

    const gain = offline.createGain();
    const baseGain = (clip.audio.volume / 100) * (trk.volume / 100) * (masterVolume / 100);
    const delay = Math.max(0, clip.startTime - startTime);
    const offset = Math.max(0, startTime - clip.startTime);
    const playDur = Math.min(clip.duration - offset, endTime - (startTime + delay));
    if (playDur <= 0.01) continue;

    gain.gain.setValueAtTime(baseGain, delay);
    if (clip.audio.fadeIn > 0 && offset < clip.audio.fadeIn) {
      gain.gain.setValueAtTime(0.0001, delay);
      gain.gain.linearRampToValueAtTime(baseGain, delay + (clip.audio.fadeIn - offset));
    }
    if (clip.audio.fadeOut > 0) {
      const fStart = Math.max(delay, delay + playDur - clip.audio.fadeOut);
      gain.gain.setValueAtTime(baseGain, fStart);
      gain.gain.linearRampToValueAtTime(0.0001, delay + playDur);
    }

    src.connect(gain);
    gain.connect(offline.destination);
    const srcOffset = (clip.trimStart + offset * rate) % Math.max(0.1, buffer.duration);
    src.start(delay, srcOffset, playDur * rate);
  }

  return offline.startRendering();
}

export function encodeAudioBufferToWAV(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const arrayBuffer = new ArrayBuffer(length);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, length - 8, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, buffer.length * numChannels * 2, true);

  let offset = 44;
  const channels = Array.from({ length: numChannels }, (_, i) => buffer.getChannelData(i));
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}
