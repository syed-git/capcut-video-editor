import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import {
  Clip,
  ExportOptions,
  MediaAsset,
  ProjectSettings,
  Track,
} from '../types/editor';
import { aspectRatioDimensions } from '../utils/time';
import { renderCompositionFrame } from './renderer';
import { encodeAudioBufferToWAV, renderOfflineMixedAudio } from './audioEngine';

export interface ExportProgress {
  progress: number; // 0..100
  stage: string;
  currentFrame: number;
  totalFrames: number;
  etaSeconds: number;
}

export interface ExportResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
}

function getResolutionHeight(res: ExportOptions['resolution']): number {
  switch (res) {
    case '480p':
      return 480;
    case '720p':
      return 720;
    case '1080p':
      return 1080;
    case '2k':
      return 1440;
    case '4k':
      return 2160;
    default:
      return 1080;
  }
}

function getBitrate(quality: ExportOptions['quality'], height: number): number {
  const scale = height / 1080;
  const base =
    quality === 'low'
      ? 2_500_000
      : quality === 'recommended'
        ? 6_000_000
        : quality === 'high'
          ? 12_000_000
          : 20_000_000;
  return Math.round(base * Math.max(0.5, scale));
}

export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportTimelineVideo(params: {
  options: ExportOptions;
  project: ProjectSettings;
  tracks: Track[];
  clips: Clip[];
  assets: MediaAsset[];
  startTime: number;
  endTime: number;
  currentTime: number;
  masterVolume: number;
  masterMuted: boolean;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const {
    options,
    project,
    tracks,
    clips,
    assets,
    startTime,
    endTime,
    currentTime,
    masterVolume,
    masterMuted,
    onProgress,
    signal,
  } = params;

  const baseH = getResolutionHeight(options.resolution);
  const dims = aspectRatioDimensions(project.aspectRatio, baseH);
  // Ensure even dimensions for H.264
  const width = Math.max(2, Math.floor(dims.width / 2) * 2);
  const height = Math.max(2, Math.floor(dims.height / 2) * 2);
  const safeName = (options.fileName || 'cutstudio-export').replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'cutstudio-export';
  const duration = Math.max(0.5, endTime - startTime);

  // 1. PNG Frame Snapshot
  if (options.format === 'png') {
    onProgress({ progress: 30, stage: 'Rendering frame snapshot...', currentFrame: 1, totalFrames: 1, etaSeconds: 0 });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    await renderCompositionFrame(ctx, width, height, currentTime, project, tracks, clips, assets, { exactSeek: true });
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
    });
    onProgress({ progress: 100, stage: 'Complete', currentFrame: 1, totalFrames: 1, etaSeconds: 0 });
    return {
      blob,
      fileName: `${safeName}.png`,
      mimeType: 'image/png',
      durationSec: 0,
      sizeBytes: blob.size,
    };
  }

  // 2. Audio-only WAV
  if (options.format === 'wav') {
    onProgress({ progress: 25, stage: 'Mixing multi-track audio...', currentFrame: 0, totalFrames: 1, etaSeconds: 1 });
    const mixed = await renderOfflineMixedAudio(startTime, endTime, clips, tracks, assets, masterVolume, masterMuted, 44100);
    onProgress({ progress: 85, stage: 'Encoding WAV...', currentFrame: 1, totalFrames: 1, etaSeconds: 0 });
    const blob = encodeAudioBufferToWAV(mixed);
    onProgress({ progress: 100, stage: 'Complete', currentFrame: 1, totalFrames: 1, etaSeconds: 0 });
    return {
      blob,
      fileName: `${safeName}.wav`,
      mimeType: 'audio/wav',
      durationSec: duration,
      sizeBytes: blob.size,
    };
  }

  // 3. Try frame-accurate WebCodecs MP4 (H.264 + AAC via mp4-muxer) when format === 'mp4'
  const canUseWebCodecs =
    options.format === 'mp4' &&
    typeof window !== 'undefined' &&
    typeof (window as unknown as { VideoEncoder?: unknown }).VideoEncoder === 'function' &&
    typeof (window as unknown as { VideoFrame?: unknown }).VideoFrame === 'function';

  if (canUseWebCodecs) {
    try {
      const h264Config: VideoEncoderConfig = {
        codec: 'avc1.42002a',
        width,
        height,
        bitrate: getBitrate(options.quality, height),
        framerate: options.fps,
      };
      const support = await VideoEncoder.isConfigSupported(h264Config);
      if (support.supported) {
        return await exportViaWebCodecsMP4({
          width,
          height,
          fps: options.fps,
          bitrate: getBitrate(options.quality, height),
          safeName,
          duration,
          startTime,
          endTime,
          includeAudio: options.includeAudio,
          project,
          tracks,
          clips,
          assets,
          masterVolume,
          masterMuted,
          onProgress,
          signal,
        });
      }
    } catch (err) {
      console.warn('WebCodecs MP4 path unavailable, falling back to MediaRecorder:', err);
    }
  }

  // 4. MediaRecorder path (WebM VP9/VP8 or native MP4)
  return await exportViaMediaRecorder({
    width,
    height,
    fps: options.fps,
    bitrate: getBitrate(options.quality, height),
    format: options.format,
    safeName,
    duration,
    startTime,
    endTime,
    includeAudio: options.includeAudio,
    project,
    tracks,
    clips,
    assets,
    masterVolume,
    masterMuted,
    onProgress,
    signal,
  });
}

