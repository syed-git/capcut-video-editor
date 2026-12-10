import {
  AnimationSettings,
  AudioSettings,
  ChromaKeySettings,
  Clip,
  ClipType,
  ColorAdjustments,
  HSLColorKey,
  MaskSettings,
  MediaAsset,
  SpeedCurvePoint,
  SpeedCurvePreset,
  SpeedSettings,
  TextStyle,
  TransformSettings,
  TransitionType,
  VideoEffectType,
} from '../types/editor';
import { uid } from '../utils/time';

export const HSL_KEYS: HSLColorKey[] = [
  'red',
  'orange',
  'yellow',
  'green',
  'cyan',
  'blue',
  'purple',
  'magenta',
];

export const HSL_COLORS: Record<HSLColorKey, string> = {
  red: '#ef4444',
  orange: '#f97316',
  yellow: '#eab308',
  green: '#22c55e',
  cyan: '#06b6d4',
  blue: '#3b82f6',
  purple: '#a855f7',
  magenta: '#ec4899',
};

export function createDefaultColor(): ColorAdjustments {
  return {
    brightness: 0,
    contrast: 0,
    saturation: 0,
    exposure: 0,
    highlights: 0,
    shadows: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    sharpness: 0,
    fade: 0,
    vignette: 0,
    grain: 0,
    hsl: {
      red: { h: 0, s: 0, l: 0 },
      orange: { h: 0, s: 0, l: 0 },
      yellow: { h: 0, s: 0, l: 0 },
      green: { h: 0, s: 0, l: 0 },
      cyan: { h: 0, s: 0, l: 0 },
      blue: { h: 0, s: 0, l: 0 },
      purple: { h: 0, s: 0, l: 0 },
      magenta: { h: 0, s: 0, l: 0 },
    },
    curves: {
      master: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 },
      ],
      r: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 },
      ],
      g: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 },
      ],
      b: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 },
      ],
    },
  };
}

export function createDefaultTransform(): TransformSettings {
  return {
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    uniformScale: true,
    rotation: 0,
    flipH: false,
    flipV: false,
    opacity: 100,
    blendMode: 'source-over',
    cropTop: 0,
    cropBottom: 0,
    cropLeft: 0,
    cropRight: 0,
  };
}

export function createDefaultAudio(): AudioSettings {
  return {
    volume: 100,
    muted: false,
    fadeIn: 0,
    fadeOut: 0,
    pitch: 0,
    pan: 0,
    voiceEffect: 'none',
    noiseReduction: false,
    normalize: false,
    eqLow: 0,
    eqMid: 0,
    eqHigh: 0,
  };
}

export const SPEED_CURVE_PRESETS: Record<SpeedCurvePreset, SpeedCurvePoint[]> = {
  none: [
    { t: 0, speed: 1 },
    { t: 0.5, speed: 1 },
    { t: 1, speed: 1 },
  ],
  montage: [
    { t: 0, speed: 0.4 },
    { t: 0.25, speed: 3.2 },
    { t: 0.5, speed: 0.5 },
    { t: 0.75, speed: 2.8 },
    { t: 1, speed: 0.6 },
  ],
  hero: [
    { t: 0, speed: 2.5 },
    { t: 0.35, speed: 0.3 },
    { t: 0.65, speed: 0.3 },
    { t: 1, speed: 2.5 },
  ],
  bullet: [
    { t: 0, speed: 4.0 },
    { t: 0.2, speed: 0.25 },
    { t: 0.8, speed: 0.25 },
    { t: 1, speed: 3.5 },
  ],
  jumpCut: [
    { t: 0, speed: 1 },
    { t: 0.4, speed: 4.5 },
    { t: 0.6, speed: 0.5 },
    { t: 1, speed: 1 },
  ],
  flashIn: [
    { t: 0, speed: 4.0 },
    { t: 0.3, speed: 1.0 },
    { t: 1, speed: 1.0 },
  ],
  flashOut: [
    { t: 0, speed: 1.0 },
    { t: 0.7, speed: 1.0 },
    { t: 1, speed: 4.0 },
  ],
  custom: [
    { t: 0, speed: 1 },
    { t: 0.25, speed: 1.5 },
    { t: 0.5, speed: 0.5 },
    { t: 0.75, speed: 2.0 },
    { t: 1, speed: 1 },
  ],
};

