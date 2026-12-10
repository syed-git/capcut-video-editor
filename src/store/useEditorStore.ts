import { create } from 'zustand';
import {
  AspectRatio,
  Clip,
  EasingType,
  InspectorTab,
  KeyframeValues,
  LeftTab,
  MediaAsset,
  ProjectSettings,
  TimelineMarker,
  TimelineTool,
  Track,
  TrackType,
} from '../types/editor';
import {
  BUILTIN_AUDIO_ASSETS,
  BUILTIN_STOCK_MEDIA,
  createClip,
  createDefaultColor,
  createDefaultTransform,
  TEXT_TEMPLATES,
} from '../data/presets';
import { aspectRatioDimensions, clamp, uid } from '../utils/time';

interface HistorySnapshot {
  tracks: Track[];
  clips: Clip[];
  markers: TimelineMarker[];
  project: ProjectSettings;
}

export interface EditorState {
  project: ProjectSettings;
  mediaAssets: MediaAsset[];
  tracks: Track[];
  clips: Clip[];
  markers: TimelineMarker[];

  // Playback & timeline UI state
  currentTime: number;
  isPlaying: boolean;
  isLooping: boolean;
  masterMuted: boolean;
  masterVolume: number; // 0..100
  zoom: number; // pixels per second (15..300)
  snapEnabled: boolean;
  rippleEnabled: boolean;
  showSafeZones: boolean;
  previewZoom: 'fit' | '25' | '50' | '100';
  activeTool: TimelineTool;

  // Selection & panels
  selectedClipId: string | null;
  selectedTrackId: string | null;
  activeLeftTab: LeftTab;
  activeInspectorTab: InspectorTab;
  clipboardClip: Clip | null;
  copiedAttributes: Pick<Clip, 'transform' | 'color' | 'filter' | 'animation' | 'mask' | 'chromaKey'> | null;

  // Export range
  inPoint: number | null;
  outPoint: number | null;

  // Modals & toast
  exportModalOpen: boolean;
  shortcutsModalOpen: boolean;
  recorderModalOpen: boolean;
  toastMessage: string | null;

  // Undo/Redo
  past: HistorySnapshot[];
  future: HistorySnapshot[];

  // Actions
  showToast: (msg: string) => void;
  setProject: (partial: Partial<ProjectSettings>) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
  setCurrentTime: (time: number) => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  setIsLooping: (loop: boolean) => void;
  setMasterMuted: (muted: boolean) => void;
  setMasterVolume: (vol: number) => void;
  setZoom: (zoom: number) => void;
  setSnapEnabled: (v: boolean) => void;
  setRippleEnabled: (v: boolean) => void;
  setShowSafeZones: (v: boolean) => void;
  setPreviewZoom: (v: 'fit' | '25' | '50' | '100') => void;
  setActiveTool: (tool: TimelineTool) => void;
  setSelectedClipId: (id: string | null) => void;
  setActiveLeftTab: (tab: LeftTab) => void;
  setActiveInspectorTab: (tab: InspectorTab) => void;
  setExportModalOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setRecorderModalOpen: (open: boolean) => void;
  setInOutPoints: (inPt: number | null, outPt: number | null) => void;

  // History
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Media
  addMediaAsset: (asset: MediaAsset) => void;
  removeMediaAsset: (id: string) => void;

  // Tracks
  addTrack: (type: TrackType, name?: string) => string;
  updateTrack: (id: string, partial: Partial<Track>) => void;
  removeTrack: (id: string) => void;

  // Clips
  addClipFromAsset: (assetId: string, startTime?: number, targetTrackType?: TrackType) => Clip | null;
  addTextClip: (templateId?: string, customText?: string, startTime?: number, duration?: number) => Clip;
  addStickerClip: (stickerId: string, name: string, startTime?: number) => Clip;
  addEffectClip: (effectType: NonNullable<Clip['effectType']>, name: string, startTime?: number) => Clip;
  addAdjustmentClip: (startTime?: number) => Clip;
  updateClip: (id: string, updater: Partial<Clip> | ((clip: Clip) => Clip), recordHistory?: boolean) => void;
  moveClip: (id: string, startTime: number, trackId?: string) => void;
  trimClip: (id: string, newStartTime: number, newDuration: number, newTrimStart: number) => void;
  splitClipAtTime: (clipId: string, time: number) => void;
  splitAllAtPlayhead: () => void;
  deleteClip: (id: string, ripple?: boolean) => void;
  duplicateClip: (id: string) => void;
  detachAudio: (clipId: string) => void;
  freezeFrameAtPlayhead: (clipId: string) => void;
  copyClip: (id: string) => void;
  pasteClip: () => void;
  copyClipAttributes: (id: string) => void;
  pasteClipAttributes: (id: string) => void;

  // Keyframes
  addOrUpdateKeyframe: (clipId: string, values: KeyframeValues, easing?: EasingType) => void;
  removeKeyframe: (clipId: string, keyframeId: string) => void;
  clearKeyframes: (clipId: string) => void;