async function exportViaWebCodecsMP4(params: {
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  safeName: string;
  duration: number;
  startTime: number;
  endTime: number;
  includeAudio: boolean;
  project: ProjectSettings;
  tracks: Track[];
  clips: Clip[];
  assets: MediaAsset[];
  masterVolume: number;
  masterMuted: boolean;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const {
    width,
    height,
    fps,
    bitrate,
    safeName,
    duration,
    startTime,
    endTime,
    includeAudio,
    project,
    tracks,
    clips,
    assets,
    masterVolume,
    masterMuted,
    onProgress,
    signal,
  } = params;

  const totalFrames = Math.max(1, Math.ceil(duration * fps));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Check AAC audio support
  let encodeAudio = false;
  let mixedAudio: AudioBuffer | null = null;
  if (includeAudio && typeof AudioEncoder === 'function' && typeof AudioData === 'function') {
    try {
      const aSupport = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        numberOfChannels: 2,
        sampleRate: 44100,
        bitrate: 128_000,
      });
      if (aSupport.supported) {
        onProgress({ progress: 3, stage: 'Mixing audio tracks...', currentFrame: 0, totalFrames, etaSeconds: Math.ceil(duration) });
        mixedAudio = await renderOfflineMixedAudio(startTime, endTime, clips, tracks, assets, masterVolume, masterMuted, 44100);
        encodeAudio = true;
      }
    } catch {
      encodeAudio = false;
    }
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
    },
    audio: encodeAudio
      ? {
          codec: 'aac',
          numberOfChannels: 2,
          sampleRate: 44100,
        }
      : undefined,
    fastStart: 'in-memory',
  });

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => console.error('VideoEncoder error:', e),
  });

  videoEncoder.configure({
    codec: 'avc1.42002a',
    width,
    height,
    bitrate,
    framerate: fps,
  });

  let audioEncoder: AudioEncoder | null = null;
  if (encodeAudio && mixedAudio) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (e) => console.error('AudioEncoder error:', e),
    });
    audioEncoder.configure({
      codec: 'mp4a.40.2',
      numberOfChannels: 2,
      sampleRate: 44100,
      bitrate: 128_000,
    });

    // Feed planar float32 audio chunks
    const chunkSize = 4096;
    const ch0 = mixedAudio.getChannelData(0);
    const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;
    for (let offset = 0; offset < mixedAudio.length; offset += chunkSize) {
      const frames = Math.min(chunkSize, mixedAudio.length - offset);
      const planar = new Float32Array(frames * 2);
      planar.set(ch0.subarray(offset, offset + frames), 0);
      planar.set(ch1.subarray(offset, offset + frames), frames);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: 44100,
        numberOfFrames: frames,
        numberOfChannels: 2,
        timestamp: Math.round((offset / 44100) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(audioData);
      audioData.close();
    }
  }

  const startedAt = performance.now();
  const frameDurationUs = Math.round(1_000_000 / fps);

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      videoEncoder.close();
      audioEncoder?.close();
      throw new DOMException('Export cancelled', 'AbortError');
    }

    const t = startTime + i / fps;
    await renderCompositionFrame(ctx, width, height, t, project, tracks, clips, assets, { exactSeek: true });

    const frame = new VideoFrame(canvas, {
      timestamp: i * frameDurationUs,
      duration: frameDurationUs,
    });
    const keyFrame = i % fps === 0;
    videoEncoder.encode(frame, { keyFrame });
    frame.close();

    // Prevent encoder queue overflow
    if (videoEncoder.encodeQueueSize > 8) {
      await videoEncoder.flush();
    }

    if (i % 2 === 0 || i === totalFrames - 1) {
      const elapsedSec = (performance.now() - startedAt) / 1000;
      const rate = (i + 1) / Math.max(0.05, elapsedSec);
      const eta = Math.max(0, Math.ceil((totalFrames - i - 1) / Math.max(0.1, rate)));
      onProgress({
        progress: Math.min(96, Math.round(5 + ((i + 1) / totalFrames) * 90)),
        stage: `Encoding MP4 frame ${i + 1} / ${totalFrames}`,
        currentFrame: i + 1,
        totalFrames,
        etaSeconds: eta,
      });
      // Yield to UI thread
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress({ progress: 98, stage: 'Finalizing MP4 container...', currentFrame: totalFrames, totalFrames, etaSeconds: 0 });
  await videoEncoder.flush();
  videoEncoder.close();
  if (audioEncoder) {
    await audioEncoder.flush();
    audioEncoder.close();
  }
  muxer.finalize();

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  onProgress({ progress: 100, stage: 'Export complete!', currentFrame: totalFrames, totalFrames, etaSeconds: 0 });

  return {
    blob,
    fileName: `${safeName}.mp4`,
    mimeType: 'video/mp4',
    durationSec: duration,
    sizeBytes: blob.size,
  };
}