export function createDefaultSpeed(): SpeedSettings {
  return {
    rate: 1,
    reverse: false,
    maintainPitch: true,
    curvePreset: 'none',
    curvePoints: SPEED_CURVE_PRESETS.none.map((p) => ({ ...p })),
    freezeFrame: false,
  };
}

export function createDefaultAnimation(): AnimationSettings {
  return {
    inType: 'none',
    inDuration: 0.5,
    outType: 'none',
    outDuration: 0.5,
    comboType: 'none',
    comboSpeed: 1,
  };
}

export function createDefaultChromaKey(): ChromaKeySettings {
  return {
    enabled: false,
    color: '#00ff00',
    tolerance: 35,
    feather: 15,
    spillSuppression: 25,
    smartCutout: false,
  };
}

export function createDefaultMask(): MaskSettings {
  return {
    type: 'none',
    x: 0,
    y: 0,
    width: 0.6,
    height: 0.6,
    rotation: 0,
    feather: 5,
    invert: false,
    cornerRadius: 12,
  };
}

export function createDefaultTextStyle(overrides?: Partial<TextStyle>): TextStyle {
  return {
    content: 'Tap to edit text',
    fontFamily: 'Montserrat',
    fontSize: 72,
    fontWeight: 800,
    italic: false,
    underline: false,
    color: '#ffffff',
    gradientEnabled: false,
    gradientColor2: '#00e5d4',
    align: 'center',
    letterSpacing: 1,
    lineHeight: 1.2,
    strokeEnabled: true,
    strokeColor: '#000000',
    strokeWidth: 4,
    shadowEnabled: true,
    shadowColor: 'rgba(0,0,0,0.75)',
    shadowBlur: 12,
    shadowOffsetX: 0,
    shadowOffsetY: 4,
    bgEnabled: false,
    bgColor: '#000000',
    bgOpacity: 65,
    bgPadding: 18,
    bgRadius: 12,
    curveAngle: 0,
    karaokeEnabled: false,
    karaokeHighlightColor: '#00e5d4',
    ...overrides,
  };
}

export function createClip(params: {
  trackId: string;
  type: ClipType;
  name: string;
  startTime: number;
  duration: number;
  assetId?: string;
  sourceDuration?: number;
  textStyle?: Partial<TextStyle>;
  stickerId?: string;
  effectType?: VideoEffectType;
  colorTag?: string;
}): Clip {
  const defaultColorTags: Record<ClipType, string> = {
    video: '#0ea5e9',
    image: '#6366f1',
    audio: '#10b981',
    text: '#f59e0b',
    sticker: '#ec4899',
    effect: '#a855f7',
    adjustment: '#14b8a6',
  };

  return {
    id: uid('clip'),
    trackId: params.trackId,
    assetId: params.assetId,
    name: params.name,
    type: params.type,
    startTime: params.startTime,
    duration: params.duration,
    trimStart: 0,
    sourceDuration: params.sourceDuration ?? params.duration,
    colorTag: params.colorTag ?? defaultColorTags[params.type],
    transform: createDefaultTransform(),
    audio: createDefaultAudio(),
    speed: createDefaultSpeed(),
    animation: createDefaultAnimation(),
    transitionIn: { type: 'none', duration: 0.6 },
    transitionOut: { type: 'none', duration: 0.6 },
    filter: { presetId: 'none', intensity: 100 },
    color: createDefaultColor(),
    chromaKey: createDefaultChromaKey(),
    mask: createDefaultMask(),
    keyframes: [],
    textStyle: params.type === 'text' ? createDefaultTextStyle(params.textStyle) : undefined,
    stickerId: params.stickerId,
    effectType: params.effectType,
    effectIntensity: 70,
    effectSpeed: 1,
    stabilize: false,
    motionBlur: false,
    autoReframe: false,
  };
}