  // Markers
  addMarker: (time?: number, label?: string) => void;
  removeMarker: (id: string) => void;

  // Captions
  addCaptionCues: (cues: { startTime: number; endTime: number; text: string }[]) => void;

  // Templates & persistence
  loadTemplate: (templateId: 'tiktok' | 'youtube' | 'cinematic' | 'greenscreen' | 'blank') => void;
  getTimelineDuration: () => number;
  exportProjectJSON: () => string;
  importProjectJSON: (json: string) => boolean;
}

function createInitialTracks(): Track[] {
  return [
    { id: 'trk_text', name: 'Text / Captions', type: 'text', muted: false, hidden: false, locked: false, volume: 100, height: 42 },
    { id: 'trk_effect', name: 'Effects & Filters', type: 'effect', muted: false, hidden: false, locked: false, volume: 100, height: 38 },
    { id: 'trk_overlay', name: 'Overlay / PIP', type: 'overlay', muted: false, hidden: false, locked: false, volume: 100, height: 54 },
    { id: 'trk_video', name: 'Main Video', type: 'video', muted: false, hidden: false, locked: false, volume: 100, height: 64 },
    { id: 'trk_audio', name: 'Audio / Music', type: 'audio', muted: false, hidden: false, locked: false, volume: 100, height: 48 },
  ];
}

