import React, { useMemo, useRef, useState } from 'react';
import {
  Scissors,
  Trash2,
  Copy,
  Snowflake,
  RotateCw,
  FlipHorizontal,
  Magnet,
  Flag,
  Plus,
  ZoomIn,
  ZoomOut,
  Eye,
  EyeOff,
  Volume2,
  VolumeX,
  Lock,
  Unlock,
  MousePointer2,
  Diamond,
  ArrowLeftRight,
  Music,
  Film,
  Layers,
  Type,
  Sparkles,
  SlidersHorizontal,
} from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { Clip, TrackType } from '../types/editor';
import { formatShortTime } from '../utils/time';

export const Timeline: React.FC = () => {
  const {
    tracks,
    clips,
    markers,
    mediaAssets,
    currentTime,
    setCurrentTime,
    setIsPlaying,
    zoom,
    setZoom,
    snapEnabled,
    setSnapEnabled,
    rippleEnabled,
    setRippleEnabled,
    activeTool,
    setActiveTool,
    selectedClipId,
    setSelectedClipId,
    splitAllAtPlayhead,
    splitClipAtTime,
    deleteClip,
    duplicateClip,
    freezeFrameAtPlayhead,
    detachAudio,
    updateClip,
    moveClip,
    trimClip,
    addTrack,
    updateTrack,
    removeTrack,
    addMarker,
    removeMarker,
    addOrUpdateKeyframe,
    inPoint,
    outPoint,
    setInOutPoints,
    getTimelineDuration,
    pushHistory,
  } = useEditorStore();

  const scrollRef = useRef<HTMLDivElement>(null);
  const [addTrackOpen, setAddTrackOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; clipId: string } | null>(
    null
  );

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) ?? null,
    [clips, selectedClipId]
  );

  const timelineDur = Math.max(20, getTimelineDuration() + 8);
  const totalWidthPx = Math.ceil(timelineDur * zoom);

  // Compute snap targets (playhead + all other clip edges)
  const getSnappedTime = (rawTime: number, excludeClipId: string): number => {
    if (!snapEnabled) return Math.max(0, rawTime);
    const thresholdSec = 8 / zoom;
    const targets = [0, currentTime];
    for (const c of clips) {
      if (c.id === excludeClipId) continue;
      targets.push(c.startTime, c.startTime + c.duration);
    }
    let best = rawTime;
    let bestDist = thresholdSec;
    for (const t of targets) {
      const d = Math.abs(rawTime - t);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return Math.max(0, best);
  };

  // Ruler scrubbing
  const handleRulerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const updateFromClientX = (clientX: number) => {
      const x = Math.max(0, clientX - rect.left);
      setCurrentTime(x / zoom);
    };
    setIsPlaying(false);
    updateFromClientX(e.clientX);

    const onMove = (ev: MouseEvent) => updateFromClientX(ev.clientX);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Drag clip horizontally (and across tracks)
  const handleClipMouseDown = (e: React.MouseEvent, clip: Clip) => {
    e.stopPropagation();
    setContextMenu(null);

    const track = tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    if (activeTool === 'razor') {
      const el = e.currentTarget.getBoundingClientRect();
      const clickOffsetSec = (e.clientX - el.left) / zoom;
      splitClipAtTime(clip.id, clip.startTime + clickOffsetSec);
      return;
    }

    setSelectedClipId(clip.id);
    const startX = e.clientX;
    const origStart = clip.startTime;
    let recorded = false;

    const onMove = (ev: MouseEvent) => {
      const dxPx = ev.clientX - startX;
      if (!recorded && Math.abs(dxPx) > 3) {
        pushHistory();
        recorded = true;
      }
      const rawStart = Math.max(0, origStart + dxPx / zoom);
      const snapped = getSnappedTime(rawStart, clip.id);
      moveClip(clip.id, snapped);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Trim left or right edge
  const handleTrimMouseDown = (e: React.MouseEvent, clip: Clip, edge: 'left' | 'right') => {
    e.stopPropagation();
    const track = tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    pushHistory();
    const startX = e.clientX;
    const origStart = clip.startTime;
    const origDur = clip.duration;
    const origTrim = clip.trimStart;

    const onMove = (ev: MouseEvent) => {
      const dt = (ev.clientX - startX) / zoom;
      if (edge === 'right') {
        const nextDur = Math.max(0.2, origDur + dt);
        trimClip(clip.id, origStart, nextDur, origTrim);
      } else {
        const clampedDt = Math.min(origDur - 0.2, Math.max(-origStart, dt));
        const nextStart = origStart + clampedDt;
        const nextDur = origDur - clampedDt;
        const nextTrim = Math.max(0, origTrim + clampedDt * (clip.speed.rate || 1));
        trimClip(clip.id, nextStart, nextDur, nextTrim);
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Generate ruler ticks
  const tickStep = zoom >= 120 ? 1 : zoom >= 50 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = 0; t <= timelineDur; t += tickStep) {
    ticks.push(t);
  }

  const trackIcon = (type: TrackType) => {
    switch (type) {
      case 'video':
        return <Film className="w-3 h-3 text-sky-400" />;
      case 'overlay':
        return <Layers className="w-3 h-3 text-violet-400" />;
      case 'audio':
        return <Music className="w-3 h-3 text-emerald-400" />;
      case 'text':
        return <Type className="w-3 h-3 text-amber-400" />;
      case 'effect':
        return <Sparkles className="w-3 h-3 text-fuchsia-400" />;
      case 'adjustment':
        return <SlidersHorizontal className="w-3 h-3 text-teal-400" />;
      default:
        return <Layers className="w-3 h-3 text-pink-400" />;
    }
  };

  return (
    <section
      className="h-[285px] bg-[#131319] border-t border-[#262632] flex flex-col shrink-0 select-none relative"
      onClick={() => setContextMenu(null)}
    >
      {/* Timeline Toolbar */}
      <div className="h-9 bg-[#17171f] border-b border-[#252532] px-2.5 flex items-center justify-between gap-2 shrink-0">
        {/* Left Tools */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTool('select')}
            title="Select Tool (V)"
            className={`p-1.5 rounded text-xs transition ${
              activeTool === 'select'
                ? 'bg-[#00e5d4]/15 text-[#00e5d4]'
                : 'text-[#8e8ea3] hover:text-white hover:bg-[#232332]'
            }`}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setActiveTool(activeTool === 'razor' ? 'select' : 'razor')}
            title="Razor / Split Click Tool (B)"
            className={`p-1.5 rounded text-xs transition ${
              activeTool === 'razor'
                ? 'bg-[#00e5d4]/15 text-[#00e5d4]'
                : 'text-[#8e8ea3] hover:text-white hover:bg-[#232332]'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-[#2a2a38] mx-1" />

          <button
            onClick={splitAllAtPlayhead}
            title="Split at Playhead (S / Ctrl+B)"
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#222230] hover:bg-[#2d2d40] text-[11px] font-medium text-[#e2e2ee] transition cursor-pointer"
          >
            <Scissors className="w-3 h-3 text-[#00e5d4]" /> Split
          </button>

          <button
            onClick={() => selectedClip && deleteClip(selectedClip.id)}
            disabled={!selectedClip}
            title="Delete Clip (Del)"
            className="p-1.5 rounded hover:bg-[#252534] text-[#a1a1b5] hover:text-rose-400 disabled:opacity-30 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => selectedClip && duplicateClip(selectedClip.id)}
            disabled={!selectedClip}
            title="Duplicate Clip (Ctrl+D)"
            className="p-1.5 rounded hover:bg-[#252534] text-[#a1a1b5] hover:text-white disabled:opacity-30 transition"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => selectedClip && freezeFrameAtPlayhead(selectedClip.id)}
            disabled={!selectedClip}
            title="Freeze Frame at Playhead"
            className="p-1.5 rounded hover:bg-[#252534] text-[#a1a1b5] hover:text-sky-300 disabled:opacity-30 transition"
          >
            <Snowflake className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() =>
              selectedClip &&
              updateClip(
                selectedClip.id,
                (c) => ({
                  ...c,
                  transform: { ...c.transform, rotation: (c.transform.rotation + 90) % 360 },
                }),
                true
              )
            }
            disabled={!selectedClip}
            title="Rotate 90°"
            className="p-1.5 rounded hover:bg-[#252534] text-[#a1a1b5] hover:text-white disabled:opacity-30 transition"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() =>
              selectedClip &&
              updateClip(
                selectedClip.id,
                (c) => ({
                  ...c,
                  transform: { ...c.transform, flipH: !c.transform.flipH },
                }),
                true
              )
            }
            disabled={!selectedClip}
            title="Mirror / Flip Horizontal"
            className="p-1.5 rounded hover:bg-[#252534] text-[#a1a1b5] hover:text-white disabled:opacity-30 transition"
          >
            <FlipHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() =>
              selectedClip &&
              addOrUpdateKeyframe(selectedClip.id, {
                x: selectedClip.transform.x,
                y: selectedClip.transform.y,
                scaleX: selectedClip.transform.scaleX,
                scaleY: selectedClip.transform.scaleY,
                rotation: selectedClip.transform.rotation,
                opacity: selectedClip.transform.opacity,
              })
            }
            disabled={!selectedClip}
            title="Add Keyframe at Playhead (K)"
            className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-semibold disabled:opacity-30 transition cursor-pointer"
          >
            <Diamond className="w-3 h-3 fill-amber-400" /> Keyframe
          </button>

          <button
            onClick={() => addMarker()}
            title="Add Timeline Marker (M)"
            className="p-1.5 rounded hover:bg-[#252534] text-[#a1a1b5] hover:text-[#00e5d4] transition"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Snap, Ripple, In/Out, Add Track, Zoom */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setInOutPoints(currentTime, outPoint)}
            title="Set Export In Point (I)"
            className="px-1.5 py-0.5 rounded bg-[#21212f] hover:bg-[#2c2c3f] text-[10px] font-mono-time text-[#b4b4c8]"
          >
            [ I
          </button>
          <button
            onClick={() => setInOutPoints(inPoint, currentTime)}
            title="Set Export Out Point (O)"
            className="px-1.5 py-0.5 rounded bg-[#21212f] hover:bg-[#2c2c3f] text-[10px] font-mono-time text-[#b4b4c8]"
          >
            O ]
          </button>
          {(inPoint !== null || outPoint !== null) && (
            <button
              onClick={() => setInOutPoints(null, null)}
              className="text-[10px] text-rose-400 hover:underline"
            >
              Clear
            </button>
          )}

          <div className="h-4 w-px bg-[#2a2a38] mx-0.5" />

          <button
            onClick={() => setSnapEnabled(!snapEnabled)}
            title="Magnetic Snapping (N)"
            className={`p-1.5 rounded transition ${
              snapEnabled ? 'text-[#00e5d4] bg-[#00e5d4]/10' : 'text-[#6e6e84] hover:text-white'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setRippleEnabled(!rippleEnabled)}
            title="Auto-Ripple Delete"
            className={`p-1.5 rounded transition ${
              rippleEnabled ? 'text-[#00e5d4] bg-[#00e5d4]/10' : 'text-[#6e6e84] hover:text-white'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>

          {/* Add Track Dropdown */}
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setAddTrackOpen((o) => !o);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#222230] hover:bg-[#2c2c3e] text-[11px] font-medium text-[#d4d4e0] cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[#00e5d4]" /> Track
            </button>
            {addTrackOpen && (
              <div className="absolute right-0 bottom-8 bg-[#1b1b26] border border-[#2f2f40] rounded-lg shadow-2xl p-1 w-40 z-50">
                {(
                  [
                    ['overlay', 'Overlay / PIP Track'],
                    ['video', 'Video Track'],
                    ['audio', 'Audio Track'],
                    ['text', 'Text Track'],
                    ['effect', 'Effect Track'],
                    ['adjustment', 'Adjustment Track'],
                  ] as [TrackType, string][]
                ).map(([type, label]) => (
                  <button
                    key={type}
                    onClick={() => {
                      addTrack(type);
                      setAddTrackOpen(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded text-[11px] text-[#d4d4e0] hover:bg-[#272738] flex items-center gap-2"
                  >
                    {trackIcon(type)}
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="h-4 w-px bg-[#2a2a38] mx-0.5" />

          <button
            onClick={() => setZoom(zoom - 20)}
            className="p-1 text-[#8e8ea3] hover:text-white"
            title="Zoom Out (-)"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={20}
            max={260}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-20"
          />
          <button
            onClick={() => setZoom(zoom + 20)}
            className="p-1 text-[#8e8ea3] hover:text-white"
            title="Zoom In (+)"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Timeline Grid: Left Track Headers + Scrollable Lanes */}
      <div className="flex-1 flex overflow-hidden">
        {/* Track Headers Column */}
        <div className="w-[155px] bg-[#14141b] border-r border-[#242430] flex flex-col shrink-0">
          {/* Ruler corner spacer */}
          <div className="h-6 border-b border-[#242430] px-2 flex items-center text-[10px] font-mono-time text-[#6d6d82]">
            TRACKS ({tracks.length})
          </div>
          <div className="flex-1 overflow-y-auto">
            {tracks.map((trk) => (
              <div
                key={trk.id}
                style={{ height: trk.height }}
                className="border-b border-[#22222e] px-2 flex flex-col justify-center gap-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {trackIcon(trk.type)}
                    <span className="text-[10.5px] font-medium text-[#d4d4e0] truncate">
                      {trk.name}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateTrack(trk.id, { hidden: !trk.hidden })}
                    title={trk.hidden ? 'Show Track' : 'Hide Track'}
                    className={`p-0.5 rounded ${trk.hidden ? 'text-rose-400' : 'text-[#6e6e84] hover:text-white'}`}
                  >
                    {trk.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                  <button
                    onClick={() => updateTrack(trk.id, { muted: !trk.muted })}
                    title={trk.muted ? 'Unmute Track' : 'Mute Track'}
                    className={`p-0.5 rounded ${trk.muted ? 'text-rose-400' : 'text-[#6e6e84] hover:text-white'}`}
                  >
                    {trk.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                  <button
                    onClick={() => updateTrack(trk.id, { locked: !trk.locked })}
                    title={trk.locked ? 'Unlock Track' : 'Lock Track'}
                    className={`p-0.5 rounded ${trk.locked ? 'text-amber-400' : 'text-[#6e6e84] hover:text-white'}`}
                  >
                    {trk.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  {tracks.length > 1 && (
                    <button
                      onClick={() => removeTrack(trk.id)}
                      title="Delete Track"
                      className="p-0.5 rounded text-[#5c5c70] hover:text-rose-400 ml-auto"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Scrollable Time Ruler + Tracks Area */}
        <div ref={scrollRef} className="flex-1 overflow-auto relative bg-[#101016]">
          <div style={{ width: totalWidthPx }} className="relative min-h-full">
            {/* Time Ruler */}
            <div
              onMouseDown={handleRulerMouseDown}
              className="h-6 bg-[#16161f] border-b border-[#252532] sticky top-0 z-20 cursor-ew-resize relative"
            >
              {/* Export In/Out Highlight */}
              {inPoint !== null && outPoint !== null && outPoint > inPoint && (
                <div
                  className="absolute top-0 bottom-0 bg-[#00e5d4]/20 border-x border-[#00e5d4]"
                  style={{
                    left: inPoint * zoom,
                    width: (outPoint - inPoint) * zoom,
                  }}
                />
              )}

              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: t * zoom }}
                  className="absolute top-0 bottom-0 border-l border-[#2e2e3e] pl-1 text-[9.5px] font-mono-time text-[#7c7c92] flex items-center pointer-events-none"
                >
                  {formatShortTime(t)}
                </div>
              ))}

              {/* Timeline Markers */}
              {markers.map((m) => (
                <div
                  key={m.id}
                  style={{ left: m.time * zoom }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentTime(m.time);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    removeMarker(m.id);
                  }}
                  title={`${m.label} (${m.time.toFixed(2)}s) — double-click to remove`}
                  className="absolute top-0 -translate-x-1/2 cursor-pointer z-30"
                >
                  <div className="w-2.5 h-2.5 bg-[#00e5d4] rotate-45 mt-1 shadow" />
                </div>
              ))}
            </div>

            {/* Track Lanes */}
            {tracks.map((trk) => {
              const trackClips = clips.filter((c) => c.trackId === trk.id);
              return (
                <div
                  key={trk.id}
                  style={{ height: trk.height }}
                  className={`border-b border-[#1f1f2b] relative ${
                    trk.locked ? 'opacity-60' : ''
                  }`}
                >
                  {trackClips.map((clip) => {
                    const isSelected = clip.id === selectedClipId;
                    const leftPx = clip.startTime * zoom;
                    const widthPx = Math.max(16, clip.duration * zoom);
                    const asset = clip.assetId
                      ? mediaAssets.find((a) => a.id === clip.assetId)
                      : undefined;

                    return (
                      <div
                        key={clip.id}
                        onMouseDown={(e) => handleClipMouseDown(e, clip)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setSelectedClipId(clip.id);
                          setContextMenu({ x: e.clientX, y: e.clientY, clipId: clip.id });
                        }}
                        style={{
                          left: leftPx,
                          width: widthPx,
                          backgroundColor: `${clip.colorTag}28`,
                          borderColor: isSelected ? '#00e5d4' : `${clip.colorTag}88`,
                        }}
                        className={`absolute top-1 bottom-1 rounded-md border overflow-hidden group ${
                          activeTool === 'razor' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                        } ${isSelected ? 'ring-1 ring-[#00e5d4] z-10' : ''}`}
                      >
                        {/* Top color bar */}
                        <div
                          className="h-1 w-full"
                          style={{ backgroundColor: clip.colorTag }}
                        />

                        {/* Audio Waveform */}
                        {clip.type === 'audio' && asset?.waveform && (
                          <div className="absolute inset-x-0 bottom-0 top-3 flex items-end gap-[1px] px-1 opacity-55 pointer-events-none">
                            {asset.waveform.map((peak, i) => (
                              <div
                                key={i}
                                className="flex-1 bg-emerald-400 rounded-t-sm"
                                style={{ height: `${Math.max(12, peak * 92)}%` }}
                              />
                            ))}
                          </div>
                        )}

                        {/* Clip Label & Badges */}
                        <div className="px-1.5 py-0.5 flex items-center justify-between gap-1 relative z-10 pointer-events-none">
                          <span className="text-[10px] font-semibold text-white truncate drop-shadow">
                            {clip.type === 'text' ? clip.textStyle?.content || clip.name : clip.name}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {clip.speed.rate !== 1 && (
                              <span className="text-[8.5px] bg-black/60 text-[#00e5d4] px-1 rounded font-mono-time">
                                {clip.speed.rate}x
                              </span>
                            )}
                            {clip.chromaKey.enabled && (
                              <span className="text-[8.5px] bg-emerald-500/80 text-black px-1 rounded font-bold">
                                KEY
                              </span>
                            )}
                            {clip.mask.type !== 'none' && (
                              <span className="text-[8.5px] bg-violet-500/80 text-white px-1 rounded font-bold">
                                MASK
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Transition In Badge */}
                        {clip.transitionIn.type !== 'none' && (
                          <div
                            title={`Transition In: ${clip.transitionIn.type}`}
                            className="absolute left-0 top-0 bottom-0 bg-[#00e5d4]/25 border-r border-[#00e5d4]/60 pointer-events-none"
                            style={{ width: Math.min(widthPx * 0.45, clip.transitionIn.duration * zoom) }}
                          />
                        )}

                        {/* Gold Keyframe Diamonds directly on Clip */}
                        {clip.keyframes.map((kf) => (
                          <div
                            key={kf.id}
                            title={`Keyframe at ${kf.time.toFixed(2)}s (${kf.easing})`}
                            style={{ left: Math.max(4, Math.min(widthPx - 6, kf.time * zoom)) }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedClipId(clip.id);
                              setCurrentTime(clip.startTime + kf.time);
                            }}
                            className="w-2.5 h-2.5 bg-amber-400 border border-[#09090b] rotate-45 absolute bottom-1.5 -translate-x-1/2 z-20 cursor-pointer hover:scale-125 transition"
                          />
                        ))}

                        {/* Left Trim Handle */}
                        <div
                          onMouseDown={(e) => handleTrimMouseDown(e, clip, 'left')}
                          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#00e5d4]/70 transition z-20"
                        />
                        {/* Right Trim Handle */}
                        <div
                          onMouseDown={(e) => handleTrimMouseDown(e, clip, 'right')}
                          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#00e5d4]/70 transition z-20"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead Needle */}
            <div
              style={{ left: currentTime * zoom }}
              className="absolute top-0 bottom-0 w-px bg-[#00e5d4] z-30 pointer-events-none"
            >
              <div className="w-3 h-3 bg-[#00e5d4] -translate-x-1/2 rounded-b-sm shadow-md shadow-[#00e5d4]/50" />
            </div>
          </div>
        </div>
      </div>

      {/* Right-click Clip Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: Math.max(12, contextMenu.y - 180) }}
          className="fixed z-50 bg-[#1b1b26] border border-[#323244] rounded-lg shadow-2xl py-1 w-44 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              splitClipAtTime(contextMenu.clipId, currentTime);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#28283a] text-white"
          >
            Split at Playhead
          </button>
          <button
            onClick={() => {
              duplicateClip(contextMenu.clipId);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#28283a] text-white"
          >
            Duplicate
          </button>
          <button
            onClick={() => {
              freezeFrameAtPlayhead(contextMenu.clipId);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#28283a] text-white"
          >
            Freeze Frame
          </button>
          <button
            onClick={() => {
              detachAudio(contextMenu.clipId);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#28283a] text-white"
          >
            Detach Audio
          </button>
          <div className="h-px bg-[#2c2c3c] my-1" />
          <button
            onClick={() => {
              deleteClip(contextMenu.clipId, false);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-rose-500/20 text-rose-400"
          >
            Delete
          </button>
          <button
            onClick={() => {
              deleteClip(contextMenu.clipId, true);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-rose-500/20 text-rose-400"
          >
            Ripple Delete
          </button>
        </div>
      )}
    </section>
  );
};