// Built-in stock media library (renders procedurally at any resolution, works offline & exports cleanly)
export const BUILTIN_STOCK_MEDIA: MediaAsset[] = [
  {
    id: 'stock_neon_city',
    name: 'Cyberpunk Neon Horizon',
    type: 'video',
    url: 'procedural://neon_city',
    duration: 8,
    width: 1920,
    height: 1080,
    proceduralId: 'neon_city',
    category: 'Trending',
  },
  {
    id: 'stock_aurora',
    name: 'Aurora Borealis Waves',
    type: 'video',
    url: 'procedural://aurora',
    duration: 8,
    width: 1920,
    height: 1080,
    proceduralId: 'aurora',
    category: 'Nature',
  },
  {
    id: 'stock_sunset_ocean',
    name: 'Golden Sunset Ocean',
    type: 'video',
    url: 'procedural://sunset_ocean',
    duration: 8,
    width: 1920,
    height: 1080,
    proceduralId: 'sunset_ocean',
    category: 'Nature',
  },
  {
    id: 'stock_particle_nebula',
    name: 'Cosmic Particle Nebula',
    type: 'video',
    url: 'procedural://nebula',
    duration: 8,
    width: 1920,
    height: 1080,
    proceduralId: 'nebula',
    category: 'Abstract',
  },
  {
    id: 'stock_kinetic_grid',
    name: 'Synthwave Retro Grid',
    type: 'video',
    url: 'procedural://synthwave',
    duration: 8,
    width: 1920,
    height: 1080,
    proceduralId: 'synthwave',
    category: 'Retro',
  },
  {
    id: 'stock_green_screen',
    name: 'Green Screen Rocket (Chroma Key)',
    type: 'video',
    url: 'procedural://green_screen_rocket',
    duration: 6,
    width: 1920,
    height: 1080,
    proceduralId: 'green_screen_rocket',
    category: 'Green Screen',
  },
  {
    id: 'stock_countdown',
    name: 'Film Countdown 5-1',
    type: 'video',
    url: 'procedural://countdown',
    duration: 5,
    width: 1920,
    height: 1080,
    proceduralId: 'countdown',
    category: 'Intro',
  },
  {
    id: 'stock_studio_gradient',
    name: 'Studio Spotlight Backdrop',
    type: 'image',
    url: 'procedural://studio_bg',
    duration: 5,
    width: 1920,
    height: 1080,
    proceduralId: 'studio_bg',
    category: 'Backgrounds',
  },
];

// Built-in procedural audio library (real synthesized Web Audio tracks & SFX!)
export const BUILTIN_AUDIO_ASSETS: MediaAsset[] = [
  {
    id: 'audio_lofi_chill',
    name: 'Midnight Lo-Fi Beat',
    type: 'audio',
    url: 'procedural://audio_lofi',
    duration: 16,
    proceduralId: 'audio_lofi',
    category: 'Music',
    waveform: Array.from({ length: 64 }, (_, i) => 0.3 + 0.6 * Math.abs(Math.sin(i * 0.45) * Math.cos(i * 0.17))),
  },
  {
    id: 'audio_synth_drive',
    name: 'Neon Synthwave Drive',
    type: 'audio',
    url: 'procedural://audio_synth',
    duration: 16,
    proceduralId: 'audio_synth',
    category: 'Music',
    waveform: Array.from({ length: 64 }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 0.7))),
  },
  {
    id: 'audio_cinematic_pad',
    name: 'Cinematic Epic Rise',
    type: 'audio',
    url: 'procedural://audio_cinematic',
    duration: 12,
    proceduralId: 'audio_cinematic',
    category: 'Music',
    waveform: Array.from({ length: 64 }, (_, i) => 0.15 + (i / 64) * 0.8),
  },
  {
    id: 'audio_upbeat_pop',
    name: 'Vlog Upbeat Groove',
    type: 'audio',
    url: 'procedural://audio_pop',
    duration: 14,
    proceduralId: 'audio_pop',
    category: 'Music',
    waveform: Array.from({ length: 64 }, (_, i) => 0.25 + 0.7 * ((i % 4 === 0) ? 1 : 0.45)),
  },
  {
    id: 'sfx_whoosh',
    name: 'Whoosh Transition',
    type: 'audio',
    url: 'procedural://sfx_whoosh',
    duration: 1.2,
    proceduralId: 'sfx_whoosh',
    category: 'SFX',
    waveform: Array.from({ length: 32 }, (_, i) => Math.sin((i / 31) * Math.PI)),
  },
  {
    id: 'sfx_pop',
    name: 'Bubble Pop',
    type: 'audio',
    url: 'procedural://sfx_pop',
    duration: 0.6,
    proceduralId: 'sfx_pop',
    category: 'SFX',
    waveform: Array.from({ length: 24 }, (_, i) => Math.exp(-i * 0.2)),
  },
  {
    id: 'sfx_bass_drop',
    name: 'Cinematic Bass Drop',
    type: 'audio',
    url: 'procedural://sfx_bass_drop',
    duration: 2.0,
    proceduralId: 'sfx_bass_drop',
    category: 'SFX',
    waveform: Array.from({ length: 32 }, (_, i) => (i < 4 ? 1 : Math.exp(-(i - 4) * 0.12))),
  },
  {
    id: 'sfx_ding',
    name: 'Notification Chime',
    type: 'audio',
    url: 'procedural://sfx_ding',
    duration: 1.0,
    proceduralId: 'sfx_ding',
    category: 'SFX',
    waveform: Array.from({ length: 24 }, (_, i) => Math.exp(-i * 0.15)),
  },
  {
    id: 'sfx_glitch',
    name: 'Digital Glitch Burst',
    type: 'audio',
    url: 'procedural://sfx_glitch',
    duration: 0.8,
    proceduralId: 'sfx_glitch',
    category: 'SFX',
    waveform: Array.from({ length: 24 }, (_, i) => (i % 2 === 0 ? 0.9 : 0.2)),
  },
  {
    id: 'sfx_camera',
    name: 'Camera Shutter Click',
    type: 'audio',
    url: 'procedural://sfx_camera',
    duration: 0.5,
    proceduralId: 'sfx_camera',
    category: 'SFX',
    waveform: Array.from({ length: 20 }, (_, i) => (i === 2 || i === 6 ? 1 : 0.1)),
  },
];

