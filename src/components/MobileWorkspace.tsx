import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Undo2,
  Redo2,
  Download,
  Scissors,
  Music,
  Type,
  Layers,
  Sparkles,
  Palette,
  SlidersHorizontal,
  Smile,
  Blend,
  Ratio,
  LayoutTemplate,
  Plus,
  Diamond,
  Trash2,
  Gauge,
  Wand2,
  Shapes,
  Copy,
  Snowflake,
  RotateCw,
  FlipHorizontal,
  Volume2,
  VolumeX,
  Mic,
  Check,
  ChevronLeft,
  Smartphone,
  Monitor,
  Share,
  Upload,
} from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import {
  AnimationComboType,
  AnimationInType,
  AnimationOutType,
  AspectRatio,
  BlendMode,
  Clip,
  MaskType,
  MediaAsset,
  SpeedCurvePreset,
  VoiceEffectType,
} from '../types/editor';
import {
  FILTER_PRESETS,
  SPEED_CURVE_PRESETS,
  STICKER_PRESETS,
  TEXT_TEMPLATES,
  TRANSITION_PRESETS,
  VIDEO_EFFECT_PRESETS,
} from '../data/presets';
import { evaluateClipTransformAndColor, renderCompositionFrame } from '../engine/renderer';
import { extractWaveformFromBuffer, loadAudioBufferForAsset, timelineAudioPlayer } from '../engine/audioEngine';
import { getProceduralThumbnail } from '../engine/proceduralMedia';
import { formatShortTime, uid } from '../utils/time';
import { isNativeApp, nativeHaptic } from '../utils/nativeBridge';

type MobileSheet =
  | null
  | 'edit'
  | 'keyframes'
  | 'cutout'
  | 'mask'
  | 'transform'
  | 'animation'
  | 'speed'
  | 'audio'
  | 'text'
  | 'overlay'
  | 'effects'
  | 'filters'
  | 'adjust'
  | 'stickers'
  | 'transitions'
  | 'ratio'
  | 'templates'
  | 'media'
  | 'install';

interface MobileWorkspaceProps {
  onSwitchDesktop: () => void;
}

