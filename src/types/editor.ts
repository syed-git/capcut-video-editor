export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '21:9' | '4:3';

export type TrackType =
  | 'video'
  | 'overlay'
  | 'audio'
  | 'text'
  | 'sticker'
  | 'effect'
  | 'adjustment';

export type ClipType =
  | 'video'
  | 'image'
  | 'audio'
  | 'text'
  | 'sticker'
  | 'effect'
  | 'adjustment';

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'hard-light'
  | 'soft-light'
  | 'difference';

export type EasingType = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';

export type MaskType =
  | 'none'
  | 'split'
  | 'horizontal'
  | 'mirror'
  | 'circle'
  | 'rectangle'
  | 'heart'
  | 'star';

export type VoiceEffectType =
  | 'none'
  | 'chipmunk'
  | 'deep'
  | 'robot'
  | 'echo'
  | 'radio'
  | 'megaphone'
  | 'tremolo';

export type TransitionType =
  | 'none'
  | 'dissolve'
  | 'fadeBlack'
  | 'fadeWhite'
  | 'slideLeft'
  | 'slideRight'
  | 'slideUp'
  | 'slideDown'
  | 'wipeLeft'
  | 'wipeRight'
  | 'zoomIn'
  | 'zoomOut'
  | 'spin'
  | 'blur'
  | 'glitch'
  | 'flash'
  | 'circleIris'
  | 'split';

export type AnimationInType =
  | 'none'
  | 'fadeIn'
  | 'zoomIn'
  | 'slideUp'
  | 'slideDown'
  | 'slideLeft'
  | 'slideRight'
  | 'bounceIn'
  | 'spinIn'
  | 'glitchIn'
  | 'popIn'
  | 'typewriter'
  | 'blurIn';

export type AnimationOutType =
  | 'none'
  | 'fadeOut'
  | 'zoomOut'
  | 'slideUp'
  | 'slideDown'
  | 'slideLeft'
  | 'slideRight'
  | 'spinOut'
  | 'shrinkOut'
  | 'blurOut';

export type AnimationComboType =
  | 'none'
  | 'pendulum'
  | 'pulse'
  | 'float'
  | 'jitter'
  | 'wobble'
  | 'spin'
  | 'heartbeat'
  | 'wave';

export type VideoEffectType =
  | 'glitch'
  | 'rgbSplit'
  | 'vhs'
  | 'filmGrain'
  | 'vignette'
  | 'blur'
  | 'motionBlur'
  | 'pixelate'
  | 'halftone'
  | 'chromatic'
  | 'shake'
  | 'zoomPulse'
  | 'flash'
  | 'mirror'
  | 'kaleidoscope'
  | 'thermal'
  | 'neonEdge'
  | 'rain'
  | 'snow'
  | 'sparkle'
  | 'lightLeak'
  | 'oldFilm'
  | 'crtScanlines';

export type SpeedCurvePreset =
  | 'none'
  | 'montage'
  | 'hero'
  | 'bullet'
  | 'jumpCut'
  | 'flashIn'
  | 'flashOut'
  | 'custom';

export interface SpeedCurvePoint {
  t: number; // 0 to 1
  speed: number; // 0.1 to 8
}

export interface HSLChannel {
  h: number; // -180 to 180
  s: number; // -100 to 100
  l: number; // -100 to 100
}

export type HSLColorKey =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'cyan'
  | 'blue'
  | 'purple'
  | 'magenta';

export interface CurvePoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface ColorAdjustments {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  exposure: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  vibrance: number; // -100..100
  sharpness: number; // 0..100
  fade: number; // 0..100
  vignette: number; // 0..100
  grain: number; // 0..100
  hsl: Record<HSLColorKey, HSLChannel>;
  curves: {
    master: CurvePoint[];
    r: CurvePoint[];
    g: CurvePoint[];
    b: CurvePoint[];
  };
}

export interface TransformSettings {
  x: number; // normalized offset from center (-1 to 1, where 0 is center)
  y: number;
  scaleX: number; // 1 = 100%
  scaleY: number;
  uniformScale: boolean;
  rotation: number; // degrees
  flipH: boolean;
  flipV: boolean;
  opacity: number; // 0..100
  blendMode: BlendMode;
  cropTop: number; // 0..0.49
  cropBottom: number;
  cropLeft: number;
  cropRight: number;
}

export interface AudioSettings {
  volume: number; // 0..200 (%)
  muted: boolean;
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  pitch: number; // -12..12 semitones
  pan: number; // -100..100
  voiceEffect: VoiceEffectType;
  noiseReduction: boolean;
  normalize: boolean;
  eqLow: number; // -12..12 dB
  eqMid: number;
  eqHigh: number;
}