export interface FilterPreset {
  id: string;
  name: string;
  category: string;
  cssFilter: string;
  tintOverlay?: string;
  swatch: [string, string];
}

export const FILTER_PRESETS: FilterPreset[] = [
  { id: 'none', name: 'Original', category: 'All', cssFilter: 'none', swatch: ['#3f3f46', '#18181b'] },
  { id: 'vivid', name: 'Vivid', category: 'Life', cssFilter: 'contrast(1.18) saturate(1.45) brightness(1.04)', swatch: ['#f97316', '#06b6d4'] },
  { id: 'cinematic', name: 'Teal & Orange', category: 'Movies', cssFilter: 'contrast(1.22) saturate(1.15) sepia(0.15) hue-rotate(-8deg)', tintOverlay: 'rgba(0, 145, 165, 0.12)', swatch: ['#0891b2', '#ea580c'] },
  { id: 'warm_sunset', name: 'Golden Hour', category: 'Life', cssFilter: 'sepia(0.28) saturate(1.35) brightness(1.06) contrast(1.05)', tintOverlay: 'rgba(255, 160, 60, 0.12)', swatch: ['#f59e0b', '#ef4444'] },
  { id: 'cool_ice', name: 'Arctic Cool', category: 'Scenery', cssFilter: 'saturate(0.95) brightness(1.05) contrast(1.1) hue-rotate(12deg)', tintOverlay: 'rgba(56, 189, 248, 0.14)', swatch: ['#38bdf8', '#1d4ed8'] },
  { id: 'noir', name: 'Noir B&W', category: 'Mono', cssFilter: 'grayscale(1) contrast(1.45) brightness(0.95)', swatch: ['#e4e4e7', '#09090b'] },
  { id: 'vintage70', name: 'Vintage 1970', category: 'Retro', cssFilter: 'sepia(0.45) contrast(0.92) brightness(1.04) saturate(0.85)', tintOverlay: 'rgba(217, 119, 6, 0.12)', swatch: ['#d97706', '#78350f'] },
  { id: 'kodak', name: 'Kodak Portra', category: 'Movies', cssFilter: 'contrast(1.08) saturate(1.12) sepia(0.12) brightness(1.04)', swatch: ['#fbbf24', '#be185d'] },
  { id: 'fuji', name: 'Fuji Velvia', category: 'Scenery', cssFilter: 'contrast(1.25) saturate(1.5) brightness(0.98)', swatch: ['#10b981', '#2563eb'] },
  { id: 'cyberpunk', name: 'Cyberpunk', category: 'Style', cssFilter: 'contrast(1.3) saturate(1.6) hue-rotate(-20deg)', tintOverlay: 'rgba(217, 70, 239, 0.14)', swatch: ['#d946ef', '#06b6d4'] },
  { id: 'pastel', name: 'Pastel Dream', category: 'Style', cssFilter: 'brightness(1.12) contrast(0.88) saturate(0.85)', tintOverlay: 'rgba(244, 114, 182, 0.12)', swatch: ['#f9a8d4', '#a5f3fc'] },
  { id: 'moody', name: 'Moody Dark', category: 'Movies', cssFilter: 'brightness(0.82) contrast(1.32) saturate(0.75)', swatch: ['#334155', '#0f172a'] },
  { id: 'matte', name: 'Matte Film', category: 'Retro', cssFilter: 'contrast(0.86) brightness(1.08) saturate(0.82) sepia(0.1)', swatch: ['#94a3b8', '#475569'] },
  { id: 'hdr', name: 'Crisp HDR', category: 'Life', cssFilter: 'contrast(1.35) saturate(1.3) brightness(1.02)', swatch: ['#22c55e', '#eab308'] },
  { id: 'sepia', name: 'Antique Sepia', category: 'Retro', cssFilter: 'sepia(0.85) contrast(1.08) brightness(0.96)', swatch: ['#b45309', '#451a03'] },
  { id: 'bleach', name: 'Bleach Bypass', category: 'Movies', cssFilter: 'saturate(0.45) contrast(1.42) brightness(0.98)', swatch: ['#cbd5e1', '#1e293b'] },
];

