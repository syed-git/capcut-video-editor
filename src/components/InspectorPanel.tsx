import React, { useMemo, useState } from 'react';
import {
  Sliders,
  Scissors,
  Volume2,
  Gauge,
  Sparkles,
  Sun,
  Type,
  Diamond,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Trash2,
  Snowflake,
  Wand2,
  Copy,
  ClipboardPaste,
} from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import {
  AnimationComboType,
  AnimationInType,
  AnimationOutType,
  BlendMode,
  EasingType,
  HSLColorKey,
  InspectorTab,
  MaskType,
  SpeedCurvePreset,
  VoiceEffectType,
} from '../types/editor';
import {
  createDefaultColor,
  createDefaultTransform,
  HSL_COLORS,
  HSL_KEYS,
  SPEED_CURVE_PRESETS,
} from '../data/presets';

const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'difference', label: 'Difference' },
];

const MASK_TYPES: { id: MaskType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'split', label: 'Split' },
  { id: 'horizontal', label: 'Filmstrip' },
  { id: 'mirror', label: 'Mirror' },
  { id: 'circle', label: 'Circle' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
];

const ANIM_IN: { id: AnimationInType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fadeIn', label: 'Fade In' },
  { id: 'zoomIn', label: 'Zoom In' },
  { id: 'slideUp', label: 'Slide Up' },
  { id: 'slideDown', label: 'Slide Down' },
  { id: 'slideLeft', label: 'Slide Left' },
  { id: 'slideRight', label: 'Slide Right' },
  { id: 'bounceIn', label: 'Bounce In' },
  { id: 'popIn', label: 'Pop In' },
  { id: 'spinIn', label: 'Spin In' },
  { id: 'glitchIn', label: 'Glitch In' },
  { id: 'blurIn', label: 'Blur In' },
  { id: 'typewriter', label: 'Typewriter' },
];

const ANIM_OUT: { id: AnimationOutType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fadeOut', label: 'Fade Out' },
  { id: 'zoomOut', label: 'Zoom Out' },
  { id: 'shrinkOut', label: 'Shrink Out' },
  { id: 'slideUp', label: 'Slide Up' },
  { id: 'slideDown', label: 'Slide Down' },
  { id: 'slideLeft', label: 'Slide Left' },
  { id: 'slideRight', label: 'Slide Right' },
  { id: 'spinOut', label: 'Spin Out' },
  { id: 'blurOut', label: 'Blur Out' },
];

const ANIM_COMBO: { id: AnimationComboType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'pendulum', label: 'Pendulum' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'float', label: 'Float' },
  { id: 'jitter', label: 'Jitter' },
  { id: 'wobble', label: 'Wobble' },
  { id: 'spin', label: 'Spin' },
  { id: 'heartbeat', label: 'Heartbeat' },
  { id: 'wave', label: 'Wave' },
];

const VOICE_EFFECTS: { id: VoiceEffectType; label: string }[] = [
  { id: 'none', label: 'Normal' },
  { id: 'chipmunk', label: 'Chipmunk' },
  { id: 'deep', label: 'Deep Bass' },
  { id: 'robot', label: 'Robot' },
  { id: 'echo', label: 'Echo Hall' },
  { id: 'radio', label: 'Vintage Radio' },
  { id: 'megaphone', label: 'Megaphone' },
  { id: 'tremolo', label: 'Tremolo' },
];

