import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Repeat,
  Volume2,
  VolumeX,
  Grid,
  Camera,
  Maximize2,
} from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { evaluateClipTransformAndColor, renderCompositionFrame } from '../engine/renderer';
import { timelineAudioPlayer } from '../engine/audioEngine';
import { formatTimecode } from '../utils/time';
import { triggerDownload } from '../engine/exporter';

export const PreviewPlayer: React.FC = () => {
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
    isLooping,
    setIsLooping,
    masterMuted,
    setMasterMuted,
    masterVolume,
    setMasterVolume,
    showSafeZones,
    setShowSafeZones,
    previewZoom,
    setPreviewZoom,
    selectedClipId,
    updateClip,
    getTimelineDuration,
    showToast,
  } = useEditorStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [snapGuideX, setSnapGuideX] = useState(false);
  const [snapGuideY, setSnapGuideY] = useState(false);
  const dragRef = useRef<{
    mode: 'move' | 'scale' | 'rotate';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origScaleX: number;
    origScaleY: number;
    origRot: number;
    rect: DOMRect;
  } | null>(null);

  const totalDuration = getTimelineDuration();

  // Compute preview canvas resolution (capped at 960px longest side for silky 60fps preview)
  const previewScale = Math.min(1, 960 / Math.max(project.width, project.height));
  const canvasW = Math.max(2, Math.round((project.width * previewScale) / 2) * 2);
  const canvasH = Math.max(2, Math.round((project.height * previewScale) / 2) * 2);

  // Playback loop + synchronized Web Audio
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
        if (s.isLooping) {
          nextTime = 0;
          timelineAudioPlayer.startFrom(0, s.clips, s.tracks, s.mediaAssets, s.masterVolume, s.masterMuted);
        } else {
          nextTime = dur;
          s.setCurrentTime(dur);
          s.setIsPlaying(false);
          return;
        }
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

  // Render current frame whenever state/time changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    renderCompositionFrame(ctx, canvasW, canvasH, currentTime, project, tracks, clips, mediaAssets, {
      exactSeek: false,
      showSafeZones,
    }).catch(() => {
      if (!cancelled) {
        // ignore transient frame error
      }
    });
    return () => {
      cancelled = true;
    };
  }, [canvasW, canvasH, currentTime, project, tracks, clips, mediaAssets, showSafeZones]);

  const selectedClip = clips.find(
    (c) =>
      c.id === selectedClipId &&
      c.type !== 'audio' &&
      c.type !== 'effect' &&
      c.type !== 'adjustment' &&
      currentTime >= c.startTime &&
      currentTime <= c.startTime + c.duration
  );

  const selectedEval = selectedClip
    ? evaluateClipTransformAndColor(selectedClip, currentTime - selectedClip.startTime)
    : null;

  const beginGizmoDrag = (mode: 'move' | 'scale' | 'rotate', e: React.MouseEvent) => {
    if (!selectedClip || !canvasRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    dragRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: selectedClip.transform.x,
      origY: selectedClip.transform.y,
      origScaleX: selectedClip.transform.scaleX,
      origScaleY: selectedClip.transform.scaleY,
      origRot: selectedClip.transform.rotation,
      rect,
    };

    const onMove = (ev: MouseEvent) => {
      const d = dragRef.current;
      if (!d || !selectedClip) return;
      const dx = (ev.clientX - d.startClientX) / d.rect.width;
      const dy = (ev.clientY - d.startClientY) / d.rect.height;

      if (d.mode === 'move') {
        let nx = d.origX + dx;
        let ny = d.origY + dy;
        const snappedX = Math.abs(nx) < 0.025;
        const snappedY = Math.abs(ny) < 0.025;
        if (snappedX) nx = 0;
        if (snappedY) ny = 0;
        setSnapGuideX(snappedX);
        setSnapGuideY(snappedY);
        updateClip(selectedClip.id, (c) => ({
          ...c,
          transform: { ...c.transform, x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) },
        }));
      } else if (d.mode === 'scale') {
        const factor = Math.max(0.1, 1 + (dx - dy) * 1.4);
        const nsx = Number((d.origScaleX * factor).toFixed(3));
        const nsy = Number((d.origScaleY * factor).toFixed(3));
        updateClip(selectedClip.id, (c) => ({
          ...c,
          transform: { ...c.transform, scaleX: nsx, scaleY: nsy },
        }));
      } else if (d.mode === 'rotate') {
        const deltaDeg = (ev.clientX - d.startClientX) * 0.8;
        updateClip(selectedClip.id, (c) => ({
          ...c,
          transform: { ...c.transform, rotation: Math.round(d.origRot + deltaDeg) },
        }));
      }
    };

    const onUp = () => {
      dragRef.current = null;
      setSnapGuideX(false);
      setSnapGuideY(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownload(blob, `${project.name}_frame_${currentTime.toFixed(2)}s.png`);
        showToast('Saved PNG frame snapshot');
      }
    }, 'image/png');
  };

  const zoomScaleCSS =
    previewZoom === '25' ? 0.45 : previewZoom === '50' ? 0.72 : previewZoom === '100' ? 1.15 : 1;

  return (
    <section className="flex-1 flex flex-col bg-[#0c0c10] min-w-0 overflow-hidden">
      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center p-4 overflow-hidden relative"
      >
        <div
          className="relative shadow-2xl shadow-black/80 ring-1 ring-[#2a2a38] bg-black flex items-center justify-center"
          style={{
            aspectRatio: `${project.width} / ${project.height}`,
            maxHeight: '100%',
            maxWidth: '100%',
            height: project.height >= project.width ? '100%' : 'auto',
            width: project.width > project.height ? '100%' : 'auto',
            transform: `scale(${zoomScaleCSS})`,
            transformOrigin: 'center',
          }}
        >
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            className="w-full h-full block"
          />

          {/* Smart Center Snap Guides */}
          {snapGuideX && (
            <div className="absolute inset-y-0 left-1/2 w-px bg-[#00e5d4] pointer-events-none z-20" />
          )}
          {snapGuideY && (
            <div className="absolute inset-x-0 top-1/2 h-px bg-[#00e5d4] pointer-events-none z-20" />
          )}

          {/* Interactive Transform Gizmo Overlay */}
          {selectedClip && selectedEval && (
            <div
              onMouseDown={(e) => beginGizmoDrag('move', e)}
              title="Drag to move • Drag corner to scale • Top knob to rotate"
              className="absolute border border-[#00e5d4] cursor-move z-10"
              style={{
                left: `${(0.5 + selectedEval.transform.x) * 100}%`,
                top: `${(0.5 + selectedEval.transform.y) * 100}%`,
                width: `${Math.min(100, Math.max(12, (selectedClip.type === 'text' ? 58 : 85) * selectedEval.transform.scaleX))}%`,
                height: `${Math.min(100, Math.max(12, (selectedClip.type === 'text' ? 22 : 85) * selectedEval.transform.scaleY))}%`,
                transform: `translate(-50%, -50%) rotate(${selectedEval.transform.rotation}deg)`,
              }}
            >
              {/* Rotation Knob */}
              <div
                onMouseDown={(e) => beginGizmoDrag('rotate', e)}
                className="w-3.5 h-3.5 rounded-full bg-[#00e5d4] border-2 border-[#09090b] absolute -top-6 left-1/2 -translate-x-1/2 cursor-grab shadow"
              />
              <div className="w-px h-3 bg-[#00e5d4] absolute -top-3 left-1/2 -translate-x-1/2" />
              {/* Corner Scale Handles */}
              {['-top-1.5 -left-1.5', '-top-1.5 -right-1.5', '-bottom-1.5 -left-1.5', '-bottom-1.5 -right-1.5'].map(
                (pos) => (
                  <div
                    key={pos}
                    onMouseDown={(e) => beginGizmoDrag('scale', e)}
                    className={`w-3 h-3 rounded-sm bg-white border-2 border-[#00e5d4] absolute ${pos} cursor-nwse-resize`}
                  />
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* Transport & Preview Controls Bar */}
      <div className="h-10 bg-[#14141a] border-t border-[#242430] px-3 flex items-center justify-between shrink-0">
        {/* Left: Timecode */}
        <div className="flex items-center gap-2 font-mono-time text-xs">
          <span className="text-[#00e5d4] font-semibold">
            {formatTimecode(currentTime, project.fps)}
          </span>
          <span className="text-[#56566a]">/</span>
          <span className="text-[#8e8ea3]">{formatTimecode(totalDuration, project.fps)}</span>
        </div>

        {/* Center: Playback Transport */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentTime(0)}
            title="Jump to Start (Home)"
            className="p-1.5 rounded hover:bg-[#232332] text-[#a1a1b5] hover:text-white transition"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setCurrentTime(Math.max(0, currentTime - 1 / project.fps))}
            title="Previous Frame (Left Arrow)"
            className="p-1.5 rounded hover:bg-[#232332] text-[#a1a1b5] hover:text-white transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={togglePlay}
            title="Play / Pause (Space)"
            className="w-8 h-8 rounded-full bg-[#00e5d4] hover:bg-[#2cf5e6] text-[#09090b] flex items-center justify-center mx-1 shadow-md shadow-[#00e5d4]/20 transition cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
          <button
            onClick={() => setCurrentTime(Math.min(totalDuration, currentTime + 1 / project.fps))}
            title="Next Frame (Right Arrow)"
            className="p-1.5 rounded hover:bg-[#232332] text-[#a1a1b5] hover:text-white transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTime(totalDuration)}
            title="Jump to End (End)"
            className="p-1.5 rounded hover:bg-[#232332] text-[#a1a1b5] hover:text-white transition"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsLooping(!isLooping)}
            title="Toggle Loop Playback"
            className={`p-1.5 rounded transition ${
              isLooping ? 'text-[#00e5d4] bg-[#00e5d4]/10' : 'text-[#6e6e84] hover:text-white'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Volume, Safe Zones, Zoom, Snapshot */}
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5">
            <button
              onClick={() => setMasterMuted(!masterMuted)}
              className="p-1 rounded hover:bg-[#232332] text-[#a1a1b5] hover:text-white"
              title="Mute Preview"
            >
              {masterMuted || masterVolume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={masterMuted ? 0 : masterVolume}
              onChange={(e) => {
                setMasterMuted(false);
                setMasterVolume(Number(e.target.value));
              }}
              className="w-16"
            />
          </div>

          <button
            onClick={() => setShowSafeZones(!showSafeZones)}
            title="Toggle Safe Zones & Rule-of-Thirds Grid"
            className={`p-1.5 rounded transition ${
              showSafeZones ? 'text-[#00e5d4] bg-[#00e5d4]/10' : 'text-[#8e8ea3] hover:text-white'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          <select
            value={previewZoom}
            onChange={(e) => setPreviewZoom(e.target.value as 'fit' | '25' | '50' | '100')}
            className="bg-[#1c1c26] border border-[#2c2c3c] rounded px-1.5 py-0.5 text-[10px] text-[#d4d4e0] outline-none"
          >
            <option value="fit">Fit</option>
            <option value="25">25%</option>
            <option value="50">50%</option>
            <option value="100">100%</option>
          </select>

          <button
            onClick={handleSnapshot}
            title="Capture Frame Snapshot (PNG)"
            className="p-1.5 rounded hover:bg-[#232332] text-[#8e8ea3] hover:text-white transition"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => containerRef.current?.requestFullscreen?.().catch(() => {})}
            title="Fullscreen Preview"
            className="p-1.5 rounded hover:bg-[#232332] text-[#8e8ea3] hover:text-white transition"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