export interface EffectPreset {
  type: VideoEffectType;
  name: string;
  category: string;
  accent: string;
}

export const VIDEO_EFFECT_PRESETS: EffectPreset[] = [
  { type: 'glitch', name: 'Digital Glitch', category: 'Glitch', accent: '#f43f5e' },
  { type: 'rgbSplit', name: 'RGB Split', category: 'Glitch', accent: '#06b6d4' },
  { type: 'chromatic', name: 'Chromatic', category: 'Lens', accent: '#8b5cf6' },
  { type: 'vhs', name: 'VHS Retro', category: 'Retro', accent: '#f59e0b' },
  { type: 'crtScanlines', name: 'CRT Scanlines', category: 'Retro', accent: '#10b981' },
  { type: 'oldFilm', name: 'Old Film 16mm', category: 'Retro', accent: '#d97706' },
  { type: 'filmGrain', name: 'Cinema Grain', category: 'Cinema', accent: '#64748b' },
  { type: 'vignette', name: 'Dark Vignette', category: 'Cinema', accent: '#334155' },
  { type: 'lightLeak', name: 'Warm Light Leak', category: 'Lens', accent: '#fb923c' },
  { type: 'blur', name: 'Soft Blur', category: 'Lens', accent: '#38bdf8' },
  { type: 'motionBlur', name: 'Speed Blur', category: 'Lens', accent: '#0ea5e9' },
  { type: 'shake', name: 'Camera Shake', category: 'Party', accent: '#ef4444' },
  { type: 'zoomPulse', name: 'Beat Zoom Pulse', category: 'Party', accent: '#ec4899' },
  { type: 'flash', name: 'Strobe Flash', category: 'Party', accent: '#fde047' },
  { type: 'sparkle', name: 'Star Sparkles', category: 'Party', accent: '#facc15' },
  { type: 'rain', name: 'Rain Drops', category: 'Nature', accent: '#60a5fa' },
  { type: 'snow', name: 'Falling Snow', category: 'Nature', accent: '#e2e8f0' },
  { type: 'pixelate', name: '8-Bit Pixelate', category: 'Distortion', accent: '#22c55e' },
  { type: 'halftone', name: 'Comic Halftone', category: 'Distortion', accent: '#f97316' },
  { type: 'mirror', name: 'Split Mirror', category: 'Distortion', accent: '#14b8a6' },
  { type: 'kaleidoscope', name: 'Quad Mirror', category: 'Distortion', accent: '#a855f7' },
  { type: 'thermal', name: 'Thermal Vision', category: 'Style', accent: '#ef4444' },
  { type: 'neonEdge', name: 'Neon Invert', category: 'Style', accent: '#00e5d4' },
];

export interface TransitionPreset {
  type: TransitionType;
  name: string;
  category: string;
}