export const InspectorPanel: React.FC = () => {
  const {
    clips,
    selectedClipId,
    activeInspectorTab,
    setActiveInspectorTab,
    updateClip,
    addOrUpdateKeyframe,
    removeKeyframe,
    clearKeyframes,
    currentTime,
    setCurrentTime,
    detachAudio,
    freezeFrameAtPlayhead,
    copyClipAttributes,
    pasteClipAttributes,
    project,
    setProject,
  } = useEditorStore();

  const [animSub, setAnimSub] = useState<'in' | 'out' | 'combo'>('in');
  const [colorSub, setColorSub] = useState<'basic' | 'hsl' | 'curves'>('basic');
  const [activeHSL, setActiveHSL] = useState<HSLColorKey>('red');
  const [activeCurveCh, setActiveCurveCh] = useState<'master' | 'r' | 'g' | 'b'>('master');
  const [kfEasing, setKfEasing] = useState<EasingType>('easeInOut');

  const clip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) ?? null,
    [clips, selectedClipId]
  );

  const tabs: { id: InspectorTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    ...(clip?.type === 'text' ? [{ id: 'text' as InspectorTab, label: 'Text', icon: Type }] : []),
    { id: 'video', label: 'Video', icon: Sliders },
    { id: 'cutout', label: 'Cutout', icon: Scissors },
    { id: 'audio', label: 'Audio', icon: Volume2 },
    { id: 'speed', label: 'Speed', icon: Gauge },
    { id: 'animation', label: 'Anim', icon: Sparkles },
    { id: 'adjustment', label: 'Color', icon: Sun },
  ];

  if (!clip) {
    return (
      <aside className="w-[310px] bg-[#15151b] border-l border-[#262632] flex flex-col shrink-0 overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-[#242430] text-xs font-bold uppercase tracking-wider text-[#9898ad]">
          Project & Canvas Settings
        </div>
        <div className="p-4 space-y-4 text-xs overflow-y-auto">
          <div className="bg-[#101016] border border-[#242432] rounded-lg p-3 space-y-2.5">
            <div className="text-[11px] font-semibold text-white">Canvas Background</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['color', 'gradient'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setProject({ canvasBgType: t })}
                  className={`py-1.5 rounded text-[11px] font-semibold capitalize ${
                    project.canvasBgType === t
                      ? 'bg-[#00e5d4] text-[#09090b]'
                      : 'bg-[#1c1c26] text-[#9898ad]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {project.canvasBgType === 'color' ? (
              <div className="flex items-center justify-between">
                <span className="text-[#9898ad]">Background Color</span>
                <input
                  type="color"
                  value={project.backgroundColor}
                  onChange={(e) => setProject({ backgroundColor: e.target.value })}
                  className="w-8 h-6 rounded bg-transparent cursor-pointer"
                />
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <input
                  type="color"
                  value={project.canvasGradient[0]}
                  onChange={(e) =>
                    setProject({ canvasGradient: [e.target.value, project.canvasGradient[1]] })
                  }
                  className="w-full h-7 rounded cursor-pointer"
                />
                <input
                  type="color"
                  value={project.canvasGradient[1]}
                  onChange={(e) =>
                    setProject({ canvasGradient: [project.canvasGradient[0], e.target.value] })
                  }
                  className="w-full h-7 rounded cursor-pointer"
                />
              </div>
            )}
          </div>
          <p className="text-[11px] text-[#7c7c92] leading-relaxed">
            Select any clip on the timeline to inspect and edit Keyframes, BG Removal, Masks,
            Animations, Speed Curves, Audio EQ, Voice Effects, and Color Grading.
          </p>
        </div>
      </aside>
    );
  }

  const localTime = Math.max(0, Math.min(clip.duration, currentTime - clip.startTime));

  const saveTransformKeyframe = () => {
    addOrUpdateKeyframe(
      clip.id,
      {
        x: clip.transform.x,
        y: clip.transform.y,
        scaleX: clip.transform.scaleX,
        scaleY: clip.transform.scaleY,
        rotation: clip.transform.rotation,
        opacity: clip.transform.opacity,
      },
      kfEasing
    );
  };

  return (
    <aside className="w-[310px] bg-[#15151b] border-l border-[#262632] flex flex-col shrink-0 overflow-hidden">
      {/* Selected Clip Header */}
      <div className="px-3 py-2 border-b border-[#23232f] flex items-center justify-between bg-[#121218]">
        <div className="min-w-0">
          <div className="text-xs font-bold text-white truncate">{clip.name}</div>
          <div className="text-[10px] text-[#7c7c92] uppercase">
            {clip.type} • {clip.duration.toFixed(2)}s
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => copyClipAttributes(clip.id)}
            title="Copy Attributes"
            className="p-1 rounded hover:bg-[#242432] text-[#8e8ea3] hover:text-white"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => pasteClipAttributes(clip.id)}
            title="Paste Attributes"
            className="p-1 rounded hover:bg-[#242432] text-[#8e8ea3] hover:text-white"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inspector Tabs */}
      <div className="flex border-b border-[#23232f] bg-[#111117] px-1 pt-1 gap-0.5 overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeInspectorTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveInspectorTab(t.id)}
              className={`flex-1 min-w-[42px] py-1.5 px-1 rounded-t-md flex flex-col items-center gap-0.5 text-[9.5px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#15151b] text-[#00e5d4] border-t-2 border-[#00e5d4]'
                  : 'text-[#7c7c92] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3.5 text-xs">
        {/* TEXT TAB */}
        {activeInspectorTab === 'text' && clip.textStyle && (
          <>
            <div className="space-y-1.5">
              <label className="text-[10.5px] font-semibold text-[#9898ad]">Text Content</label>
              <textarea
                rows={3}
                value={clip.textStyle.content}
                onChange={(e) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    textStyle: { ...c.textStyle!, content: e.target.value },
                  }))
                }
                className="w-full bg-[#0d0d13] border border-[#2a2a38] focus:border-[#00e5d4] rounded-lg p-2 text-xs text-white outline-none resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-[#8e8ea3]">Font</label>
                <select
                  value={clip.textStyle.fontFamily}
                  onChange={(e) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      textStyle: { ...c.textStyle!, fontFamily: e.target.value },
                    }))
                  }
                  className="w-full mt-0.5 bg-[#0f0f16] border border-[#2a2a38] rounded px-2 py-1 text-xs text-white"
                >
                  <option value="Montserrat">Montserrat</option>
                  <option value="Inter">Inter</option>
                  <option value="Bebas Neue">Bebas Neue</option>
                  <option value="Playfair Display">Playfair Display</option>
                  <option value="Pacifico">Pacifico</option>
                  <option value="JetBrains Mono">JetBrains Mono</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#8e8ea3]">
                  Size ({clip.textStyle.fontSize}px)
                </label>
                <input
                  type="range"
                  min={18}
                  max={180}
                  value={clip.textStyle.fontSize}
                  onChange={(e) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      textStyle: { ...c.textStyle!, fontSize: Number(e.target.value) },
                    }))
                  }
                  className="w-full mt-2"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 bg-[#101016] p-2 rounded-lg border border-[#242432]">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={clip.textStyle.color}
                  onChange={(e) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      textStyle: { ...c.textStyle!, color: e.target.value },
                    }))
                  }
                  className="w-7 h-7 rounded cursor-pointer"
                />
                <label className="flex items-center gap-1 text-[11px]">
                  <input
                    type="checkbox"
                    checked={clip.textStyle.gradientEnabled}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        textStyle: { ...c.textStyle!, gradientEnabled: e.target.checked },
                      }))
                    }
                    className="accent-[#00e5d4]"
                  />
                  Gradient
                </label>
                {clip.textStyle.gradientEnabled && (
                  <input
                    type="color"
                    value={clip.textStyle.gradientColor2}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        textStyle: { ...c.textStyle!, gradientColor2: e.target.value },
                      }))
                    }
                    className="w-7 h-7 rounded cursor-pointer"
                  />
                )}
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      textStyle: { ...c.textStyle!, italic: !c.textStyle!.italic },
                    }))
                  }
                  className={`px-2 py-0.5 rounded italic font-bold text-xs ${
                    clip.textStyle.italic ? 'bg-[#00e5d4] text-[#09090b]' : 'bg-[#222230] text-[#a1a1b5]'
                  }`}
                >
                  I
                </button>
                <button
                  onClick={() =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      textStyle: { ...c.textStyle!, underline: !c.textStyle!.underline },
                    }))
                  }
                  className={`px-2 py-0.5 rounded underline font-bold text-xs ${
                    clip.textStyle.underline ? 'bg-[#00e5d4] text-[#09090b]' : 'bg-[#222230] text-[#a1a1b5]'
                  }`}
                >
                  U
                </button>
              </div>
            </div>

            {/* Stroke, Shadow, BG Box, Curve, Karaoke */}
            <div className="space-y-2 bg-[#101016] p-2.5 rounded-lg border border-[#242432]">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={clip.textStyle.strokeEnabled}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        textStyle: { ...c.textStyle!, strokeEnabled: e.target.checked },
                      }))
                    }
                    className="accent-[#00e5d4]"
                  />
                  Outline Stroke
                </label>
                {clip.textStyle.strokeEnabled && (
                  <input
                    type="color"
                    value={clip.textStyle.strokeColor}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        textStyle: { ...c.textStyle!, strokeColor: e.target.value },
                      }))
                    }
                    className="w-6 h-5 rounded"
                  />
                )}
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={clip.textStyle.bgEnabled}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        textStyle: { ...c.textStyle!, bgEnabled: e.target.checked },
                      }))
                    }
                    className="accent-[#00e5d4]"
                  />
                  Background Box
                </label>
                {clip.textStyle.bgEnabled && (
                  <input
                    type="color"
                    value={clip.textStyle.bgColor}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        textStyle: { ...c.textStyle!, bgColor: e.target.value },
                      }))
                    }
                    className="w-6 h-5 rounded"
                  />
                )}
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={clip.textStyle.karaokeEnabled}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        textStyle: { ...c.textStyle!, karaokeEnabled: e.target.checked },
                      }))
                    }
                    className="accent-[#00e5d4]"
                  />
                  Karaoke Word Highlight
                </label>
                {clip.textStyle.karaokeEnabled && (
                  <input
                    type="color"
                    value={clip.textStyle.karaokeHighlightColor}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        textStyle: { ...c.textStyle!, karaokeHighlightColor: e.target.value },
                      }))
                    }
                    className="w-6 h-5 rounded"
                  />
                )}
              </div>

              <div>
                <div className="flex justify-between text-[10px] text-[#8e8ea3]">
                  <span>Curved Arc</span>
                  <span className="font-mono-time text-[#00e5d4]">{clip.textStyle.curveAngle}°</span>
                </div>
                <input
                  type="range"
                  min={-140}
                  max={140}
                  value={clip.textStyle.curveAngle}
                  onChange={(e) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      textStyle: { ...c.textStyle!, curveAngle: Number(e.target.value) },
                    }))
                  }
                  className="w-full"
                />
              </div>
            </div>
          </>
        )}

        {/* VIDEO / BASIC + KEYFRAMES TAB */}
        {activeInspectorTab === 'video' && (
          <>
            {clip.type === 'effect' && (
              <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
                <div className="text-[11px] font-bold text-[#a855f7]">Effect Parameters</div>
                <SliderRow
                  label="Intensity"
                  value={clip.effectIntensity ?? 70}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateClip(clip.id, { effectIntensity: v })}
                />
                <SliderRow
                  label="Speed"
                  value={clip.effectSpeed ?? 1}
                  min={0.2}
                  max={3}
                  step={0.1}
                  unit="x"
                  onChange={(v) => updateClip(clip.id, { effectSpeed: v })}
                />
              </div>
            )}

            {/* Keyframes Panel */}
            <div className="bg-[#101016] border border-amber-500/30 rounded-lg p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                  <Diamond className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  Keyframes ({clip.keyframes.length})
                </div>
                <div className="flex items-center gap-1">
                  <select
                    value={kfEasing}
                    onChange={(e) => setKfEasing(e.target.value as EasingType)}
                    className="bg-[#1c1c28] border border-[#2f2f40] rounded px-1.5 py-0.5 text-[10px] text-white"
                  >
                    <option value="linear">Linear</option>
                    <option value="easeIn">Ease In</option>
                    <option value="easeOut">Ease Out</option>
                    <option value="easeInOut">Ease In-Out</option>
                  </select>
                  <button
                    onClick={saveTransformKeyframe}
                    title="Add/Update Keyframe at Playhead (K)"
                    className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-[#09090b] text-[10px] font-bold cursor-pointer"
                  >
                    + Add ◆
                  </button>
                </div>
              </div>

              {clip.keyframes.length > 0 ? (
                <div className="space-y-1 max-h-24 overflow-y-auto">
                  {clip.keyframes.map((kf) => (
                    <div
                      key={kf.id}
                      className="flex items-center justify-between bg-[#181822] px-2 py-1 rounded text-[10px]"
                    >
                      <button
                        onClick={() => setCurrentTime(clip.startTime + kf.time)}
                        className="text-amber-300 hover:underline font-mono-time"
                      >
                        ◆ {kf.time.toFixed(2)}s ({kf.easing})
                      </button>
                      <button
                        onClick={() => removeKeyframe(clip.id, kf.id)}
                        className="text-[#7c7c92] hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => clearKeyframes(clip.id)}
                    className="text-[10px] text-rose-400 hover:underline"
                  >
                    Clear all keyframes
                  </button>
                </div>
              ) : (
                <div className="text-[10px] text-[#7c7c92]">
                  Move playhead ({localTime.toFixed(2)}s), adjust Position/Scale/Rotation/Opacity,
                  then click <span className="text-amber-300 font-semibold">+ Add ◆</span> to animate!
                </div>
              )}
            </div>

            {/* Transform */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-white">Transform</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        transform: { ...c.transform, flipH: !c.transform.flipH },
                      }))
                    }
                    title="Flip Horizontal"
                    className={`p-1 rounded ${
                      clip.transform.flipH ? 'bg-[#00e5d4] text-[#09090b]' : 'bg-[#1f1f2b] text-[#9898ad]'
                    }`}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        transform: { ...c.transform, flipV: !c.transform.flipV },
                      }))
                    }
                    title="Flip Vertical"
                    className={`p-1 rounded ${
                      clip.transform.flipV ? 'bg-[#00e5d4] text-[#09090b]' : 'bg-[#1f1f2b] text-[#9898ad]'
                    }`}
                  >
                    <FlipVertical className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      updateClip(clip.id, { transform: createDefaultTransform() }, true)
                    }
                    title="Reset Transform"
                    className="p-1 rounded bg-[#1f1f2b] text-[#9898ad] hover:text-white"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <SliderRow
                label="Scale"
                value={Math.round(clip.transform.scaleX * 100)}
                min={10}
                max={300}
                unit="%"
                onKeyframe={() => addOrUpdateKeyframe(clip.id, { scaleX: clip.transform.scaleX, scaleY: clip.transform.scaleY }, kfEasing)}
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, scaleX: v / 100, scaleY: v / 100 },
                  }))
                }
              />
              <SliderRow
                label="Position X"
                value={Math.round(clip.transform.x * 100)}
                min={-100}
                max={100}
                unit="%"
                onKeyframe={() => addOrUpdateKeyframe(clip.id, { x: clip.transform.x }, kfEasing)}
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, x: v / 100 },
                  }))
                }
              />
              <SliderRow
                label="Position Y"
                value={Math.round(clip.transform.y * 100)}
                min={-100}
                max={100}
                unit="%"
                onKeyframe={() => addOrUpdateKeyframe(clip.id, { y: clip.transform.y }, kfEasing)}
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, y: v / 100 },
                  }))
                }
              />
              <SliderRow
                label="Rotation"
                value={clip.transform.rotation}
                min={-180}
                max={180}
                unit="°"
                onKeyframe={() => addOrUpdateKeyframe(clip.id, { rotation: clip.transform.rotation }, kfEasing)}
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, rotation: v },
                  }))
                }
              />
            </div>

            {/* Blend & Opacity */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
              <div className="text-[11px] font-bold text-white">Blend & Opacity</div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#9898ad]">Blend Mode</span>
                <select
                  value={clip.transform.blendMode}
                  onChange={(e) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, blendMode: e.target.value as BlendMode },
                    }))
                  }
                  className="bg-[#1a1a25] border border-[#2c2c3c] rounded px-2 py-1 text-[11px] text-white"
                >
                  {BLEND_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <SliderRow
                label="Opacity"
                value={clip.transform.opacity}
                min={0}
                max={100}
                unit="%"
                onKeyframe={() => addOrUpdateKeyframe(clip.id, { opacity: clip.transform.opacity }, kfEasing)}
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, opacity: v },
                  }))
                }
              />
            </div>

            {/* Crop */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2">
              <div className="text-[11px] font-bold text-white">Crop</div>
              <div className="grid grid-cols-2 gap-2">
                <SliderRow
                  label="Top"
                  value={Math.round(clip.transform.cropTop * 100)}
                  min={0}
                  max={45}
                  unit="%"
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, cropTop: v / 100 },
                    }))
                  }
                />
                <SliderRow
                  label="Bottom"
                  value={Math.round(clip.transform.cropBottom * 100)}
                  min={0}
                  max={45}
                  unit="%"
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, cropBottom: v / 100 },
                    }))
                  }
                />
                <SliderRow
                  label="Left"
                  value={Math.round(clip.transform.cropLeft * 100)}
                  min={0}
                  max={45}
                  unit="%"
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, cropLeft: v / 100 },
                    }))
                  }
                />
                <SliderRow
                  label="Right"
                  value={Math.round(clip.transform.cropRight * 100)}
                  min={0}
                  max={45}
                  unit="%"
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, cropRight: v / 100 },
                    }))
                  }
                />
              </div>
            </div>

            {/* Pro Video Toggles */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-1.5">
              <div className="text-[11px] font-bold text-white mb-1">AI & Enhancement</div>
              {(
                [
                  ['stabilize', 'Video Stabilization'],
                  ['motionBlur', 'Optical Motion Blur'],
                  ['autoReframe', 'Auto Reframe'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between py-0.5 cursor-pointer">
                  <span className="text-[11px] text-[#c8c8d8]">{label}</span>
                  <input
                    type="checkbox"
                    checked={clip[key]}
                    onChange={(e) => updateClip(clip.id, { [key]: e.target.checked })}
                    className="accent-[#00e5d4]"
                  />
                </label>
              ))}
            </div>
          </>
        )}

        {/* CUTOUT (BG REMOVAL + CHROMA KEY) & MASKS TAB */}
        {activeInspectorTab === 'cutout' && (
          <>
            {/* Smart BG Removal */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-white">
                  <Wand2 className="w-3.5 h-3.5 text-[#00e5d4]" />
                  Smart BG Removal (Auto Cutout)
                </div>
                <input
                  type="checkbox"
                  checked={clip.chromaKey.smartCutout}
                  onChange={(e) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, smartCutout: e.target.checked },
                    }))
                  }
                  className="accent-[#00e5d4] w-4 h-4"
                />
              </div>
              <p className="text-[10px] text-[#7c7c92]">
                Automatically detects and removes solid/backdrop backgrounds around your subject.
              </p>
            </div>

            {/* Chroma Key (Green Screen) */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-white">Chroma Key (Green Screen)</span>
                <input
                  type="checkbox"
                  checked={clip.chromaKey.enabled}
                  onChange={(e) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, enabled: e.target.checked },
                    }))
                  }
                  className="accent-[#00e5d4] w-4 h-4"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#9898ad]">Key Color Picker</span>
                <div className="flex items-center gap-1.5">
                  {['#00ff00', '#0000ff', '#000000'].map((hex) => (
                    <button
                      key={hex}
                      onClick={() =>
                        updateClip(clip.id, (c) => ({
                          ...c,
                          chromaKey: { ...c.chromaKey, color: hex, enabled: true },
                        }))
                      }
                      style={{ backgroundColor: hex }}
                      className="w-4 h-4 rounded-full border border-white/40 cursor-pointer"
                    />
                  ))}
                  <input
                    type="color"
                    value={clip.chromaKey.color}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        chromaKey: { ...c.chromaKey, color: e.target.value, enabled: true },
                      }))
                    }
                    className="w-7 h-5 rounded cursor-pointer"
                  />
                </div>
              </div>

              <SliderRow
                label="Strength / Tolerance"
                value={clip.chromaKey.tolerance}
                min={0}
                max={100}
                unit="%"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    chromaKey: { ...c.chromaKey, tolerance: v },
                  }))
                }
              />
              <SliderRow
                label="Edge Feather"
                value={clip.chromaKey.feather}
                min={0}
                max={100}
                unit="%"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    chromaKey: { ...c.chromaKey, feather: v },
                  }))
                }
              />
              <SliderRow
                label="Spill Suppression"
                value={clip.chromaKey.spillSuppression}
                min={0}
                max={100}
                unit="%"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    chromaKey: { ...c.chromaKey, spillSuppression: v },
                  }))
                }
              />
            </div>

            {/* Geometric Masks */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-white">Mask Shape</span>
                <label className="flex items-center gap-1 text-[10px] text-[#9898ad]">
                  <input
                    type="checkbox"
                    checked={clip.mask.invert}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        mask: { ...c.mask, invert: e.target.checked },
                      }))
                    }
                    className="accent-[#00e5d4]"
                  />
                  Invert
                </label>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {MASK_TYPES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        mask: { ...c.mask, type: m.id },
                      }))
                    }
                    className={`py-1.5 rounded text-[10px] font-semibold border transition cursor-pointer ${
                      clip.mask.type === m.id
                        ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                        : 'bg-[#171720] border-[#282838] text-[#9898ad] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {clip.mask.type !== 'none' && (
                <div className="space-y-2 pt-1">
                  <SliderRow
                    label="Mask Width"
                    value={Math.round(clip.mask.width * 100)}
                    min={10}
                    max={100}
                    unit="%"
                    onChange={(v) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        mask: { ...c.mask, width: v / 100 },
                      }))
                    }
                  />
                  <SliderRow
                    label="Mask Height"
                    value={Math.round(clip.mask.height * 100)}
                    min={10}
                    max={100}
                    unit="%"
                    onChange={(v) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        mask: { ...c.mask, height: v / 100 },
                      }))
                    }
                  />
                  <SliderRow
                    label="Mask Feather"
                    value={clip.mask.feather}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        mask: { ...c.mask, feather: v },
                      }))
                    }
                  />
                  <SliderRow
                    label="Mask Rotation"
                    value={clip.mask.rotation}
                    min={-180}
                    max={180}
                    unit="°"
                    onChange={(v) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        mask: { ...c.mask, rotation: v },
                      }))
                    }
                  />
                  <SliderRow
                    label="Position X"
                    value={Math.round(clip.mask.x * 100)}
                    min={-50}
                    max={50}
                    unit="%"
                    onChange={(v) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        mask: { ...c.mask, x: v / 100 },
                      }))
                    }
                  />
                  <SliderRow
                    label="Position Y"
                    value={Math.round(clip.mask.y * 100)}
                    min={-50}
                    max={50}
                    unit="%"
                    onChange={(v) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        mask: { ...c.mask, y: v / 100 },
                      }))
                    }
                  />
                </div>
              )}
            </div>
          </>
        )}

        {/* AUDIO TAB */}
        {activeInspectorTab === 'audio' && (
          <>
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-white">Audio Mix</span>
                <label className="flex items-center gap-1 text-[10px] text-[#9898ad]">
                  <input
                    type="checkbox"
                    checked={clip.audio.muted}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        audio: { ...c.audio, muted: e.target.checked },
                      }))
                    }
                    className="accent-rose-500"
                  />
                  Mute
                </label>
              </div>
              <SliderRow
                label="Volume"
                value={clip.audio.volume}
                min={0}
                max={200}
                unit="%"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, volume: v } }))
                }
              />
              <SliderRow
                label="Fade In"
                value={clip.audio.fadeIn}
                min={0}
                max={Math.min(5, clip.duration)}
                step={0.1}
                unit="s"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, fadeIn: v } }))
                }
              />
              <SliderRow
                label="Fade Out"
                value={clip.audio.fadeOut}
                min={0}
                max={Math.min(5, clip.duration)}
                step={0.1}
                unit="s"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, fadeOut: v } }))
                }
              />
              <SliderRow
                label="Pitch"
                value={clip.audio.pitch}
                min={-12}
                max={12}
                unit="st"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, pitch: v } }))
                }
              />
              <SliderRow
                label="Stereo Pan"
                value={clip.audio.pan}
                min={-100}
                max={100}
                unit="%"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, pan: v } }))
                }
              />
            </div>

            {/* Voice Changer / Effects */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2">
              <div className="text-[11px] font-bold text-white">Voice Changer & Effects</div>
              <div className="grid grid-cols-2 gap-1.5">
                {VOICE_EFFECTS.map((ve) => (
                  <button
                    key={ve.id}
                    onClick={() =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        audio: { ...c.audio, voiceEffect: ve.id },
                      }))
                    }
                    className={`py-1.5 rounded text-[10.5px] font-semibold border transition cursor-pointer ${
                      clip.audio.voiceEffect === ve.id
                        ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                        : 'bg-[#171720] border-[#282838] text-[#9898ad] hover:text-white'
                    }`}
                  >
                    {ve.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3-Band EQ */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2">
              <div className="text-[11px] font-bold text-white">3-Band Equalizer</div>
              <SliderRow
                label="Bass (Low)"
                value={clip.audio.eqLow}
                min={-12}
                max={12}
                unit="dB"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, eqLow: v } }))
                }
              />
              <SliderRow
                label="Mid"
                value={clip.audio.eqMid}
                min={-12}
                max={12}
                unit="dB"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, eqMid: v } }))
                }
              />
              <SliderRow
                label="Treble (High)"
                value={clip.audio.eqHigh}
                min={-12}
                max={12}
                unit="dB"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, eqHigh: v } }))
                }
              />
            </div>

            {clip.type === 'video' && (
              <button
                onClick={() => detachAudio(clip.id)}
                className="w-full py-2 rounded-lg bg-[#222232] hover:bg-[#2d2d44] text-[#00e5d4] text-xs font-bold cursor-pointer"
              >
                Detach Audio to Separate Track
              </button>
            )}
          </>
        )}

        {/* SPEED & SPEED CURVE TAB */}
        {activeInspectorTab === 'speed' && (
          <>
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
              <div className="text-[11px] font-bold text-white">Standard Speed</div>
              <SliderRow
                label="Playback Rate"
                value={clip.speed.rate}
                min={0.1}
                max={8}
                step={0.1}
                unit="x"
                onChange={(v) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    speed: { ...c.speed, rate: v, curvePreset: 'none' },
                  }))
                }
              />
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={clip.speed.reverse}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        speed: { ...c.speed, reverse: e.target.checked },
                      }))
                    }
                    className="accent-[#00e5d4]"
                  />
                  Reverse Clip
                </label>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={clip.speed.maintainPitch}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        speed: { ...c.speed, maintainPitch: e.target.checked },
                      }))
                    }
                    className="accent-[#00e5d4]"
                  />
                  Keep Pitch
                </label>
              </div>
              <button
                onClick={() => freezeFrameAtPlayhead(clip.id)}
                className="w-full py-1.5 rounded bg-[#1f1f2e] hover:bg-[#2a2a3e] text-[#00e5d4] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Snowflake className="w-3.5 h-3.5" /> Freeze Frame at Playhead
              </button>
            </div>

            {/* Speed Curve (Speed Ramping) */}
            <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
              <div className="text-[11px] font-bold text-white">Speed Curve (Speed Ramping)</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['none', 'None'],
                    ['montage', 'Montage'],
                    ['hero', 'Hero'],
                    ['bullet', 'Bullet'],
                    ['jumpCut', 'Jump Cut'],
                    ['flashIn', 'Flash In'],
                    ['flashOut', 'Flash Out'],
                    ['custom', 'Custom'],
                  ] as [SpeedCurvePreset, string][]
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    onClick={() =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        speed: {
                          ...c.speed,
                          curvePreset: preset,
                          curvePoints: SPEED_CURVE_PRESETS[preset].map((p) => ({ ...p })),
                        },
                      }))
                    }
                    className={`py-1.5 rounded text-[10px] font-semibold border transition cursor-pointer ${
                      clip.speed.curvePreset === preset
                        ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                        : 'bg-[#171720] border-[#282838] text-[#9898ad] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Visual SVG Curve Graph */}
              <div className="bg-[#0a0a10] border border-[#262634] rounded-lg p-2">
                <svg viewBox="0 0 240 100" className="w-full h-24">
                  {/* 1x baseline */}
                  <line x1="0" y1="78" x2="240" y2="78" stroke="#2c2c3c" strokeDasharray="3 3" />
                  <polyline
                    fill="none"
                    stroke="#00e5d4"
                    strokeWidth="2.5"
                    points={clip.speed.curvePoints
                      .map((p) => `${(p.t * 228 + 6).toFixed(1)},${(94 - Math.min(5, p.speed) * 17).toFixed(1)}`)
                      .join(' ')}
                  />
                  {clip.speed.curvePoints.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={p.t * 228 + 6}
                      cy={94 - Math.min(5, p.speed) * 17}
                      r={4.5}
                      fill="#00e5d4"
                      stroke="#09090b"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>
                {clip.speed.curvePreset !== 'none' && (
                  <div className="space-y-1 mt-1">
                    {clip.speed.curvePoints.map((pt, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-[10px]">
                        <span className="text-[#7c7c92] w-10">Pt {idx + 1}</span>
                        <input
                          type="range"
                          min={0.2}
                          max={5}
                          step={0.1}
                          value={pt.speed}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            updateClip(clip.id, (c) => ({
                              ...c,
                              speed: {
                                ...c.speed,
                                curvePreset: 'custom',
                                curvePoints: c.speed.curvePoints.map((p, i) =>
                                  i === idx ? { ...p, speed: val } : p
                                ),
                              },
                            }));
                          }}
                          className="flex-1"
                        />
                        <span className="font-mono-time text-[#00e5d4] w-8 text-right">
                          {pt.speed.toFixed(1)}x
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ANIMATION TAB (IN / OUT / COMBO) */}
        {activeInspectorTab === 'animation' && (
          <>
            <div className="grid grid-cols-3 gap-1 bg-[#101016] p-1 rounded-lg border border-[#242432]">
              {(['in', 'out', 'combo'] as const).map((sub) => (
                <button
                  key={sub}
                  onClick={() => setAnimSub(sub)}
                  className={`py-1.5 rounded text-[11px] font-bold uppercase transition cursor-pointer ${
                    animSub === sub ? 'bg-[#00e5d4] text-[#09090b]' : 'text-[#8e8ea3] hover:text-white'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>

            {animSub === 'in' && (
              <div className="space-y-2.5">
                <SliderRow
                  label="In Duration"
                  value={clip.animation.inDuration}
                  min={0.1}
                  max={Math.min(3, clip.duration)}
                  step={0.05}
                  unit="s"
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      animation: { ...c.animation, inDuration: v },
                    }))
                  }
                />
                <div className="grid grid-cols-2 gap-1.5">
                  {ANIM_IN.map((a) => (
                    <button
                      key={a.id}
                      onClick={() =>
                        updateClip(clip.id, (c) => ({
                          ...c,
                          animation: { ...c.animation, inType: a.id },
                        }))
                      }
                      className={`py-2 px-2 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        clip.animation.inType === a.id
                          ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                          : 'bg-[#101016] border-[#262634] text-[#c8c8d8] hover:border-[#3e3e54]'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {animSub === 'out' && (
              <div className="space-y-2.5">
                <SliderRow
                  label="Out Duration"
                  value={clip.animation.outDuration}
                  min={0.1}
                  max={Math.min(3, clip.duration)}
                  step={0.05}
                  unit="s"
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      animation: { ...c.animation, outDuration: v },
                    }))
                  }
                />
                <div className="grid grid-cols-2 gap-1.5">
                  {ANIM_OUT.map((a) => (
                    <button
                      key={a.id}
                      onClick={() =>
                        updateClip(clip.id, (c) => ({
                          ...c,
                          animation: { ...c.animation, outType: a.id },
                        }))
                      }
                      className={`py-2 px-2 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        clip.animation.outType === a.id
                          ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                          : 'bg-[#101016] border-[#262634] text-[#c8c8d8] hover:border-[#3e3e54]'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {animSub === 'combo' && (
              <div className="space-y-2.5">
                <SliderRow
                  label="Loop Speed"
                  value={clip.animation.comboSpeed}
                  min={0.25}
                  max={3}
                  step={0.05}
                  unit="x"
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      animation: { ...c.animation, comboSpeed: v },
                    }))
                  }
                />
                <div className="grid grid-cols-2 gap-1.5">
                  {ANIM_COMBO.map((a) => (
                    <button
                      key={a.id}
                      onClick={() =>
                        updateClip(clip.id, (c) => ({
                          ...c,
                          animation: { ...c.animation, comboType: a.id },
                        }))
                      }
                      className={`py-2 px-2 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        clip.animation.comboType === a.id
                          ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                          : 'bg-[#101016] border-[#262634] text-[#c8c8d8] hover:border-[#3e3e54]'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ADJUSTMENT / COLOR GRADING (BASIC + HSL + RGB CURVES) */}
        {activeInspectorTab === 'adjustment' && (
          <>
            <div className="flex items-center justify-between">
              <div className="grid grid-cols-3 gap-1 bg-[#101016] p-1 rounded-lg border border-[#242432] flex-1 mr-2">
                {(['basic', 'hsl', 'curves'] as const).map((sub) => (
                  <button
                    key={sub}
                    onClick={() => setColorSub(sub)}
                    className={`py-1 rounded text-[10.5px] font-bold uppercase cursor-pointer ${
                      colorSub === sub ? 'bg-[#00e5d4] text-[#09090b]' : 'text-[#8e8ea3]'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
              <button
                onClick={() => updateClip(clip.id, { color: createDefaultColor() }, true)}
                title="Reset Color Grade"
                className="p-1.5 rounded bg-[#1d1d29] hover:bg-[#2a2a3a] text-[#9898ad] hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {colorSub === 'basic' && (
              <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
                {(
                  [
                    ['brightness', 'Brightness', -100, 100],
                    ['contrast', 'Contrast', -100, 100],
                    ['saturation', 'Saturation', -100, 100],
                    ['exposure', 'Exposure', -100, 100],
                    ['temperature', 'Temperature', -100, 100],
                    ['tint', 'Tint / Hue', -100, 100],
                    ['vibrance', 'Vibrance', -100, 100],
                    ['highlights', 'Highlights', -100, 100],
                    ['shadows', 'Shadows', -100, 100],
                    ['fade', 'Matte Fade', 0, 100],
                    ['vignette', 'Vignette', 0, 100],
                    ['grain', 'Film Grain', 0, 100],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <SliderRow
                    key={key}
                    label={label}
                    value={clip.color[key]}
                    min={min}
                    max={max}
                    onChange={(v) =>
                      updateClip(clip.id, (c) => ({
                        ...c,
                        color: { ...c.color, [key]: v },
                      }))
                    }
                  />
                ))}
              </div>
            )}

            {colorSub === 'hsl' && (
              <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-3">
                <div className="flex items-center justify-between gap-1">
                  {HSL_KEYS.map((k) => (
                    <button
                      key={k}
                      onClick={() => setActiveHSL(k)}
                      title={k}
                      style={{ backgroundColor: HSL_COLORS[k] }}
                      className={`w-6 h-6 rounded-full cursor-pointer transition ${
                        activeHSL === k ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
                <SliderRow
                  label={`${activeHSL.toUpperCase()} Hue`}
                  value={clip.color.hsl[activeHSL].h}
                  min={-100}
                  max={100}
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      color: {
                        ...c.color,
                        tint: Math.round(v * 0.5),
                        hsl: { ...c.color.hsl, [activeHSL]: { ...c.color.hsl[activeHSL], h: v } },
                      },
                    }))
                  }
                />
                <SliderRow
                  label={`${activeHSL.toUpperCase()} Saturation`}
                  value={clip.color.hsl[activeHSL].s}
                  min={-100}
                  max={100}
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      color: {
                        ...c.color,
                        hsl: { ...c.color.hsl, [activeHSL]: { ...c.color.hsl[activeHSL], s: v } },
                      },
                    }))
                  }
                />
                <SliderRow
                  label={`${activeHSL.toUpperCase()} Luminance`}
                  value={clip.color.hsl[activeHSL].l}
                  min={-100}
                  max={100}
                  onChange={(v) =>
                    updateClip(clip.id, (c) => ({
                      ...c,
                      color: {
                        ...c.color,
                        hsl: { ...c.color.hsl, [activeHSL]: { ...c.color.hsl[activeHSL], l: v } },
                      },
                    }))
                  }
                />
              </div>
            )}

            {colorSub === 'curves' && (
              <div className="bg-[#101016] border border-[#242432] rounded-lg p-2.5 space-y-2.5">
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      ['master', 'White', '#ffffff'],
                      ['r', 'Red', '#ef4444'],
                      ['g', 'Green', '#22c55e'],
                      ['b', 'Blue', '#3b82f6'],
                    ] as const
                  ).map(([ch, label, col]) => (
                    <button
                      key={ch}
                      onClick={() => setActiveCurveCh(ch)}
                      className={`py-1 rounded text-[10px] font-bold border ${
                        activeCurveCh === ch ? 'border-white bg-[#232333]' : 'border-[#262634]'
                      }`}
                      style={{ color: col }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <svg viewBox="0 0 180 180" className="w-full aspect-square bg-[#09090f] rounded border border-[#262634]">
                  <line x1="0" y1="180" x2="180" y2="0" stroke="#262636" strokeDasharray="3 3" />
                  <polyline
                    fill="none"
                    stroke={
                      activeCurveCh === 'r'
                        ? '#ef4444'
                        : activeCurveCh === 'g'
                          ? '#22c55e'
                          : activeCurveCh === 'b'
                            ? '#3b82f6'
                            : '#00e5d4'
                    }
                    strokeWidth="2.5"
                    points={clip.color.curves[activeCurveCh]
                      .map((p) => `${(p.x * 180).toFixed(1)},${((1 - p.y) * 180).toFixed(1)}`)
                      .join(' ')}
                  />
                  {clip.color.curves[activeCurveCh].map((p, i) => (
                    <circle
                      key={i}
                      cx={p.x * 180}
                      cy={(1 - p.y) * 180}
                      r={4.5}
                      fill="#ffffff"
                    />
                  ))}
                </svg>

                <SliderRow
                  label="Midtone Lift"
                  value={Math.round((clip.color.curves[activeCurveCh][1]?.y ?? 0.5) * 100)}
                  min={10}
                  max={90}
                  unit="%"
                  onChange={(v) => {
                    const ny = v / 100;
                    updateClip(clip.id, (c) => ({
                      ...c,
                      color: {
                        ...c.color,
                        brightness: activeCurveCh === 'master' ? Math.round((ny - 0.5) * 90) : c.color.brightness,
                        curves: {
                          ...c.color.curves,
                          [activeCurveCh]: c.color.curves[activeCurveCh].map((pt, idx) =>
                            idx === 1 ? { ...pt, y: ny } : pt
                          ),
                        },
                      },
                    }));
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onKeyframe?: () => void;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onKeyframe,
  onChange,
}) => (
  <div className="space-y-0.5">
    <div className="flex items-center justify-between text-[10.5px]">
      <div className="flex items-center gap-1.5">
        {onKeyframe && (
          <button
            onClick={onKeyframe}
            title={`Add Keyframe for ${label}`}
            className="text-[#7c7c92] hover:text-amber-400 transition cursor-pointer"
          >
            <Diamond className="w-3 h-3" />
          </button>
        )}
        <span className="text-[#b6b6c8]">{label}</span>
      </div>
      <span className="font-mono-time text-[#00e5d4]">
        {Number.isInteger(step) ? Math.round(value) : value.toFixed(2)}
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