function buildTemplateState(templateId: 'tiktok' | 'youtube' | 'cinematic' | 'greenscreen' | 'blank'): {
  project: ProjectSettings;
  tracks: Track[];
  clips: Clip[];
  markers: TimelineMarker[];
} {
  const tracks = createInitialTracks();
  if (templateId === 'blank') {
    return {
      project: {
        name: 'Untitled Project',
        aspectRatio: '16:9',
        width: 1920,
        height: 1080,
        fps: 30,
        backgroundColor: '#000000',
        canvasBgType: 'color',
        canvasGradient: ['#0f172a', '#1e1b4b'],
      },
      tracks,
      clips: [],
      markers: [],
    };
  }

  if (templateId === 'tiktok') {
    const c1 = createClip({
      trackId: 'trk_video',
      type: 'video',
      name: 'Cyberpunk Neon Horizon',
      startTime: 0,
      duration: 5,
      assetId: 'stock_neon_city',
      sourceDuration: 8,
    });
    c1.animation.inType = 'zoomIn';
    c1.animation.inDuration = 0.5;
    c1.filter = { presetId: 'cyberpunk', intensity: 65 };

    const c2 = createClip({
      trackId: 'trk_video',
      type: 'video',
      name: 'Synthwave Retro Grid',
      startTime: 5,
      duration: 5,
      assetId: 'stock_kinetic_grid',
      sourceDuration: 8,
    });
    c2.transitionIn = { type: 'glitch', duration: 0.6 };

    const txt1 = createClip({
      trackId: 'trk_text',
      type: 'text',
      name: 'Hook Caption',
      startTime: 0.2,
      duration: 4.5,
      textStyle: {
        ...TEXT_TEMPLATES[0].style,
        content: 'NEXT-LEVEL VIDEO EDITING',
        fontSize: 64,
      },
    });
    txt1.animation.inType = 'popIn';
    txt1.animation.inDuration = 0.4;
    txt1.transform.y = -0.25;

    const txt2 = createClip({
      trackId: 'trk_text',
      type: 'text',
      name: 'CTA Caption',
      startTime: 5.2,
      duration: 4.5,
      textStyle: {
        ...TEXT_TEMPLATES[1].style,
        content: 'EDIT • ANIMATE • EXPORT',
        fontSize: 68,
      },
    });
    txt2.animation.inType = 'slideUp';
    txt2.transform.y = 0.22;

    const fx = createClip({
      trackId: 'trk_effect',
      type: 'effect',
      name: 'Beat Zoom Pulse',
      startTime: 4.6,
      duration: 2.2,
      effectType: 'zoomPulse',
    });

    const aud = createClip({
      trackId: 'trk_audio',
      type: 'audio',
      name: 'Neon Synthwave Drive',
      startTime: 0,
      duration: 10,
      assetId: 'audio_synth_drive',
      sourceDuration: 16,
    });
    aud.audio.fadeIn = 0.5;
    aud.audio.fadeOut = 1.2;

    return {
      project: {
        name: 'Viral Reel Edit (9:16)',
        aspectRatio: '9:16',
        width: 1080,
        height: 1920,
        fps: 30,
        backgroundColor: '#000000',
        canvasBgType: 'color',
        canvasGradient: ['#0f172a', '#1e1b4b'],
      },
      tracks,
      clips: [c1, c2, txt1, txt2, fx, aud],
      markers: [
        { id: uid('mk'), time: 5.0, label: 'Beat Drop', color: '#00e5d4' },
      ],
    };
  }

  if (templateId === 'greenscreen') {
    const bg = createClip({
      trackId: 'trk_video',
      type: 'video',
      name: 'Cosmic Particle Nebula',
      startTime: 0,
      duration: 6,
      assetId: 'stock_particle_nebula',
      sourceDuration: 8,
    });

    const gs = createClip({
      trackId: 'trk_overlay',
      type: 'video',
      name: 'Green Screen Rocket',
      startTime: 0.3,
      duration: 5.5,
      assetId: 'stock_green_screen',
      sourceDuration: 6,
    });
    gs.chromaKey = {
      enabled: true,
      color: '#00ff00',
      tolerance: 42,
      feather: 14,
      spillSuppression: 35,
      smartCutout: false,
    };
    gs.transform.scaleX = 0.72;
    gs.transform.scaleY = 0.72;
    gs.keyframes = [
      { id: uid('kf'), time: 0, easing: 'easeOut', values: { x: -0.3, y: 0.2, rotation: -12, scaleX: 0.65, scaleY: 0.65 } },
      { id: uid('kf'), time: 5.0, easing: 'easeInOut', values: { x: 0.32, y: -0.22, rotation: 8, scaleX: 0.85, scaleY: 0.85 } },
    ];

    const txt = createClip({
      trackId: 'trk_text',
      type: 'text',
      name: 'Chroma Key Title',
      startTime: 0.5,
      duration: 5,
      textStyle: {
        ...TEXT_TEMPLATES[1].style,
        content: 'CHROMA KEY + KEYFRAMES',
        fontSize: 72,
      },
    });
    txt.transform.y = 0.34;
    txt.animation.inType = 'fadeIn';

    const aud = createClip({
      trackId: 'trk_audio',
      type: 'audio',
      name: 'Cinematic Epic Rise',
      startTime: 0,
      duration: 6,
      assetId: 'audio_cinematic_pad',
      sourceDuration: 12,
    });
    aud.audio.fadeOut = 1;

    return {
      project: {
        name: 'Chroma Key & Keyframes Demo',
        aspectRatio: '16:9',
        width: 1920,
        height: 1080,
        fps: 30,
        backgroundColor: '#000000',
        canvasBgType: 'color',
        canvasGradient: ['#0f172a', '#1e1b4b'],
      },
      tracks,
      clips: [bg, gs, txt, aud],
      markers: [{ id: uid('mk'), time: 0.3, label: 'Rocket Launch', color: '#22c55e' }],
    };
  }

  // Default: 'youtube' or 'cinematic'
  const isCinematic = templateId === 'cinematic';
  const c1 = createClip({
    trackId: 'trk_video',
    type: 'video',
    name: isCinematic ? 'Aurora Borealis Waves' : 'Cyberpunk Neon Horizon',
    startTime: 0,
    duration: 4.5,
    assetId: isCinematic ? 'stock_aurora' : 'stock_neon_city',
    sourceDuration: 8,
  });
  c1.filter = { presetId: isCinematic ? 'cinematic' : 'vivid', intensity: 75 };

  const c2 = createClip({
    trackId: 'trk_video',
    type: 'video',
    name: 'Golden Sunset Ocean',
    startTime: 4.5,
    duration: 4.5,
    assetId: 'stock_sunset_ocean',
    sourceDuration: 8,
  });
  c2.transitionIn = { type: isCinematic ? 'dissolve' : 'zoomIn', duration: 0.8 };
  c2.filter = { presetId: 'warm_sunset', intensity: 65 };

  // PIP overlay with circle mask + keyframes!
  const pip = createClip({
    trackId: 'trk_overlay',
    type: 'video',
    name: 'Cosmic Nebula PIP',
    startTime: 1.0,
    duration: 6.5,
    assetId: 'stock_particle_nebula',
    sourceDuration: 8,
  });
  pip.transform.scaleX = 0.34;
  pip.transform.scaleY = 0.34;
  pip.transform.x = 0.3;
  pip.transform.y = -0.22;
  pip.mask = {
    type: 'circle',
    x: 0,
    y: 0,
    width: 0.85,
    height: 0.85,
    rotation: 0,
    feather: 8,
    invert: false,
    cornerRadius: 12,
  };
  pip.animation.inType = 'bounceIn';
  pip.animation.inDuration = 0.6;
  pip.animation.outType = 'zoomOut';
  pip.animation.outDuration = 0.5;
  pip.keyframes = [
    { id: uid('kf'), time: 0, easing: 'easeInOut', values: { x: 0.3, y: -0.22, scaleX: 0.32, scaleY: 0.32 } },
    { id: uid('kf'), time: 3.2, easing: 'easeInOut', values: { x: 0.3, y: 0.16, scaleX: 0.38, scaleY: 0.38 } },
    { id: uid('kf'), time: 6.0, easing: 'easeInOut', values: { x: -0.28, y: 0.16, scaleX: 0.32, scaleY: 0.32 } },
  ];

  const title = createClip({
    trackId: 'trk_text',
    type: 'text',
    name: 'Main Title',
    startTime: 0.4,
    duration: 3.8,
    textStyle: {
      ...(isCinematic ? TEXT_TEMPLATES[2].style : TEXT_TEMPLATES[1].style),
      content: isCinematic ? 'CUTSTUDIO CINEMA' : 'CUTSTUDIO PRO',
      fontSize: 88,
    },
  });
  title.animation.inType = 'slideUp';
  title.animation.inDuration = 0.5;
  title.animation.outType = 'fadeOut';
  title.animation.outDuration = 0.4;

  const sub = createClip({
    trackId: 'trk_text',
    type: 'text',
    name: 'Subtitle Caption',
    startTime: 4.8,
    duration: 3.8,
    textStyle: {
      ...TEXT_TEMPLATES[0].style,
      content: 'KEYFRAMES • MASKS • BG REMOVAL • EXPORT',
      fontSize: 52,
    },
  });
  sub.transform.y = 0.32;
  sub.animation.inType = 'popIn';
  sub.animation.inDuration = 0.35;

  const fx = createClip({
    trackId: 'trk_effect',
    type: 'effect',
    name: 'Star Sparkles',
    startTime: 4.2,
    duration: 3.2,
    effectType: 'sparkle',
  });
  fx.effectIntensity = 65;

  const aud = createClip({
    trackId: 'trk_audio',
    type: 'audio',
    name: isCinematic ? 'Cinematic Epic Rise' : 'Midnight Lo-Fi Beat',
    startTime: 0,
    duration: 9,
    assetId: isCinematic ? 'audio_cinematic_pad' : 'audio_lofi_chill',
    sourceDuration: 16,
  });
  aud.audio.fadeIn = 0.6;
  aud.audio.fadeOut = 1.4;

  return {
    project: {
      name: isCinematic ? 'Cinematic Montage' : 'CutStudio Pro Demo',
      aspectRatio: '16:9',
      width: 1920,
      height: 1080,
      fps: 30,
      backgroundColor: '#000000',
      canvasBgType: 'color',
      canvasGradient: ['#0f172a', '#1e1b4b'],
    },
    tracks,
    clips: [c1, c2, pip, title, sub, fx, aud],
    markers: [
      { id: uid('mk'), time: 4.5, label: 'Scene Cut', color: '#00e5d4' },
    ],
  };
}