export const TRANSITION_PRESETS: TransitionPreset[] = [
  { type: 'dissolve', name: 'Cross Dissolve', category: 'Basic' },
  { type: 'fadeBlack', name: 'Fade to Black', category: 'Basic' },
  { type: 'fadeWhite', name: 'Fade to White', category: 'Basic' },
  { type: 'slideLeft', name: 'Slide Left', category: 'Slide' },
  { type: 'slideRight', name: 'Slide Right', category: 'Slide' },
  { type: 'slideUp', name: 'Slide Up', category: 'Slide' },
  { type: 'slideDown', name: 'Slide Down', category: 'Slide' },
  { type: 'wipeLeft', name: 'Wipe Left', category: 'Wipe' },
  { type: 'wipeRight', name: 'Wipe Right', category: 'Wipe' },
  { type: 'zoomIn', name: 'Zoom In', category: 'Camera' },
  { type: 'zoomOut', name: 'Zoom Out', category: 'Camera' },
  { type: 'spin', name: 'Whip Spin', category: 'Camera' },
  { type: 'blur', name: 'Blur Dissolve', category: 'Camera' },
  { type: 'glitch', name: 'Glitch Cut', category: 'Glitch' },
  { type: 'flash', name: 'White Flash', category: 'Light' },
  { type: 'circleIris', name: 'Circle Iris', category: 'Mask' },
  { type: 'split', name: 'Center Split', category: 'Mask' },
];

export interface TextTemplatePreset {
  id: string;
  name: string;
  category: string;
  previewBg: string;
  style: Partial<TextStyle>;
}

export const TEXT_TEMPLATES: TextTemplatePreset[] = [
  {
    id: 'viral_caption',
    name: 'Viral Caption',
    category: 'Trending',
    previewBg: '#18181b',
    style: {
      content: 'WATCH TILL THE END',
      fontFamily: 'Montserrat',
      fontSize: 78,
      fontWeight: 900,
      color: '#fde047',
      strokeEnabled: true,
      strokeColor: '#000000',
      strokeWidth: 8,
      shadowEnabled: true,
      shadowBlur: 16,
      karaokeEnabled: true,
      karaokeHighlightColor: '#00e5d4',
    },
  },
  {
    id: 'neon_cyber',
    name: 'Neon Cyber',
    category: 'Glow',
    previewBg: '#09090b',
    style: {
      content: 'NEON NIGHTS',
      fontFamily: 'Bebas Neue',
      fontSize: 96,
      fontWeight: 700,
      color: '#00e5d4',
      gradientEnabled: true,
      gradientColor2: '#ec4899',
      strokeEnabled: false,
      shadowEnabled: true,
      shadowColor: '#00e5d4',
      shadowBlur: 28,
      shadowOffsetY: 0,
      letterSpacing: 6,
    },
  },
  {
    id: 'cinematic_title',
    name: 'Cinematic Title',
    category: 'Title',
    previewBg: '#0f172a',
    style: {
      content: 'THE BEGINNING',
      fontFamily: 'Playfair Display',
      fontSize: 82,
      fontWeight: 700,
      color: '#f8fafc',
      letterSpacing: 12,
      strokeEnabled: false,
      shadowEnabled: true,
      shadowBlur: 20,
    },
  },
  {
    id: 'yt_badge',
    name: 'YouTube Callout',
    category: 'Social',
    previewBg: '#1e1e26',
    style: {
      content: 'SUBSCRIBE NOW',
      fontFamily: 'Montserrat',
      fontSize: 56,
      fontWeight: 800,
      color: '#ffffff',
      bgEnabled: true,
      bgColor: '#ef4444',
      bgOpacity: 100,
      bgPadding: 22,
      bgRadius: 16,
      strokeEnabled: false,
      shadowEnabled: true,
    },
  },
  {
    id: 'lower_third',
    name: 'Lower Third',
    category: 'Vlog',
    previewBg: '#18181b',
    style: {
      content: 'ALEX MERCER  •  CREATOR',
      fontFamily: 'Inter',
      fontSize: 42,
      fontWeight: 700,
      color: '#ffffff',
      bgEnabled: true,
      bgColor: '#00e5d4',
      bgOpacity: 92,
      bgPadding: 16,
      bgRadius: 8,
      strokeEnabled: false,
    },
  },
  {
    id: 'retro_script',
    name: 'Retro Script',
    category: 'Retro',
    previewBg: '#2e1065',
    style: {
      content: 'Summer Vibes',
      fontFamily: 'Pacifico',
      fontSize: 84,
      fontWeight: 400,
      color: '#f472b6',
      gradientEnabled: true,
      gradientColor2: '#facc15',
      strokeEnabled: true,
      strokeColor: '#3b0764',
      strokeWidth: 6,
      shadowEnabled: true,
      shadowColor: '#f472b6',
      shadowBlur: 18,
    },
  },
  {
    id: 'minimal_subtitle',
    name: 'Clean Subtitle',
    category: 'Subtitle',
    previewBg: '#18181b',
    style: {
      content: 'Auto-generated caption line',
      fontFamily: 'Inter',
      fontSize: 46,
      fontWeight: 600,
      color: '#ffffff',
      bgEnabled: true,
      bgColor: '#000000',
      bgOpacity: 72,
      bgPadding: 14,
      bgRadius: 10,
      strokeEnabled: false,
    },
  },
  {
    id: 'curved_stamp',
    name: 'Curved Arc',
    category: 'Style',
    previewBg: '#18181b',
    style: {
      content: 'LIMITED EDITION',
      fontFamily: 'Montserrat',
      fontSize: 64,
      fontWeight: 900,
      color: '#ffffff',
      curveAngle: 65,
      strokeEnabled: true,
      strokeColor: '#000000',
      strokeWidth: 4,
    },
  },
];