export interface SpeedSettings {
  rate: number; // 0.1..10
  reverse: boolean;
  maintainPitch: boolean;
  curvePreset: SpeedCurvePreset;
  curvePoints: SpeedCurvePoint[];
  freezeFrame: boolean;
  freezeTime?: number;
}

export interface AnimationSettings {
  inType: AnimationInType;
  inDuration: number; // seconds
  outType: AnimationOutType;
  outDuration: number;
  comboType: AnimationComboType;
  comboSpeed: number; // 0.25..3
}

export interface TransitionConfig {
  type: TransitionType;
  duration: number; // seconds (0.1..3)
}

export interface ChromaKeySettings {
  enabled: boolean;
  color: string; // hex e.g. #00ff00
  tolerance: number; // 0..100
  feather: number; // 0..100
  spillSuppression: number; // 0..100
  smartCutout: boolean;
}

export interface MaskSettings {
  type: MaskType;
  x: number; // -0.5..0.5
  y: number;
  width: number; // 0.05..1
  height: number;
  rotation: number; // degrees
  feather: number; // 0..100
  invert: boolean;
  cornerRadius: number; // 0..50
}

export interface TextStyle {
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  underline: boolean;
  color: string;
  gradientEnabled: boolean;
  gradientColor2: string;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  strokeEnabled: boolean;
  strokeColor: string;
  strokeWidth: number;
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  bgEnabled: boolean;
  bgColor: string;
  bgOpacity: number;
  bgPadding: number;
  bgRadius: number;
  curveAngle: number; // -180..180
  karaokeEnabled: boolean;
  karaokeHighlightColor: string;
  templateId?: string;
}

export interface KeyframeValues {
  x?: number;
  y?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  opacity?: number;
  volume?: number;
  brightness?: number;
  contrast?: number;
  saturation?: number;
}

export interface Keyframe {
  id: string;
  time: number; // seconds relative to clip start
  easing: EasingType;
  values: KeyframeValues;
}

export interface Clip {
  id: string;
  trackId: string;
  assetId?: string;
  name: string;
  type: ClipType;
  startTime: number; // timeline start in seconds
  duration: number; // timeline duration in seconds
  trimStart: number; // source in-point in seconds
  sourceDuration: number; // total source duration in seconds
  colorTag: string;
  transform: TransformSettings;
  audio: AudioSettings;
  speed: SpeedSettings;
  animation: AnimationSettings;
  transitionIn: TransitionConfig;
  transitionOut: TransitionConfig;
  filter: {
    presetId: string;
    intensity: number; // 0..100
  };
  color: ColorAdjustments;
  chromaKey: ChromaKeySettings;
  mask: MaskSettings;
  keyframes: Keyframe[];
  textStyle?: TextStyle;
  stickerId?: string;
  effectType?: VideoEffectType;
  effectIntensity?: number; // 0..100
  effectSpeed?: number; // 0.2..3
  stabilize: boolean;
  motionBlur: boolean;
  autoReframe: boolean;
  linkedClipId?: string;
}

export interface Track {
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  hidden: boolean;
  locked: boolean;
  volume: number; // 0..100
  height: number; // px
}

export interface MediaAsset {
  id: string;
  name: string;
  type: 'video' | 'image' | 'audio';
  url: string;
  duration: number;
  width?: number;
  height?: number;
  thumbnail?: string;
  waveform?: number[];
  proceduralId?: string; // built-in procedural video/image/audio
  category?: string;
}

export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  color: string;
}

export interface ProjectSettings {
  name: string;
  aspectRatio: AspectRatio;
  width: number;
  height: number;
  fps: number;
  backgroundColor: string;
  canvasBgType: 'color' | 'blur' | 'gradient';
  canvasGradient: [string, string];
}

export type LeftTab =
  | 'media'
  | 'audio'
  | 'text'
  | 'stickers'
  | 'effects'
  | 'transitions'
  | 'filters'
  | 'adjustment'
  | 'templates';

export type InspectorTab =
  | 'video'
  | 'cutout'
  | 'audio'
  | 'speed'
  | 'animation'
  | 'adjustment'
  | 'text';

export type TimelineTool = 'select' | 'razor';

export interface ExportOptions {
  fileName: string;
  format: 'mp4' | 'webm' | 'wav' | 'png';
  resolution: '480p' | '720p' | '1080p' | '2k' | '4k';
  fps: 24 | 25 | 30 | 50 | 60;
  quality: 'low' | 'recommended' | 'high' | 'ultra';
  rangeMode: 'full' | 'selection';
  includeAudio: boolean;
}