export const MobileWorkspace: React.FC<MobileWorkspaceProps> = ({ onSwitchDesktop }) => {
  const {
    project,
    tracks,
    clips,
    mediaAssets,
    currentTime,
    setCurrentTime,
    isPlaying,
    setIsPlaying,
    togglePlay,
    masterMuted,
    setMasterMuted,
    masterVolume,
    zoom,
    setZoom,
    selectedClipId,
    setSelectedClipId,
    past,
    future,
    undo,
    redo,
    setAspectRatio,
    setExportModalOpen,
    setRecorderModalOpen,
    addMediaAsset,
    addClipFromAsset,
    addTextClip,
    addStickerClip,
    addEffectClip,
    addAdjustmentClip,
    addCaptionCues,
    updateClip,
    moveClip,
    trimClip,
    splitAllAtPlayhead,
    deleteClip,
    duplicateClip,
    freezeFrameAtPlayhead,
    detachAudio,
    addOrUpdateKeyframe,
    removeKeyframe,
    loadTemplate,
    getTimelineDuration,
    pushHistory,
    showToast,
  } = useEditorStore();

  const [sheet, setSheet] = useState<MobileSheet>(null);
  const [animTab, setAnimTab] = useState<'in' | 'out' | 'combo'>('in');
  const [snapX, setSnapX] = useState(false);
  const [snapY, setSnapY] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<'video' | 'overlay' | 'audio'>('video');

  const isNative = isNativeApp();
  const isStandalone =
    isNative ||
    (typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true));

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) ?? null,
    [clips, selectedClipId]
  );

  const totalDuration = getTimelineDuration();
  const previewScale = Math.min(1, 720 / Math.max(project.width, project.height));
  const canvasW = Math.max(2, Math.round((project.width * previewScale) / 2) * 2);
  const canvasH = Math.max(2, Math.round((project.height * previewScale) / 2) * 2);

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      timelineAudioPlayer.stopAll();
      return;
    }
    const state = useEditorStore.getState();
    timelineAudioPlayer.startFrom(
      state.currentTime,
      state.clips,
      state.tracks,
      state.mediaAssets,
      state.masterVolume,
      state.masterMuted
    );

    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const s = useEditorStore.getState();
      if (!s.isPlaying) return;
      const dur = s.getTimelineDuration();
      let nextTime = s.currentTime + dt;
      if (nextTime >= dur) {
        nextTime = 0;
        timelineAudioPlayer.startFrom(0, s.clips, s.tracks, s.mediaAssets, s.masterVolume, s.masterMuted);
      }
      s.setCurrentTime(nextTime);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      timelineAudioPlayer.stopAll();
    };
  }, [isPlaying]);

  // Render preview frame
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderCompositionFrame(ctx, canvasW, canvasH, currentTime, project, tracks, clips, mediaAssets, {
      exactSeek: false,
      showSafeZones: false,
    }).catch(() => {});
  }, [canvasW, canvasH, currentTime, project, tracks, clips, mediaAssets]);

  // Upload from iPhone Photos / Files
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file);
      const isVideo = file.type.startsWith('video/');
      const isAudio = file.type.startsWith('audio/');
      const isImage = file.type.startsWith('image/');
      if (!isVideo && !isAudio && !isImage) continue;

      const asset: MediaAsset = {
        id: uid('asset'),
        name: file.name,
        type: isVideo ? 'video' : isAudio ? 'audio' : 'image',
        url,
        duration: isImage ? 5 : 10,
        category: 'Imported',
      };

      if (isVideo) {
        await new Promise<void>((resolve) => {
          const v = document.createElement('video');
          v.src = url;
          v.muted = true;
          v.playsInline = true;
          v.preload = 'metadata';
          v.onloadedmetadata = () => {
            asset.duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 10;
            v.currentTime = Math.min(0.4, asset.duration / 2);
          };
          v.onseeked = () => {
            try {
              const c = document.createElement('canvas');
              c.width = 200;
              c.height = 112;
              c.getContext('2d')?.drawImage(v, 0, 0, 200, 112);
              asset.thumbnail = c.toDataURL('image/jpeg', 0.7);
            } catch {
              // ignore
            }
            resolve();
          };
          v.onerror = () => resolve();
          window.setTimeout(resolve, 1500);
        });
      } else if (isImage) {
        asset.thumbnail = url;
      } else if (isAudio) {
        const buf = await loadAudioBufferForAsset(asset);
        if (buf) {
          asset.duration = buf.duration;
          asset.waveform = extractWaveformFromBuffer(buf, 48);
        }
      }
      addMediaAsset(asset);
      addClipFromAsset(asset.id, undefined, isAudio ? 'audio' : uploadTargetRef.current);
    }
    setSheet(null);
  };

  // Touch drag selected visual clip on preview canvas
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!selectedClip || selectedClip.type === 'audio' || selectedClip.type === 'effect' || selectedClip.type === 'adjustment') {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = selectedClip.transform.x;
    const origY = selectedClip.transform.y;
    e.currentTarget.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      let nx = origX + (ev.clientX - startX) / rect.width;
      let ny = origY + (ev.clientY - startY) / rect.height;
      const sx = Math.abs(nx) < 0.03;
      const sy = Math.abs(ny) < 0.03;
      if (sx) nx = 0;
      if (sy) ny = 0;
      setSnapX(sx);
      setSnapY(sy);
      updateClip(selectedClip.id, (c) => ({
        ...c,
        transform: { ...c.transform, x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) },
      }));
    };

    const onUp = () => {
      setSnapX(false);
      setSnapY(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Pointer-based timeline ruler scrub (works smoothly on iPhone touch + mouse)
  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setIsPlaying(false);
    const update = (clientX: number) => {
      setCurrentTime(Math.max(0, (clientX - rect.left) / zoom));
    };
    update(e.clientX);
    const onMove = (ev: PointerEvent) => update(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Pointer-based clip drag
  const handleClipPointerDown = (e: React.PointerEvent, clip: Clip) => {
    e.stopPropagation();
    setSelectedClipId(clip.id);
    const startX = e.clientX;
    const origStart = clip.startTime;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) > 6) {
        pushHistory();
        moved = true;
      }
      if (moved) {
        moveClip(clip.id, Math.max(0, origStart + dx / zoom));
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Pointer-based touch trim handle
  const handleTrimPointerDown = (e: React.PointerEvent, clip: Clip, edge: 'left' | 'right') => {
    e.stopPropagation();
    pushHistory();
    const startX = e.clientX;
    const origStart = clip.startTime;
    const origDur = clip.duration;
    const origTrim = clip.trimStart;

    const onMove = (ev: PointerEvent) => {
      const dt = (ev.clientX - startX) / zoom;
      if (edge === 'right') {
        trimClip(clip.id, origStart, Math.max(0.25, origDur + dt), origTrim);
      } else {
        const clamped = Math.min(origDur - 0.25, Math.max(-origStart, dt));
        trimClip(clip.id, origStart + clamped, origDur - clamped, Math.max(0, origTrim + clamped * (clip.speed.rate || 1)));
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const quickAddKeyframe = () => {
    if (!selectedClip) {
      showToast('Tap a clip on the timeline first');
      return;
    }
    const evalNow = evaluateClipTransformAndColor(
      selectedClip,
      Math.max(0, Math.min(selectedClip.duration, currentTime - selectedClip.startTime))
    );
    nativeHaptic('medium');
    addOrUpdateKeyframe(selectedClip.id, {
      x: evalNow.transform.x,
      y: evalNow.transform.y,
      scaleX: evalNow.transform.scaleX,
      scaleY: evalNow.transform.scaleY,
      rotation: evalNow.transform.rotation,
      opacity: evalNow.transform.opacity,
    });
  };

  const timelineDur = Math.max(16, totalDuration + 6);
  const totalWidthPx = Math.ceil(timelineDur * zoom);

  return (
    <div className="h-[100dvh] w-screen bg-[#0c0c10] text-white flex flex-col overflow-hidden safe-top safe-bottom">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,image/*,audio/*"
        className="hidden"
        onChange={(e) => handleFileUpload(e.target.files)}
      />

      {/* CapCut Mobile Top Bar */}
      <header className="h-12 px-3 bg-[#111116] border-b border-[#22222e] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#00e5d4] to-[#0284c7] flex items-center justify-center">
            <Scissors className="w-4 h-4 text-[#09090b] stroke-[2.5]" />
          </div>
          <span className="font-extrabold text-sm tracking-tight">
            Cut<span className="text-[#00e5d4]">Studio</span>
          </span>
          {!isStandalone && (
            <button
              onClick={() => setSheet('install')}
              className="ml-1 px-2 py-0.5 rounded-full bg-[#00e5d4]/15 border border-[#00e5d4]/40 text-[#00e5d4] text-[10px] font-bold flex items-center gap-1"
            >
              <Smartphone className="w-3 h-3" /> Install
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSheet('ratio')}
            className="px-2 py-1 rounded-md bg-[#1c1c26] border border-[#2c2c3a] text-[11px] font-bold text-[#d4d4e0]"
          >
            {project.aspectRatio}
          </button>
          {!isNative && (
            <button
              onClick={onSwitchDesktop}
              title="Switch to Desktop Studio Layout"
              className="p-1.5 rounded-md bg-[#1c1c26] text-[#9898ad] hover:text-white"
            >
              <Monitor className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => {
              nativeHaptic('light');
              setExportModalOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-full bg-[#00e5d4] active:scale-95 text-[#09090b] text-xs font-extrabold flex items-center gap-1 shadow-md shadow-[#00e5d4]/25"
          >
            <Download className="w-3.5 h-3.5 stroke-[2.5]" />
            Export
          </button>
        </div>
      </header>

      {/* Top Section: Video Preview Canvas */}
      <div className="flex-1 min-h-[190px] bg-black flex items-center justify-center p-2 relative overflow-hidden">
        <div
          className="relative flex items-center justify-center max-h-full max-w-full shadow-2xl"
          style={{
            aspectRatio: `${project.width} / ${project.height}`,
            height: project.height >= project.width ? '100%' : 'auto',
            width: project.width > project.height ? '100%' : 'auto',
          }}
        >
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            onPointerDown={handleCanvasPointerDown}
            className="w-full h-full block rounded-md touch-none"
          />
          {snapX && <div className="absolute inset-y-0 left-1/2 w-px bg-[#00e5d4] pointer-events-none" />}
          {snapY && <div className="absolute inset-x-0 top-1/2 h-px bg-[#00e5d4] pointer-events-none" />}
        </div>
      </div>

      {/* CapCut Mobile Mid Playback Bar */}
      <div className="h-10 px-3 bg-[#121218] border-y border-[#22222e] flex items-center justify-between shrink-0">
        <div className="font-mono-time text-[11px] flex items-center gap-1">
          <span className="text-[#00e5d4] font-bold">{formatShortTime(currentTime)}</span>
          <span className="text-[#56566a]">/</span>
          <span className="text-[#8e8ea3]">{formatShortTime(totalDuration)}</span>
        </div>

        <button
          onClick={togglePlay}
          className="w-8 h-8 rounded-full bg-[#00e5d4] active:scale-95 text-[#09090b] flex items-center justify-center shadow"
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        <div className="flex items-center gap-1">
          <button
            onClick={quickAddKeyframe}
            title="Add Keyframe at Playhead"
            className="p-1.5 rounded-md bg-amber-500/15 text-amber-400 active:scale-95"
          >
            <Diamond className="w-3.5 h-3.5 fill-amber-400" />
          </button>
          <button
            onClick={undo}
            disabled={past.length === 0}
            className="p-1.5 rounded text-[#a1a1b5] disabled:opacity-30"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            className="p-1.5 rounded text-[#a1a1b5] disabled:opacity-30"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setMasterMuted(!masterMuted)}
            className="p-1.5 rounded text-[#a1a1b5]"
          >
            {masterMuted || masterVolume === 0 ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Middle Section: Touch Multi-Track Timeline */}
      <div className="h-[195px] bg-[#0e0e14] flex flex-col shrink-0 relative">
        <div className="flex-1 overflow-auto relative">
          <div style={{ width: totalWidthPx }} className="relative min-h-full">
            {/* Touch-Scrubbable Time Ruler */}
            <div
              onPointerDown={handleRulerPointerDown}
              className="h-6 bg-[#15151e] border-b border-[#242432] sticky top-0 z-20 touch-none relative"
            >
              {Array.from({ length: Math.ceil(timelineDur / 2) + 1 }, (_, i) => i * 2).map((t) => (
                <div
                  key={t}
                  style={{ left: t * zoom }}
                  className="absolute top-0 bottom-0 border-l border-[#2c2c3c] pl-1 text-[9px] font-mono-time text-[#7c7c92] flex items-center pointer-events-none"
                >
                  {formatShortTime(t)}
                </div>
              ))}
            </div>

            {/* Tracks */}
            {tracks.map((trk) => {
              const trkClips = clips.filter((c) => c.trackId === trk.id);
              const laneH = trk.type === 'video' ? 46 : trk.type === 'overlay' ? 38 : 30;
              return (
                <div
                  key={trk.id}
                  style={{ height: laneH }}
                  className="border-b border-[#1c1c26] relative"
                >
                  <span className="sticky left-1.5 top-0.5 text-[8.5px] uppercase tracking-wider text-[#58586e] pointer-events-none z-10 inline-block">
                    {trk.name}
                  </span>
                  {trkClips.map((clip) => {
                    const isSel = clip.id === selectedClipId;
                    const leftPx = clip.startTime * zoom;
                    const widthPx = Math.max(24, clip.duration * zoom);
                    return (
                      <div
                        key={clip.id}
                        onPointerDown={(e) => handleClipPointerDown(e, clip)}
                        style={{
                          left: leftPx,
                          width: widthPx,
                          backgroundColor: `${clip.colorTag}32`,
                          borderColor: isSel ? '#ffffff' : `${clip.colorTag}99`,
                        }}
                        className={`absolute top-0.5 bottom-0.5 rounded-md border-2 overflow-hidden touch-none ${
                          isSel ? 'z-20 shadow-lg shadow-[#00e5d4]/20' : 'z-10'
                        }`}
                      >
                        <div className="px-2 py-0.5 text-[10px] font-bold text-white truncate pointer-events-none">
                          {clip.type === 'text' ? clip.textStyle?.content || clip.name : clip.name}
                        </div>

                        {/* Gold Keyframe Diamonds */}
                        {clip.keyframes.map((kf) => (
                          <div
                            key={kf.id}
                            style={{ left: Math.max(6, Math.min(widthPx - 6, kf.time * zoom)) }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedClipId(clip.id);
                              setCurrentTime(clip.startTime + kf.time);
                            }}
                            className="w-2.5 h-2.5 bg-amber-400 border border-black rotate-45 absolute bottom-1 -translate-x-1/2 z-20"
                          />
                        ))}

                        {/* Large White Touch Trim Handles when selected */}
                        {isSel && (
                          <>
                            <div
                              onPointerDown={(e) => handleTrimPointerDown(e, clip, 'left')}
                              className="absolute left-0 top-0 bottom-0 w-3.5 bg-white text-black flex items-center justify-center touch-none z-30"
                            >
                              <div className="w-0.5 h-3 bg-black rounded" />
                            </div>
                            <div
                              onPointerDown={(e) => handleTrimPointerDown(e, clip, 'right')}
                              className="absolute right-0 top-0 bottom-0 w-3.5 bg-white text-black flex items-center justify-center touch-none z-30"
                            >
                              <div className="w-0.5 h-3 bg-black rounded" />
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead */}
            <div
              style={{ left: currentTime * zoom }}
              className="absolute top-0 bottom-0 w-0.5 bg-white z-30 pointer-events-none"
            >
              <div className="w-3 h-3 bg-[#00e5d4] -translate-x-1/2 rounded-full border-2 border-white shadow" />
            </div>
          </div>
        </div>

        {/* Floating + Add Media Button (CapCut Mobile signature!) */}
        <button
          onClick={() => setSheet('media')}
          className="absolute right-3 bottom-3 z-30 w-9 h-9 rounded-full bg-white text-[#09090b] shadow-xl flex items-center justify-center active:scale-95"
          title="Add Video / Photo"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </button>

        {/* Timeline Zoom Quick Pills */}
        <div className="absolute left-2 bottom-2 z-30 flex items-center gap-1 bg-[#14141c]/90 border border-[#282838] rounded-full px-1.5 py-0.5">
          <button onClick={() => setZoom(zoom - 20)} className="px-1.5 text-xs font-bold text-[#9898ad]">
            −
          </button>
          <span className="text-[9px] text-[#7c7c92] font-mono-time">ZOOM</span>
          <button onClick={() => setZoom(zoom + 20)} className="px-1.5 text-xs font-bold text-[#9898ad]">
            +
          </button>
        </div>
      </div>

      {/* Slide-Up Tool Sheet (over bottom bar, preview stays visible!) */}
      {sheet && (
        <div className="bg-[#15151e] border-t border-[#2b2b3a] max-h-[38vh] flex flex-col shrink-0 z-40">
          <div className="px-3 py-2 border-b border-[#242432] flex items-center justify-between">
            <button
              onClick={() => setSheet(sheet === 'keyframes' || sheet === 'cutout' || sheet === 'mask' || sheet === 'transform' || sheet === 'animation' || sheet === 'speed' ? 'edit' : null)}
              className="flex items-center gap-1 text-xs font-bold text-[#d4d4e0] capitalize"
            >
              <ChevronLeft className="w-4 h-4 text-[#00e5d4]" />
              {sheet === 'install' ? 'Install on iPhone 15' : sheet}
            </button>
            <button
              onClick={() => setSheet(null)}
              className="px-2.5 py-1 rounded-full bg-[#00e5d4] text-[#09090b] text-[11px] font-bold flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" /> Done
            </button>
          </div>

          <div className="p-3 overflow-y-auto space-y-3 text-xs">
            {/* INSTALL ON IPHONE 15 GUIDE */}
            {sheet === 'install' && (
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-white">Install CutStudio as a Full-Screen App on iPhone 15</div>
                <ol className="space-y-1.5 text-[11px] text-[#c8c8d8] list-decimal list-inside">
                  <li>Open your deployed Render URL in <strong>Safari</strong> on iPhone 15.</li>
                  <li>
                    Tap the <Share className="w-3.5 h-3.5 inline text-[#00e5d4] mx-0.5" /> <strong>Share</strong> button at the bottom of Safari.
                  </li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.</li>
                  <li>Launch <strong>CutStudio</strong> from your Home Screen — runs full-screen with Dynamic Island support!</li>
                </ol>
              </div>
            )}

            {/* EDIT SUB-BAR (CapCut's core clip tools) */}
            {sheet === 'edit' && (
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Split', icon: Scissors, action: () => splitAllAtPlayhead() },
                  { label: 'Keyframes', icon: Diamond, action: () => setSheet('keyframes') },
                  { label: 'BG Remove', icon: Wand2, action: () => setSheet('cutout') },
                  { label: 'Mask', icon: Shapes, action: () => setSheet('mask') },
                  { label: 'Animation', icon: Sparkles, action: () => setSheet('animation') },
                  { label: 'Speed', icon: Gauge, action: () => setSheet('speed') },
                  { label: 'Transform', icon: SlidersHorizontal, action: () => setSheet('transform') },
                  { label: 'Audio/FX', icon: Volume2, action: () => setSheet('audio') },
                  { label: 'Freeze', icon: Snowflake, action: () => selectedClip && freezeFrameAtPlayhead(selectedClip.id) },
                  { label: 'Rotate 90°', icon: RotateCw, action: () => selectedClip && updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, rotation: (c.transform.rotation + 90) % 360 } }), true) },
                  { label: 'Mirror', icon: FlipHorizontal, action: () => selectedClip && updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, flipH: !c.transform.flipH } }), true) },
                  { label: 'Duplicate', icon: Copy, action: () => selectedClip && duplicateClip(selectedClip.id) },
                  { label: 'Extract Aud', icon: Music, action: () => selectedClip && detachAudio(selectedClip.id) },
                  { label: 'Delete', icon: Trash2, action: () => selectedClip && deleteClip(selectedClip.id) },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      onClick={item.action}
                      className="p-2.5 rounded-xl bg-[#1c1c28] active:bg-[#2a2a3c] flex flex-col items-center gap-1"
                    >
                      <Icon className="w-4 h-4 text-[#00e5d4]" />
                      <span className="text-[10px] font-semibold text-[#e2e2ee]">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* KEYFRAMES SHEET */}
            {sheet === 'keyframes' && selectedClip && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-amber-300 font-bold">Keyframes ({selectedClip.keyframes.length})</span>
                  <button
                    onClick={quickAddKeyframe}
                    className="px-3 py-1 rounded-full bg-amber-400 text-black text-[11px] font-bold"
                  >
                    + Add Keyframe ◆
                  </button>
                </div>
                <MobileSlider
                  label="Scale"
                  value={Math.round(selectedClip.transform.scaleX * 100)}
                  min={15}
                  max={260}
                  unit="%"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, scaleX: v / 100, scaleY: v / 100 } }))}
                />
                <MobileSlider
                  label="Rotation"
                  value={selectedClip.transform.rotation}
                  min={-180}
                  max={180}
                  unit="°"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, rotation: v } }))}
                />
                <MobileSlider
                  label="Opacity"
                  value={selectedClip.transform.opacity}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, opacity: v } }))}
                />
                {selectedClip.keyframes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedClip.keyframes.map((kf) => (
                      <div key={kf.id} className="flex items-center gap-1.5 bg-[#222232] px-2 py-1 rounded-full text-[10px]">
                        <button onClick={() => setCurrentTime(selectedClip.startTime + kf.time)} className="text-amber-300 font-mono-time">
                          ◆ {kf.time.toFixed(2)}s
                        </button>
                        <button onClick={() => removeKeyframe(selectedClip.id, kf.id)} className="text-rose-400">
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* BG REMOVAL & CHROMA KEY SHEET */}
            {sheet === 'cutout' && selectedClip && (
              <div className="space-y-3">
                <label className="flex items-center justify-between bg-[#1d1d29] p-2.5 rounded-lg">
                  <span className="font-bold text-white">Smart BG Removal (Auto Cutout)</span>
                  <input
                    type="checkbox"
                    checked={selectedClip.chromaKey.smartCutout}
                    onChange={(e) =>
                      updateClip(selectedClip.id, (c) => ({
                        ...c,
                        chromaKey: { ...c.chromaKey, smartCutout: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#00e5d4]"
                  />
                </label>

                <label className="flex items-center justify-between bg-[#1d1d29] p-2.5 rounded-lg">
                  <span className="font-bold text-white">Chroma Key (Green Screen)</span>
                  <input
                    type="checkbox"
                    checked={selectedClip.chromaKey.enabled}
                    onChange={(e) =>
                      updateClip(selectedClip.id, (c) => ({
                        ...c,
                        chromaKey: { ...c.chromaKey, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#00e5d4]"
                  />
                </label>

                <div className="flex items-center justify-between">
                  <span className="text-[#9898ad]">Key Color</span>
                  <div className="flex items-center gap-2">
                    {['#00ff00', '#0000ff', '#000000'].map((hex) => (
                      <button
                        key={hex}
                        onClick={() => updateClip(selectedClip.id, (c) => ({ ...c, chromaKey: { ...c.chromaKey, color: hex, enabled: true } }))}
                        style={{ backgroundColor: hex }}
                        className="w-6 h-6 rounded-full border border-white/40"
                      />
                    ))}
                    <input
                      type="color"
                      value={selectedClip.chromaKey.color}
                      onChange={(e) => updateClip(selectedClip.id, (c) => ({ ...c, chromaKey: { ...c.chromaKey, color: e.target.value, enabled: true } }))}
                      className="w-8 h-6 rounded"
                    />
                  </div>
                </div>

                <MobileSlider
                  label="Strength"
                  value={selectedClip.chromaKey.tolerance}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, chromaKey: { ...c.chromaKey, tolerance: v } }))}
                />
                <MobileSlider
                  label="Edge Feather"
                  value={selectedClip.chromaKey.feather}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, chromaKey: { ...c.chromaKey, feather: v } }))}
                />
              </div>
            )}

            {/* MASK SHEET */}
            {sheet === 'mask' && selectedClip && (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-1.5">
                  {(['none', 'split', 'horizontal', 'mirror', 'circle', 'rectangle', 'heart', 'star'] as MaskType[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => updateClip(selectedClip.id, (c) => ({ ...c, mask: { ...c.mask, type: m } }))}
                      className={`py-2 rounded-lg text-[10.5px] font-bold capitalize border ${
                        selectedClip.mask.type === m
                          ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                          : 'bg-[#1c1c28] border-[#2a2a3a] text-[#b4b4c8]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {selectedClip.mask.type !== 'none' && (
                  <>
                    <MobileSlider
                      label="Size"
                      value={Math.round(selectedClip.mask.width * 100)}
                      min={15}
                      max={100}
                      unit="%"
                      onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, mask: { ...c.mask, width: v / 100, height: v / 100 } }))}
                    />
                    <MobileSlider
                      label="Feather"
                      value={selectedClip.mask.feather}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, mask: { ...c.mask, feather: v } }))}
                    />
                    <label className="flex items-center justify-between text-[11px]">
                      <span>Invert Mask</span>
                      <input
                        type="checkbox"
                        checked={selectedClip.mask.invert}
                        onChange={(e) => updateClip(selectedClip.id, (c) => ({ ...c, mask: { ...c.mask, invert: e.target.checked } }))}
                        className="accent-[#00e5d4] w-4 h-4"
                      />
                    </label>
                  </>
                )}
              </div>
            )}

            {/* TRANSFORM & BLEND SHEET */}
            {sheet === 'transform' && selectedClip && (
              <div className="space-y-2.5">
                <MobileSlider
                  label="Scale"
                  value={Math.round(selectedClip.transform.scaleX * 100)}
                  min={15}
                  max={280}
                  unit="%"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, scaleX: v / 100, scaleY: v / 100 } }))}
                />
                <MobileSlider
                  label="Rotation"
                  value={selectedClip.transform.rotation}
                  min={-180}
                  max={180}
                  unit="°"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, rotation: v } }))}
                />
                <MobileSlider
                  label="Opacity"
                  value={selectedClip.transform.opacity}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, opacity: v } }))}
                />
                <div className="flex items-center justify-between">
                  <span className="text-[#9898ad]">Blend Mode</span>
                  <select
                    value={selectedClip.transform.blendMode}
                    onChange={(e) => updateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, blendMode: e.target.value as BlendMode } }))}
                    className="bg-[#1e1e2a] border border-[#2f2f40] rounded px-2 py-1 text-xs"
                  >
                    <option value="source-over">Normal</option>
                    <option value="screen">Screen</option>
                    <option value="overlay">Overlay</option>
                    <option value="multiply">Multiply</option>
                    <option value="lighten">Lighten</option>
                    <option value="hard-light">Hard Light</option>
                  </select>
                </div>
              </div>
            )}

            {/* ANIMATION SHEET */}
            {sheet === 'animation' && selectedClip && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-1 bg-[#101016] p-1 rounded-lg">
                  {(['in', 'out', 'combo'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setAnimTab(t)}
                      className={`py-1 rounded text-[11px] font-bold uppercase ${
                        animTab === t ? 'bg-[#00e5d4] text-black' : 'text-[#8e8ea3]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(animTab === 'in'
                    ? (['none', 'fadeIn', 'zoomIn', 'slideUp', 'slideLeft', 'bounceIn', 'popIn', 'spinIn', 'glitchIn', 'blurIn', 'typewriter'] as AnimationInType[])
                    : animTab === 'out'
                      ? (['none', 'fadeOut', 'zoomOut', 'shrinkOut', 'slideDown', 'slideRight', 'spinOut', 'blurOut'] as AnimationOutType[])
                      : (['none', 'pendulum', 'pulse', 'float', 'jitter', 'wobble', 'spin', 'heartbeat', 'wave'] as AnimationComboType[])
                  ).map((id) => {
                    const active =
                      animTab === 'in'
                        ? selectedClip.animation.inType === id
                        : animTab === 'out'
                          ? selectedClip.animation.outType === id
                          : selectedClip.animation.comboType === id;
                    return (
                      <button
                        key={id}
                        onClick={() =>
                          updateClip(selectedClip.id, (c) => ({
                            ...c,
                            animation:
                              animTab === 'in'
                                ? { ...c.animation, inType: id as AnimationInType }
                                : animTab === 'out'
                                  ? { ...c.animation, outType: id as AnimationOutType }
                                  : { ...c.animation, comboType: id as AnimationComboType },
                          }))
                        }
                        className={`py-2 rounded-lg text-[10.5px] font-semibold border ${
                          active
                            ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                            : 'bg-[#1c1c28] border-[#2a2a3a] text-[#d4d4e0]'
                        }`}
                      >
                        {id}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SPEED & SPEED CURVE SHEET */}
            {sheet === 'speed' && selectedClip && (
              <div className="space-y-3">
                <MobileSlider
                  label="Playback Speed"
                  value={selectedClip.speed.rate}
                  min={0.2}
                  max={6}
                  step={0.1}
                  unit="x"
                  onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, speed: { ...c.speed, rate: v, curvePreset: 'none' } }))}
                />
                <div className="text-[10.5px] font-bold text-[#9898ad]">Speed Curve Presets</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['none', 'montage', 'hero', 'bullet', 'jumpCut', 'flashIn', 'flashOut'] as SpeedCurvePreset[]).map((p) => (
                    <button
                      key={p}
                      onClick={() =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          speed: { ...c.speed, curvePreset: p, curvePoints: SPEED_CURVE_PRESETS[p].map((pt) => ({ ...pt })) },
                        }))
                      }
                      className={`py-1.5 rounded-lg text-[10px] font-bold capitalize border ${
                        selectedClip.speed.curvePreset === p
                          ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                          : 'bg-[#1c1c28] border-[#2a2a3a] text-[#c8c8d8]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* AUDIO SHEET */}
            {sheet === 'audio' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      uploadTargetRef.current = 'audio';
                      fileInputRef.current?.click();
                    }}
                    className="py-2 rounded-lg bg-[#00e5d4] text-black font-bold flex items-center justify-center gap-1"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import Audio
                  </button>
                  <button
                    onClick={() => setRecorderModalOpen(true)}
                    className="py-2 rounded-lg bg-rose-600 text-white font-bold flex items-center justify-center gap-1"
                  >
                    <Mic className="w-3.5 h-3.5" /> Voiceover
                  </button>
                </div>
                {selectedClip && (
                  <>
                    <MobileSlider
                      label="Clip Volume"
                      value={selectedClip.audio.volume}
                      min={0}
                      max={200}
                      unit="%"
                      onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, audio: { ...c.audio, volume: v } }))}
                    />
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['none', 'chipmunk', 'deep', 'robot', 'echo', 'radio', 'megaphone', 'tremolo'] as VoiceEffectType[]).map((ve) => (
                        <button
                          key={ve}
                          onClick={() => updateClip(selectedClip.id, (c) => ({ ...c, audio: { ...c.audio, voiceEffect: ve } }))}
                          className={`py-1.5 rounded text-[10px] font-bold capitalize border ${
                            selectedClip.audio.voiceEffect === ve
                              ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                              : 'bg-[#1c1c28] border-[#2a2a3a] text-[#c8c8d8]'
                          }`}
                        >
                          {ve}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <div className="space-y-1.5">
                  {mediaAssets
                    .filter((a) => a.type === 'audio')
                    .map((a) => (
                      <div key={a.id} className="flex items-center justify-between bg-[#1b1b26] px-2.5 py-2 rounded-lg">
                        <span className="truncate text-xs font-medium">{a.name}</span>
                        <button
                          onClick={() => {
                            addClipFromAsset(a.id, undefined, 'audio');
                            setSheet(null);
                          }}
                          className="px-2.5 py-1 rounded bg-[#00e5d4] text-black text-[10px] font-bold"
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* TEXT & CAPTIONS SHEET */}
            {sheet === 'text' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => addTextClip()}
                    className="py-2 rounded-lg bg-[#00e5d4] text-black font-bold"
                  >
                    + Add Text
                  </button>
                  <button
                    onClick={() =>
                      addCaptionCues([
                        { startTime: 0.2, endTime: 2.8, text: 'Edited with CutStudio Mobile' },
                        { startTime: 3.0, endTime: 5.8, text: 'Keyframes • Masks • BG Removal' },
                      ])
                    }
                    className="py-2 rounded-lg bg-[#232336] text-[#00e5d4] font-bold"
                  >
                    + Auto Captions
                  </button>
                </div>
                {selectedClip?.textStyle && (
                  <div className="space-y-2 bg-[#1b1b26] p-2.5 rounded-lg">
                    <input
                      value={selectedClip.textStyle.content}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          textStyle: { ...c.textStyle!, content: e.target.value },
                        }))
                      }
                      className="w-full bg-[#0e0e14] border border-[#2f2f40] rounded px-2.5 py-1.5 text-xs text-white"
                    />
                    <MobileSlider
                      label="Font Size"
                      value={selectedClip.textStyle.fontSize}
                      min={20}
                      max={150}
                      unit="px"
                      onChange={(v) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          textStyle: { ...c.textStyle!, fontSize: v },
                        }))
                      }
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {TEXT_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      onClick={() => addTextClip(tpl.id)}
                      className="p-2.5 rounded-lg bg-[#1c1c28] border border-[#2c2c3c] text-xs font-extrabold"
                      style={{ color: tpl.style.color || '#fff' }}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* MEDIA / OVERLAY PICKER SHEET */}
            {(sheet === 'media' || sheet === 'overlay') && (
              <div className="space-y-3">
                <button
                  onClick={() => {
                    uploadTargetRef.current = sheet === 'overlay' ? 'overlay' : 'video';
                    fileInputRef.current?.click();
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#00e5d4] text-black font-extrabold flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-4 h-4" />
                  {sheet === 'overlay' ? 'Import Overlay from iPhone Photos / Files' : 'Import Video / Photo from iPhone'}
                </button>
                <div className="grid grid-cols-3 gap-2">
                  {mediaAssets
                    .filter((a) => a.type === 'video' || a.type === 'image')
                    .map((a) => {
                      const thumb = a.thumbnail || (a.proceduralId ? getProceduralThumbnail(a.proceduralId) : '');
                      return (
                        <button
                          key={a.id}
                          onClick={() => {
                            addClipFromAsset(a.id, undefined, sheet === 'overlay' ? 'overlay' : 'video');
                            setSheet(null);
                          }}
                          className="bg-[#1b1b26] rounded-lg overflow-hidden border border-[#2b2b3a] text-left"
                        >
                          <div className="aspect-video bg-black">
                            {thumb && <img src={thumb} alt={a.name} className="w-full h-full object-cover" />}
                          </div>
                          <div className="p-1 text-[9.5px] truncate text-[#e2e2ee]">{a.name}</div>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* EFFECTS SHEET */}
            {sheet === 'effects' && (
              <div className="grid grid-cols-3 gap-2">
                {VIDEO_EFFECT_PRESETS.map((fx) => (
                  <button
                    key={fx.type}
                    onClick={() => {
                      addEffectClip(fx.type, fx.name);
                      setSheet(null);
                    }}
                    className="p-2.5 rounded-lg bg-[#1c1c28] border border-[#2b2b3a] text-center"
                  >
                    <Sparkles className="w-4 h-4 mx-auto mb-1" style={{ color: fx.accent }} />
                    <div className="text-[10px] font-semibold truncate">{fx.name}</div>
                  </button>
                ))}
              </div>
            )}

            {/* FILTERS SHEET */}
            {sheet === 'filters' && (
              <div className="grid grid-cols-4 gap-2">
                {FILTER_PRESETS.map((fl) => (
                  <button
                    key={fl.id}
                    onClick={() => {
                      if (!selectedClip) {
                        showToast('Tap a clip first');
                        return;
                      }
                      updateClip(selectedClip.id, (c) => ({ ...c, filter: { ...c.filter, presetId: fl.id } }), true);
                    }}
                    className="p-1.5 rounded-lg bg-[#1c1c28] border border-[#2b2b3a] text-center"
                  >
                    <div
                      className="h-8 rounded mb-1"
                      style={{ background: `linear-gradient(135deg, ${fl.swatch[0]}, ${fl.swatch[1]})` }}
                    />
                    <div className="text-[9.5px] truncate">{fl.name}</div>
                  </button>
                ))}
              </div>
            )}

            {/* ADJUST COLOR SHEET */}
            {sheet === 'adjust' && (
              <div className="space-y-2.5">
                <button
                  onClick={() => addAdjustmentClip()}
                  className="w-full py-1.5 rounded-lg bg-[#232336] text-[#00e5d4] font-bold"
                >
                  + Add Global Adjustment Layer
                </button>
                {selectedClip && (
                  <>
                    <MobileSlider label="Brightness" value={selectedClip.color.brightness} min={-100} max={100} onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, color: { ...c.color, brightness: v } }))} />
                    <MobileSlider label="Contrast" value={selectedClip.color.contrast} min={-100} max={100} onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, color: { ...c.color, contrast: v } }))} />
                    <MobileSlider label="Saturation" value={selectedClip.color.saturation} min={-100} max={100} onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, color: { ...c.color, saturation: v } }))} />
                    <MobileSlider label="Temperature" value={selectedClip.color.temperature} min={-100} max={100} onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, color: { ...c.color, temperature: v } }))} />
                    <MobileSlider label="Vignette" value={selectedClip.color.vignette} min={0} max={100} onChange={(v) => updateClip(selectedClip.id, (c) => ({ ...c, color: { ...c.color, vignette: v } }))} />
                  </>
                )}
              </div>
            )}

            {/* STICKERS SHEET */}
            {sheet === 'stickers' && (
              <div className="grid grid-cols-4 gap-2">
                {STICKER_PRESETS.map((stk) => (
                  <button
                    key={stk.id}
                    onClick={() => {
                      addStickerClip(stk.id, stk.name);
                      setSheet(null);
                    }}
                    className="p-2 rounded-lg bg-[#1c1c28] border border-[#2b2b3a] flex flex-col items-center gap-1"
                  >
                    <span className="text-xl">{stk.emoji || '✨'}</span>
                    <span className="text-[9px] truncate w-full text-center">{stk.name}</span>
                  </button>
                ))}
              </div>
            )}

            {/* TRANSITIONS SHEET */}
            {sheet === 'transitions' && (
              <div className="grid grid-cols-3 gap-2">
                {TRANSITION_PRESETS.map((tr) => (
                  <button
                    key={tr.type}
                    onClick={() => {
                      if (!selectedClip) {
                        showToast('Tap a clip first');
                        return;
                      }
                      updateClip(selectedClip.id, (c) => ({ ...c, transitionIn: { ...c.transitionIn, type: tr.type } }), true);
                      showToast(`Applied ${tr.name}`);
                    }}
                    className="p-2.5 rounded-lg bg-[#1c1c28] border border-[#2b2b3a] text-[10.5px] font-semibold"
                  >
                    {tr.name}
                  </button>
                ))}
              </div>
            )}

            {/* ASPECT RATIO SHEET */}
            {sheet === 'ratio' && (
              <div className="grid grid-cols-3 gap-2">
                {(['9:16', '16:9', '1:1', '4:5', '21:9', '4:3'] as AspectRatio[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      setAspectRatio(r);
                      setSheet(null);
                    }}
                    className={`py-2.5 rounded-xl font-bold border ${
                      project.aspectRatio === r
                        ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                        : 'bg-[#1c1c28] border-[#2b2b3a] text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            {/* TEMPLATES SHEET */}
            {sheet === 'templates' && (
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['tiktok', 'TikTok / Reels 9:16'],
                    ['greenscreen', 'Chroma Key + Keyframes'],
                    ['youtube', 'YouTube Pro Demo'],
                    ['cinematic', 'Cinematic Montage'],
                    ['blank', 'New Blank Project'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => {
                      loadTemplate(id);
                      setSheet(null);
                    }}
                    className="p-3 rounded-xl bg-[#1c1c28] border border-[#2b2b3a] text-xs font-bold text-left"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CapCut Mobile Bottom Scrollable Main Toolbar */}
      <nav className="h-[62px] bg-[#111117] border-t border-[#242432] flex items-center overflow-x-auto no-scrollbar px-2 gap-1 shrink-0">
        {(
          [
            { id: 'edit', label: 'Edit', icon: Scissors },
            { id: 'audio', label: 'Audio', icon: Music },
            { id: 'text', label: 'Text', icon: Type },
            { id: 'overlay', label: 'Overlay', icon: Layers },
            { id: 'effects', label: 'Effects', icon: Sparkles },
            { id: 'filters', label: 'Filters', icon: Palette },
            { id: 'adjust', label: 'Adjust', icon: SlidersHorizontal },
            { id: 'stickers', label: 'Stickers', icon: Smile },
            { id: 'transitions', label: 'Trans.', icon: Blend },
            { id: 'ratio', label: 'Ratio', icon: Ratio },
            { id: 'templates', label: 'Templates', icon: LayoutTemplate },
          ] as { id: MobileSheet; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = sheet === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSheet(active ? null : item.id)}
              className={`min-w-[58px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 shrink-0 active:scale-95 transition ${
                active ? 'bg-[#00e5d4]/15 text-[#00e5d4]' : 'text-[#b4b4c8]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[10px] font-semibold leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

const MobileSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-[11px]">
      <span className="text-[#b6b6c8]">{label}</span>
      <span className="font-mono-time text-[#00e5d4] font-semibold">
        {Number.isInteger(step) ? Math.round(value) : value.toFixed(1)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full"
    />
  </div>
);