export interface StickerPreset {
  id: string;
  name: string;
  category: string;
  emoji?: string;
  badgeText?: string;
  badgeBg?: string;
  shape?: 'arrow' | 'star' | 'heart' | 'sparkle' | 'rec' | 'frame' | 'subscribe' | 'fire';
}

export const STICKER_PRESETS: StickerPreset[] = [
  { id: 'stk_subscribe', name: 'Subscribe', category: 'Social', shape: 'subscribe', badgeText: 'SUBSCRIBE', badgeBg: '#ef4444' },
  { id: 'stk_rec', name: 'REC Indicator', category: 'Cinema', shape: 'rec' },
  { id: 'stk_frame', name: 'Viewfinder Frame', category: 'Cinema', shape: 'frame' },
  { id: 'stk_arrow', name: 'Neon Arrow', category: 'Arrows', shape: 'arrow' },
  { id: 'stk_sparkle', name: 'Magic Sparkles', category: 'VFX', shape: 'sparkle' },
  { id: 'stk_star', name: 'Gold Star', category: 'Shapes', shape: 'star' },
  { id: 'stk_heart', name: 'Neon Heart', category: 'Shapes', shape: 'heart' },
  { id: 'stk_new', name: 'NEW Badge', category: 'Badges', badgeText: 'NEW', badgeBg: '#00e5d4' },
  { id: 'stk_live', name: 'LIVE Badge', category: 'Badges', badgeText: '● LIVE', badgeBg: '#ef4444' },
  { id: 'stk_hot', name: 'TRENDING', category: 'Badges', badgeText: '🔥 TRENDING', badgeBg: '#f97316' },
  { id: 'stk_like', name: 'Thumbs Up', category: 'Emoji', emoji: '👍' },
  { id: 'stk_fire', name: 'Fire', category: 'Emoji', emoji: '🔥' },
  { id: 'stk_100', name: '100%', category: 'Emoji', emoji: '💯' },
  { id: 'stk_crown', name: 'Crown', category: 'Emoji', emoji: '👑' },
  { id: 'stk_bolt', name: 'Lightning', category: 'Emoji', emoji: '⚡' },
  { id: 'stk_rocket', name: 'Rocket', category: 'Emoji', emoji: '🚀' },
  { id: 'stk_camera', name: 'Clapperboard', category: 'Emoji', emoji: '🎬' },
  { id: 'stk_music', name: 'Music Note', category: 'Emoji', emoji: '🎵' },
  { id: 'stk_party', name: 'Party Popper', category: 'Emoji', emoji: '🎉' },
  { id: 'stk_heart_eyes', name: 'Heart Eyes', category: 'Emoji', emoji: '😍' },
  { id: 'stk_cool', name: 'Sunglasses', category: 'Emoji', emoji: '😎' },
  { id: 'stk_trophy', name: 'Trophy', category: 'Emoji', emoji: '🏆' },
  { id: 'stk_check', name: 'Verified', category: 'Emoji', emoji: '✅' },
  { id: 'stk_gem', name: 'Diamond', category: 'Emoji', emoji: '💎' },
];