async function exportViaMediaRecorder(params: {
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  format: 'mp4' | 'webm';
  safeName: string;
  duration: number;
  startTime: number;
  endTime: number;
  includeAudio: boolean;
  project: ProjectSettings;
  tracks: Track[];
  clips: Clip[];
  assets: MediaAsset[];
  masterVolume: number;
  masterMuted: boolean;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const {
    width,
    height,
    fps,
    bitrate,
    format,
    safeName,
    duration,
    startTime,
    endTime,
    includeAudio,
    project,
    tracks,
    clips,
    assets,
    masterVolume,
    masterMuted,
    onProgress,
    signal,
  } = params;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const totalFrames = Math.max(1, Math.ceil(duration * fps));

  const stream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let audioSrc: AudioBufferSourceNode | null = null;

  if (includeAudio) {
    try {
      const mixed = await renderOfflineMixedAudio(startTime, endTime, clips, tracks, assets, masterVolume, masterMuted, 44100);
      audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      audioSrc = audioCtx.createBufferSource();
      audioSrc.buffer = mixed;
      audioSrc.connect(dest);
      dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    } catch {
      // continue without audio
    }
  }

  const preferredMimes =
    format === 'mp4'
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mimeType = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: bitrate,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start(250);
  audioSrc?.start(0);

  const startedAt = performance.now();
  const frameIntervalMs = 1000 / fps;

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      recorder.stop();
      audioSrc?.stop();
      audioCtx?.close();
      throw new DOMException('Export cancelled', 'AbortError');
    }
    const t = startTime + i / fps;
    await renderCompositionFrame(ctx, width, height, t, project, tracks, clips, assets, { exactSeek: false });

    const elapsed = performance.now() - startedAt;
    const targetMs = (i + 1) * frameIntervalMs;
    const waitMs = Math.max(0, targetMs - elapsed);
    if (waitMs > 1) {
      await new Promise((r) => setTimeout(r, waitMs));
    }

    if (i % 3 === 0 || i === totalFrames - 1) {
      onProgress({
        progress: Math.min(97, Math.round(((i + 1) / totalFrames) * 96)),
        stage: `Recording ${ext.toUpperCase()} (${i + 1}/${totalFrames} frames)`,
        currentFrame: i + 1,
        totalFrames,
        etaSeconds: Math.max(0, Math.ceil((duration - i / fps))),
      });
    }
  }

  recorder.stop();
  try {
    audioSrc?.stop();
    await audioCtx?.close();
  } catch {
    // ignore
  }

  const blob = await stopped;
  onProgress({ progress: 100, stage: 'Export complete!', currentFrame: totalFrames, totalFrames, etaSeconds: 0 });
  return {
    blob,
    fileName: `${safeName}.${ext}`,
    mimeType,
    durationSec: duration,
    sizeBytes: blob.size,
  };
}