const initialTemplate = buildTemplateState('youtube');

function cloneSnapshot(s: EditorState): HistorySnapshot {
  return {
    tracks: structuredClone(s.tracks),
    clips: structuredClone(s.clips),
    markers: structuredClone(s.markers),
    project: structuredClone(s.project),
  };
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: initialTemplate.project,
  mediaAssets: [...BUILTIN_STOCK_MEDIA, ...BUILTIN_AUDIO_ASSETS],
  tracks: initialTemplate.tracks,
  clips: initialTemplate.clips,
  markers: initialTemplate.markers,

  currentTime: 1.6,
  isPlaying: false,
  isLooping: true,
  masterMuted: false,
  masterVolume: 100,
  zoom: 85,
  snapEnabled: true,
  rippleEnabled: false,
  showSafeZones: false,
  previewZoom: 'fit',
  activeTool: 'select',

  selectedClipId: initialTemplate.clips[0]?.id ?? null,
  selectedTrackId: null,
  activeLeftTab: 'media',
  activeInspectorTab: 'video',
  clipboardClip: null,
  copiedAttributes: null,

  inPoint: null,
  outPoint: null,

  exportModalOpen: false,
  shortcutsModalOpen: false,
  recorderModalOpen: false,
  toastMessage: null,

  past: [],
  future: [],

  showToast: (msg) => {
    set({ toastMessage: msg });
    window.setTimeout(() => {
      if (get().toastMessage === msg) {
        set({ toastMessage: null });
      }
    }, 2800);
  },

  setProject: (partial) =>
    set((s) => ({
      project: { ...s.project, ...partial },
    })),

  setAspectRatio: (ratio) => {
    const dims = aspectRatioDimensions(ratio, 1080);
    set((s) => ({
      project: { ...s.project, aspectRatio: ratio, width: dims.width, height: dims.height },
    }));
    get().showToast(`Canvas aspect ratio set to ${ratio} (${dims.width}×${dims.height})`);
  },

  setCurrentTime: (time) => set({ currentTime: Math.max(0, time) }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),
  setIsLooping: (loop) => set({ isLooping: loop }),
  setMasterMuted: (muted) => set({ masterMuted: muted }),
  setMasterVolume: (vol) => set({ masterVolume: clamp(vol, 0, 100) }),
  setZoom: (zoom) => set({ zoom: clamp(zoom, 15, 320) }),
  setSnapEnabled: (v) => set({ snapEnabled: v }),
  setRippleEnabled: (v) => set({ rippleEnabled: v }),
  setShowSafeZones: (v) => set({ showSafeZones: v }),
  setPreviewZoom: (v) => set({ previewZoom: v }),
  setActiveTool: (tool) => set({ activeTool: tool }),

  setSelectedClipId: (id) => {
    const clip = get().clips.find((c) => c.id === id);
    let nextTab = get().activeInspectorTab;
    if (clip) {
      if (clip.type === 'text') nextTab = 'text';
      else if (clip.type === 'audio') nextTab = 'audio';
      else if (clip.type === 'adjustment') nextTab = 'adjustment';
      else if (nextTab === 'text') nextTab = 'video';
    }
    set({ selectedClipId: id, activeInspectorTab: nextTab });
  },

  setActiveLeftTab: (tab) => set({ activeLeftTab: tab }),
  setActiveInspectorTab: (tab) => set({ activeInspectorTab: tab }),
  setExportModalOpen: (open) => set({ exportModalOpen: open }),
  setShortcutsModalOpen: (open) => set({ shortcutsModalOpen: open }),
  setRecorderModalOpen: (open) => set({ recorderModalOpen: open }),
  setInOutPoints: (inPt, outPt) => set({ inPoint: inPt, outPoint: outPt }),

  pushHistory: () => {
    const snap = cloneSnapshot(get());
    set((s) => ({
      past: [...s.past.slice(-39), snap],
      future: [],
    }));
  },

  undo: () => {
    const { past } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    const current = cloneSnapshot(get());
    set((s) => ({
      tracks: prev.tracks,
      clips: prev.clips,
      markers: prev.markers,
      project: prev.project,
      past: s.past.slice(0, -1),
      future: [current, ...s.future.slice(0, 39)],
    }));
    get().showToast('Undid last action');
  },

  redo: () => {
    const { future } = get();
    if (future.length === 0) return;
    const next = future[0];
    const current = cloneSnapshot(get());
    set((s) => ({
      tracks: next.tracks,
      clips: next.clips,
      markers: next.markers,
      project: next.project,
      past: [...s.past.slice(-39), current],
      future: s.future.slice(1),
    }));
    get().showToast('Redid action');
  },

  addMediaAsset: (asset) =>
    set((s) => ({
      mediaAssets: [asset, ...s.mediaAssets],
    })),

  removeMediaAsset: (id) =>
    set((s) => ({
      mediaAssets: s.mediaAssets.filter((a) => a.id !== id),
    })),

  addTrack: (type, name) => {
    get().pushHistory();
    const count = get().tracks.filter((t) => t.type === type).length + 1;
    const defaultNames: Record<TrackType, string> = {
      video: `Video ${count}`,
      overlay: `Overlay ${count}`,
      audio: `Audio ${count}`,
      text: `Text ${count}`,
      sticker: `Sticker ${count}`,
      effect: `Effect ${count}`,
      adjustment: `Adjustment ${count}`,
    };
    const id = uid(`trk_${type}`);
    const newTrack: Track = {
      id,
      name: name ?? defaultNames[type],
      type,
      muted: false,
      hidden: false,
      locked: false,
      volume: 100,
      height: type === 'video' ? 60 : type === 'overlay' ? 52 : 44,
    };
    set((s) => {
      const tracks = [...s.tracks];
      if (type === 'audio') {
        tracks.push(newTrack);
      } else {
        tracks.unshift(newTrack);
      }
      return { tracks };
    });
    return id;
  },

  updateTrack: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === id ? { ...t, ...partial } : t)),
    })),

  removeTrack: (id) => {
    get().pushHistory();
    set((s) => ({
      tracks: s.tracks.filter((t) => t.id !== id),
      clips: s.clips.filter((c) => c.trackId !== id),
    }));
  },

  addClipFromAsset: (assetId, startTime, targetTrackType) => {
    const asset = get().mediaAssets.find((a) => a.id === assetId);
    if (!asset) return null;
    get().pushHistory();

    const desiredTrackType: TrackType =
      targetTrackType ?? (asset.type === 'audio' ? 'audio' : 'video');
    let track = get().tracks.find((t) => t.type === desiredTrackType && !t.locked);
    if (!track) {
      const newId = get().addTrack(desiredTrackType);
      track = get().tracks.find((t) => t.id === newId)!;
    }

    let insertAt = startTime;
    if (insertAt === undefined) {
      if (desiredTrackType === 'video') {
        const trackClips = get().clips.filter((c) => c.trackId === track!.id);
        insertAt = trackClips.reduce((max, c) => Math.max(max, c.startTime + c.duration), 0);
      } else {
        insertAt = get().currentTime;
      }
    }

    const clip = createClip({
      trackId: track.id,
      type: asset.type,
      name: asset.name,
      startTime: insertAt,
      duration: Math.min(asset.duration, asset.type === 'image' ? 5 : asset.duration),
      assetId: asset.id,
      sourceDuration: asset.duration,
    });

    if (desiredTrackType === 'overlay') {
      clip.transform.scaleX = 0.55;
      clip.transform.scaleY = 0.55;
      if (asset.proceduralId === 'green_screen_rocket') {
        clip.chromaKey.enabled = true;
      }
    }

    set((s) => ({
      clips: [...s.clips, clip],
      selectedClipId: clip.id,
      activeInspectorTab: clip.type === 'audio' ? 'audio' : 'video',
    }));
    get().showToast(`Added "${asset.name}" to ${track.name}`);
    return clip;
  },

  addTextClip: (templateId, customText, startTime, duration = 4) => {
    get().pushHistory();
    let track = get().tracks.find((t) => t.type === 'text' && !t.locked);
    if (!track) {
      const id = get().addTrack('text');
      track = get().tracks.find((t) => t.id === id)!;
    }
    const tpl = TEXT_TEMPLATES.find((t) => t.id === templateId);
    const clip = createClip({
      trackId: track.id,
      type: 'text',
      name: tpl?.name ?? 'Text',
      startTime: startTime ?? get().currentTime,
      duration,
      textStyle: {
        ...(tpl?.style ?? {}),
        ...(customText ? { content: customText } : {}),
        templateId,
      },
    });
    set((s) => ({
      clips: [...s.clips, clip],
      selectedClipId: clip.id,
      activeInspectorTab: 'text',
    }));
    return clip;
  },

  addStickerClip: (stickerId, name, startTime) => {
    get().pushHistory();
    let track = get().tracks.find((t) => (t.type === 'sticker' || t.type === 'overlay') && !t.locked);
    if (!track) {
      const id = get().addTrack('sticker');
      track = get().tracks.find((t) => t.id === id)!;
    }
    const clip = createClip({
      trackId: track.id,
      type: 'sticker',
      name,
      startTime: startTime ?? get().currentTime,
      duration: 3.5,
      stickerId,
    });
    clip.transform.scaleX = 0.45;
    clip.transform.scaleY = 0.45;
    clip.animation.inType = 'popIn';
    clip.animation.inDuration = 0.35;
    set((s) => ({
      clips: [...s.clips, clip],
      selectedClipId: clip.id,
      activeInspectorTab: 'video',
    }));
    get().showToast(`Added sticker "${name}"`);
    return clip;
  },

  addEffectClip: (effectType, name, startTime) => {
    get().pushHistory();
    let track = get().tracks.find((t) => t.type === 'effect' && !t.locked);
    if (!track) {
      const id = get().addTrack('effect');
      track = get().tracks.find((t) => t.id === id)!;
    }
    const clip = createClip({
      trackId: track.id,
      type: 'effect',
      name,
      startTime: startTime ?? get().currentTime,
      duration: 3,
      effectType,
    });
    set((s) => ({
      clips: [...s.clips, clip],
      selectedClipId: clip.id,
      activeInspectorTab: 'video',
    }));
    get().showToast(`Added effect "${name}"`);
    return clip;
  },

  addAdjustmentClip: (startTime) => {
    get().pushHistory();
    let track = get().tracks.find((t) => (t.type === 'adjustment' || t.type === 'effect') && !t.locked);
    if (!track) {
      const id = get().addTrack('adjustment');
      track = get().tracks.find((t) => t.id === id)!;
    }
    const clip = createClip({
      trackId: track.id,
      type: 'adjustment',
      name: 'Adjustment Layer',
      startTime: startTime ?? get().currentTime,
      duration: 5,
    });
    set((s) => ({
      clips: [...s.clips, clip],
      selectedClipId: clip.id,
      activeInspectorTab: 'adjustment',
    }));
    get().showToast('Added Adjustment Layer');
    return clip;
  },

  updateClip: (id, updater, recordHistory = false) => {
    if (recordHistory) get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) => {
        if (c.id !== id) return c;
        return typeof updater === 'function' ? updater(c) : { ...c, ...updater };
      }),
    }));
  },

  moveClip: (id, startTime, trackId) => {
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === id
          ? { ...c, startTime: Math.max(0, startTime), trackId: trackId ?? c.trackId }
          : c
      ),
    }));
  },

  trimClip: (id, newStartTime, newDuration, newTrimStart) => {
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === id
          ? {
              ...c,
              startTime: Math.max(0, newStartTime),
              duration: Math.max(0.15, newDuration),
              trimStart: Math.max(0, newTrimStart),
            }
          : c
      ),
    }));
  },

  splitClipAtTime: (clipId, time) => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip) return;
    const localTime = time - clip.startTime;
    if (localTime <= 0.1 || localTime >= clip.duration - 0.1) return;

    get().pushHistory();
    const firstDuration = localTime;
    const secondDuration = clip.duration - localTime;
    const rate = clip.speed.rate || 1;

    const firstClip: Clip = {
      ...structuredClone(clip),
      duration: firstDuration,
      keyframes: clip.keyframes.filter((k) => k.time <= firstDuration),
    };

    const secondClip: Clip = {
      ...structuredClone(clip),
      id: uid('clip'),
      startTime: time,
      duration: secondDuration,
      trimStart: clip.trimStart + localTime * rate,
      keyframes: clip.keyframes
        .filter((k) => k.time >= firstDuration)
        .map((k) => ({ ...k, id: uid('kf'), time: k.time - firstDuration })),
    };

    set((s) => ({
      clips: s.clips.flatMap((c) => (c.id === clipId ? [firstClip, secondClip] : [c])),
      selectedClipId: secondClip.id,
    }));
    get().showToast(`Split "${clip.name}"`);
  },

  splitAllAtPlayhead: () => {
    const { currentTime, clips, selectedClipId } = get();
    if (selectedClipId) {
      const sel = clips.find((c) => c.id === selectedClipId);
      if (sel && currentTime > sel.startTime + 0.1 && currentTime < sel.startTime + sel.duration - 0.1) {
        get().splitClipAtTime(sel.id, currentTime);
        return;
      }
    }
    const candidates = clips.filter(
      (c) => currentTime > c.startTime + 0.1 && currentTime < c.startTime + c.duration - 0.1
    );
    if (candidates.length === 0) {
      get().showToast('Move playhead inside a clip to split');
      return;
    }
    for (const c of candidates) {
      get().splitClipAtTime(c.id, currentTime);
    }
  },

  deleteClip: (id, ripple) => {
    const clip = get().clips.find((c) => c.id === id);
    if (!clip) return;
    get().pushHistory();
    const doRipple = ripple ?? get().rippleEnabled;
    set((s) => {
      let remaining = s.clips.filter((c) => c.id !== id);
      if (doRipple) {
        remaining = remaining.map((c) => {
          if (c.trackId === clip.trackId && c.startTime >= clip.startTime + clip.duration - 0.01) {
            return { ...c, startTime: Math.max(0, c.startTime - clip.duration) };
          }
          return c;
        });
      }
      return {
        clips: remaining,
        selectedClipId: s.selectedClipId === id ? null : s.selectedClipId,
      };
    });
    get().showToast(doRipple ? `Ripple deleted "${clip.name}"` : `Deleted "${clip.name}"`);
  },

  duplicateClip: (id) => {
    const clip = get().clips.find((c) => c.id === id);
    if (!clip) return;
    get().pushHistory();
    const copy: Clip = {
      ...structuredClone(clip),
      id: uid('clip'),
      startTime: clip.startTime + clip.duration + 0.05,
      name: `${clip.name} (Copy)`,
    };
    set((s) => ({
      clips: [...s.clips, copy],
      selectedClipId: copy.id,
    }));
    get().showToast(`Duplicated "${clip.name}"`);
  },

  detachAudio: (clipId) => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip || clip.type !== 'video') {
      get().showToast('Select a video clip to detach audio');
      return;
    }
    get().pushHistory();
    let audioTrack = get().tracks.find((t) => t.type === 'audio' && !t.locked);
    if (!audioTrack) {
      const id = get().addTrack('audio');
      audioTrack = get().tracks.find((t) => t.id === id)!;
    }
    const audioClip = createClip({
      trackId: audioTrack.id,
      type: 'audio',
      name: `${clip.name} (Audio)`,
      startTime: clip.startTime,
      duration: clip.duration,
      assetId: clip.assetId,
      sourceDuration: clip.sourceDuration,
    });
    audioClip.trimStart = clip.trimStart;
    audioClip.audio = structuredClone(clip.audio);

    set((s) => ({
      clips: [
        ...s.clips.map((c) =>
          c.id === clipId ? { ...c, audio: { ...c.audio, muted: true } } : c
        ),
        audioClip,
      ],
      selectedClipId: audioClip.id,
      activeInspectorTab: 'audio',
    }));
    get().showToast('Detached audio to Audio track');
  },

  freezeFrameAtPlayhead: (clipId) => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip || (clip.type !== 'video' && clip.type !== 'image')) {
      get().showToast('Select a video clip to freeze frame');
      return;
    }
    const t = get().currentTime;
    const local = clamp(t - clip.startTime, 0, clip.duration);
    get().pushHistory();

    const freezeClip: Clip = {
      ...structuredClone(clip),
      id: uid('clip'),
      name: `${clip.name} (Freeze)`,
      startTime: t,
      duration: 3,
      speed: {
        ...clip.speed,
        freezeFrame: true,
        freezeTime: clip.trimStart + local * (clip.speed.rate || 1),
      },
      audio: { ...clip.audio, muted: true },
    };

    set((s) => ({
      clips: [...s.clips, freezeClip],
      selectedClipId: freezeClip.id,
    }));
    get().showToast('Inserted 3s Freeze Frame at playhead');
  },

  copyClip: (id) => {
    const clip = get().clips.find((c) => c.id === id);
    if (!clip) return;
    set({ clipboardClip: structuredClone(clip) });
    get().showToast(`Copied "${clip.name}"`);
  },

  pasteClip: () => {
    const { clipboardClip, currentTime } = get();
    if (!clipboardClip) return;
    get().pushHistory();
    const copy: Clip = {
      ...structuredClone(clipboardClip),
      id: uid('clip'),
      startTime: currentTime,
    };
    set((s) => ({
      clips: [...s.clips, copy],
      selectedClipId: copy.id,
    }));
    get().showToast(`Pasted "${copy.name}"`);
  },

  copyClipAttributes: (id) => {
    const clip = get().clips.find((c) => c.id === id);
    if (!clip) return;
    set({
      copiedAttributes: structuredClone({
        transform: clip.transform,
        color: clip.color,
        filter: clip.filter,
        animation: clip.animation,
        mask: clip.mask,
        chromaKey: clip.chromaKey,
      }),
    });
    get().showToast('Copied clip attributes (transform, color, mask, animation)');
  },

  pasteClipAttributes: (id) => {
    const attrs = get().copiedAttributes;
    if (!attrs) {
      get().showToast('No copied attributes yet');
      return;
    }
    get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === id ? { ...c, ...structuredClone(attrs) } : c
      ),
    }));
    get().showToast('Pasted clip attributes');
  },

  addOrUpdateKeyframe: (clipId, values, easing = 'easeInOut') => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip) return;
    get().pushHistory();
    const localTime = clamp(get().currentTime - clip.startTime, 0, clip.duration);
    const existing = clip.keyframes.find((k) => Math.abs(k.time - localTime) < 0.08);
    let nextKeyframes = [...clip.keyframes];
    if (existing) {
      nextKeyframes = nextKeyframes.map((k) =>
        k.id === existing.id ? { ...k, easing, values: { ...k.values, ...values } } : k
      );
    } else {
      nextKeyframes.push({
        id: uid('kf'),
        time: Number(localTime.toFixed(3)),
        easing,
        values,
      });
      nextKeyframes.sort((a, b) => a.time - b.time);
    }
    set((s) => ({
      clips: s.clips.map((c) => (c.id === clipId ? { ...c, keyframes: nextKeyframes } : c)),
    }));
    get().showToast(`Keyframe saved at ${localTime.toFixed(2)}s`);
  },

  removeKeyframe: (clipId, keyframeId) => {
    get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === clipId
          ? { ...c, keyframes: c.keyframes.filter((k) => k.id !== keyframeId) }
          : c
      ),
    }));
  },

  clearKeyframes: (clipId) => {
    get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) => (c.id === clipId ? { ...c, keyframes: [] } : c)),
    }));
    get().showToast('Cleared all keyframes on clip');
  },

  addMarker: (time, label) => {
    const t = time ?? get().currentTime;
    get().pushHistory();
    const marker: TimelineMarker = {
      id: uid('mk'),
      time: t,
      label: label ?? `Marker ${get().markers.length + 1}`,
      color: '#00e5d4',
    };
    set((s) => ({ markers: [...s.markers, marker] }));
    get().showToast(`Added marker at ${t.toFixed(2)}s`);
  },

  removeMarker: (id) => {
    set((s) => ({ markers: s.markers.filter((m) => m.id !== id) }));
  },

  addCaptionCues: (cues) => {
    if (cues.length === 0) return;
    get().pushHistory();
    let track = get().tracks.find((t) => t.type === 'text' && !t.locked);
    if (!track) {
      const id = get().addTrack('text');
      track = get().tracks.find((t) => t.id === id)!;
    }
    const newClips = cues.map((cue, idx) => {
      const clip = createClip({
        trackId: track!.id,
        type: 'text',
        name: `Caption ${idx + 1}`,
        startTime: cue.startTime,
        duration: Math.max(0.4, cue.endTime - cue.startTime),
        textStyle: {
          ...TEXT_TEMPLATES[6].style,
          content: cue.text,
          karaokeEnabled: true,
        },
      });
      clip.transform.y = 0.34;
      return clip;
    });
    set((s) => ({
      clips: [...s.clips, ...newClips],
      selectedClipId: newClips[0]?.id ?? s.selectedClipId,
    }));
    get().showToast(`Added ${newClips.length} captions to timeline`);
  },

  loadTemplate: (templateId) => {
    get().pushHistory();
    const built = buildTemplateState(templateId);
    set({
      project: built.project,
      tracks: built.tracks,
      clips: built.clips,
      markers: built.markers,
      currentTime: 0,
      isPlaying: false,
      selectedClipId: built.clips[0]?.id ?? null,
    });
    get().showToast(`Loaded "${built.project.name}" template`);
  },

  getTimelineDuration: () => {
    const { clips } = get();
    if (clips.length === 0) return 10;
    return Math.max(
      3,
      clips.reduce((max, c) => Math.max(max, c.startTime + c.duration), 0)
    );
  },

  exportProjectJSON: () => {
    const s = get();
    return JSON.stringify(
      {
        version: 1,
        project: s.project,
        tracks: s.tracks,
        clips: s.clips,
        markers: s.markers,
      },
      null,
      2
    );
  },

  importProjectJSON: (json) => {
    try {
      const parsed = JSON.parse(json);
      if (!parsed || !Array.isArray(parsed.tracks) || !Array.isArray(parsed.clips)) {
        return false;
      }
      get().pushHistory();
      set({
        project: parsed.project ?? get().project,
        tracks: parsed.tracks,
        clips: parsed.clips,
        markers: parsed.markers ?? [],
        currentTime: 0,
        isPlaying: false,
        selectedClipId: parsed.clips[0]?.id ?? null,
      });
      get().showToast('Imported project file');
      return true;
    } catch {
      return false;
    }
  },
}));

export { createDefaultColor, createDefaultTransform };
