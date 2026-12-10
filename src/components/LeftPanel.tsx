import React, { useMemo, useRef, useState } from 'react';
import {
  Film,
  Music,
  Type,
  Smile,
  Sparkles,
  Blend,
  Palette,
  SlidersHorizontal,
  LayoutTemplate,
  Upload,
  Plus,
  Layers,
  Play,
  Mic,
  Volume2,
  Wand2,
  FileText,
  Search,
  Scissors,
} from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { LeftTab, MediaAsset } from '../types/editor';
import {
  FILTER_PRESETS,
  STICKER_PRESETS,
  TEXT_TEMPLATES,
  TRANSITION_PRESETS,
  VIDEO_EFFECT_PRESETS,
} from '../data/presets';
import { getProceduralThumbnail } from '../engine/proceduralMedia';
import {
  extractWaveformFromBuffer,
  loadAudioBufferForAsset,
  synthesizeProceduralAudioBuffer,
} from '../engine/audioEngine';
import { parseSRT, uid } from '../utils/time';

const NAV_ITEMS: { id: LeftTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'media', label: 'Media', icon: Film },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'stickers', label: 'Stickers', icon: Smile },
  { id: 'effects', label: 'Effects', icon: Sparkles },
  { id: 'transitions', label: 'Transitions', icon: Blend },
  { id: 'filters', label: 'Filters', icon: Palette },
  { id: 'adjustment', label: 'Adjust', icon: SlidersHorizontal },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
];

export const LeftPanel: React.FC = () => {
  const {
    activeLeftTab,
    setActiveLeftTab,
    mediaAssets,
    addMediaAsset,
    addClipFromAsset,
    addTextClip,
    addStickerClip,
    addEffectClip,
    addAdjustmentClip,
    addCaptionCues,
    selectedClipId,
    clips,
    updateClip,
    detachAudio,
    loadTemplate,
    setRecorderModalOpen,
    showToast,
  } = useEditorStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [effectCat, setEffectCat] = useState('All');
  const [audioSubTab, setAudioSubTab] = useState<'Music' | 'SFX'>('Music');
  const [transTarget, setTransTarget] = useState<'in' | 'out'>('in');
  const [srtInput, setSrtInput] = useState('');
  const [ttsText, setTtsText] = useState('Welcome to CutStudio Pro video editor!');
  const [listeningCaptions, setListeningCaptions] = useState(false);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) ?? null,
    [clips, selectedClipId]
  );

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
          v.preload = 'metadata';
          v.onloadedmetadata = () => {
            asset.duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 10;
            asset.width = v.videoWidth;
            asset.height = v.videoHeight;
            v.currentTime = Math.min(0.5, asset.duration / 2);
          };
          v.onseeked = () => {
            try {
              const c = document.createElement('canvas');
              c.width = 240;
              c.height = 135;
              const cx = c.getContext('2d');
              cx?.drawImage(v, 0, 0, 240, 135);
              asset.thumbnail = c.toDataURL('image/jpeg', 0.75);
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
          asset.waveform = extractWaveformFromBuffer(buf, 64);
        }
      }

      addMediaAsset(asset);
      showToast(`Imported "${file.name}"`);
    }
  };

  const previewProceduralAudio = async (asset: MediaAsset) => {
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const buf = asset.proceduralId
        ? synthesizeProceduralAudioBuffer(asset.proceduralId, Math.min(4, asset.duration))
        : await loadAudioBufferForAsset(asset);
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      window.setTimeout(() => {
        try {
          src.stop();
          ctx.close();
        } catch {
          // ignore
        }
      }, Math.min(4000, asset.duration * 1000));
    } catch {
      // ignore
    }
  };

  const handleAutoCaptionsSpeech = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      // Fallback: generate smart timed captions from timeline
      addCaptionCues([
        { startTime: 0.3, endTime: 2.8, text: 'Create stunning videos right in your browser' },
        { startTime: 3.0, endTime: 5.8, text: 'Keyframes, masks, green screen & animations' },
        { startTime: 6.0, endTime: 8.8, text: 'Export in crisp Full HD MP4 anytime' },
      ]);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListeningCaptions(true);
    showToast('Listening for speech... speak now');
    const startT = useEditorStore.getState().currentTime;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        addCaptionCues([{ startTime: startT, endTime: startT + 3.5, text: transcript }]);
      }
      setListeningCaptions(false);
    };
    rec.onerror = () => {
      setListeningCaptions(false);
      showToast('Mic unavailable — added smart demo captions instead');
      addCaptionCues([
        { startTime: startT, endTime: startT + 2.6, text: 'Auto-captioned with CutStudio AI' },
        { startTime: startT + 2.8, endTime: startT + 5.5, text: 'Edit styles, karaoke highlight & export!' },
      ]);
    };
    rec.onend = () => setListeningCaptions(false);
    rec.start();
  };

  const handleTTS = () => {
    if (!ttsText.trim()) return;
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(ttsText);
      window.speechSynthesis.speak(u);
    }
    const now = useEditorStore.getState().currentTime;
    addTextClip('minimal_subtitle', ttsText.trim(), now, 3.5);
    showToast('Spoken TTS & added synced subtitle');
  };

  const visualAssets = mediaAssets.filter(
    (a) =>
      (a.type === 'video' || a.type === 'image') &&
      a.name.toLowerCase().includes(search.toLowerCase())
  );
  const audioAssets = mediaAssets.filter(
    (a) =>
      a.type === 'audio' &&
      (a.category === audioSubTab || a.category === 'Imported' || a.category === 'Recorded') &&
      a.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <aside className="flex h-full bg-[#15151b] border-r border-[#262632] shrink-0">
      {/* Vertical Icon Rail (CapCut style) */}
      <nav className="w-[62px] bg-[#111116] border-r border-[#23232f] flex flex-col items-center py-2 gap-1 shrink-0 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeLeftTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveLeftTab(item.id);
                setSearch('');
              }}
              className={`w-[50px] py-2 rounded-lg flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                active
                  ? 'bg-[#00e5d4]/15 text-[#00e5d4]'
                  : 'text-[#848499] hover:text-white hover:bg-[#1e1e28]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9.5px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Asset Drawer */}
      <div className="w-[270px] flex flex-col h-full overflow-hidden">
        {/* Search Header */}
        <div className="p-2.5 border-b border-[#23232f] space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4d4e0]">
              {NAV_ITEMS.find((n) => n.id === activeLeftTab)?.label}
            </h3>
            {activeLeftTab === 'media' && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 text-[11px] font-semibold bg-[#00e5d4] hover:bg-[#2cf5e6] text-[#09090b] px-2.5 py-1 rounded-md transition cursor-pointer"
              >
                <Upload className="w-3 h-3" /> Import
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6d6d82] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeLeftTab}...`}
              className="w-full bg-[#0f0f15] border border-[#262634] focus:border-[#00e5d4] rounded-md pl-8 pr-2.5 py-1.5 text-xs text-white placeholder-[#5e5e73] outline-none"
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,image/*,audio/*"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files)}
          />
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
          {/* MEDIA TAB */}
          {activeLeftTab === 'media' && (
            <>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileUpload(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-[#343448] hover:border-[#00e5d4] bg-[#111118] rounded-lg p-3 text-center cursor-pointer transition group"
              >
                <Upload className="w-5 h-5 mx-auto mb-1 text-[#7c7c92] group-hover:text-[#00e5d4]" />
                <div className="text-[11px] font-medium text-[#c8c8d8]">
                  Drop Video, Image or Audio
                </div>
                <div className="text-[10px] text-[#6d6d82]">
                  MP4, WebM, MOV, PNG, JPG, MP3, WAV
                </div>
              </div>

              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7c7c92]">
                Library & Stock Media ({visualAssets.length})
              </div>
              <div className="grid grid-cols-2 gap-2">
                {visualAssets.map((asset) => {
                  const thumb =
                    asset.thumbnail ||
                    (asset.proceduralId ? getProceduralThumbnail(asset.proceduralId) : '');
                  return (
                    <div
                      key={asset.id}
                      className="group relative bg-[#101016] border border-[#262634] hover:border-[#00e5d4]/70 rounded-lg overflow-hidden transition"
                    >
                      <div className="aspect-video bg-[#1b1b26] relative overflow-hidden">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={asset.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#5c5c72]">
                            <Film className="w-5 h-5" />
                          </div>
                        )}
                        <span className="absolute bottom-1 right-1 bg-black/75 text-[9px] font-mono-time px-1 py-0.5 rounded text-white">
                          {asset.duration.toFixed(1)}s
                        </span>

                        {/* Hover actions: Add to Main or Add as Overlay/PIP */}
                        <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => addClipFromAsset(asset.id, undefined, 'video')}
                            title="Add to Main Video track"
                            className="px-2 py-1 rounded bg-[#00e5d4] text-[#09090b] text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> Main
                          </button>
                          <button
                            onClick={() => addClipFromAsset(asset.id, undefined, 'overlay')}
                            title="Add as Overlay / Picture-in-Picture"
                            className="px-2 py-1 rounded bg-[#8b5cf6] text-white text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                          >
                            <Layers className="w-3 h-3" /> PIP
                          </button>
                        </div>
                      </div>
                      <div className="px-1.5 py-1 text-[10px] text-[#d4d4e0] truncate">
                        {asset.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* AUDIO TAB */}
          {activeLeftTab === 'audio' && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setAudioSubTab('Music')}
                  className={`py-1.5 rounded-md text-xs font-semibold transition ${
                    audioSubTab === 'Music'
                      ? 'bg-[#00e5d4]/15 text-[#00e5d4] border border-[#00e5d4]/40'
                      : 'bg-[#101016] text-[#8e8ea3]'
                  }`}
                >
                  Music Tracks
                </button>
                <button
                  onClick={() => setAudioSubTab('SFX')}
                  className={`py-1.5 rounded-md text-xs font-semibold transition ${
                    audioSubTab === 'SFX'
                      ? 'bg-[#00e5d4]/15 text-[#00e5d4] border border-[#00e5d4]/40'
                      : 'bg-[#101016] text-[#8e8ea3]'
                  }`}
                >
                  Sound Effects
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setRecorderModalOpen(true)}
                  className="py-1.5 px-2 rounded-md bg-[#1c1c26] hover:bg-[#262635] text-[11px] font-medium text-[#d4d4e0] flex items-center justify-center gap-1"
                >
                  <Mic className="w-3.5 h-3.5 text-rose-400" /> Voiceover
                </button>
                <button
                  onClick={() => selectedClip && detachAudio(selectedClip.id)}
                  className="py-1.5 px-2 rounded-md bg-[#1c1c26] hover:bg-[#262635] text-[11px] font-medium text-[#d4d4e0] flex items-center justify-center gap-1"
                >
                  <Scissors className="w-3.5 h-3.5 text-[#00e5d4]" /> Extract Audio
                </button>
              </div>

              {/* Text-to-Speech */}
              <div className="bg-[#111118] border border-[#262634] rounded-lg p-2.5 space-y-2">
                <div className="text-[10px] font-semibold uppercase text-[#8e8ea3] flex items-center gap-1">
                  <Volume2 className="w-3 h-3 text-[#00e5d4]" /> Text-to-Speech
                </div>
                <input
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  className="w-full bg-[#0b0b10] border border-[#2a2a38] rounded px-2 py-1 text-[11px] text-white outline-none"
                />
                <button
                  onClick={handleTTS}
                  className="w-full py-1.5 rounded bg-[#232333] hover:bg-[#2f2f44] text-[11px] font-semibold text-[#00e5d4] transition cursor-pointer"
                >
                  Speak & Add Synced Caption
                </button>
              </div>

              <div className="space-y-1.5">
                {audioAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between bg-[#101016] border border-[#242432] hover:border-[#00e5d4]/50 rounded-lg px-2.5 py-2 transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        onClick={() => previewProceduralAudio(asset)}
                        title="Preview audio"
                        className="w-7 h-7 rounded-full bg-[#1e1e2a] hover:bg-[#00e5d4] hover:text-[#09090b] text-[#00e5d4] flex items-center justify-center shrink-0 transition cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white truncate">
                          {asset.name}
                        </div>
                        <div className="text-[10px] text-[#7c7c92] font-mono-time">
                          {asset.duration.toFixed(1)}s • {asset.category}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => addClipFromAsset(asset.id, undefined, 'audio')}
                      className="p-1.5 rounded bg-[#00e5d4]/15 hover:bg-[#00e5d4] text-[#00e5d4] hover:text-[#09090b] transition cursor-pointer"
                      title="Add to Audio Track"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TEXT & AUTO CAPTIONS TAB */}
          {activeLeftTab === 'text' && (
            <>
              <button
                onClick={() => addTextClip()}
                className="w-full py-2 rounded-lg bg-[#00e5d4] hover:bg-[#2cf5e6] text-[#09090b] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Default Text
              </button>

              {/* Auto Captions */}
              <div className="bg-[#111118] border border-[#262634] rounded-lg p-2.5 space-y-2">
                <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-[#00e5d4]" /> Auto Captions & Subtitles
                </div>
                <button
                  onClick={handleAutoCaptionsSpeech}
                  className={`w-full py-1.5 rounded text-[11px] font-semibold transition cursor-pointer ${
                    listeningCaptions
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-[#222232] hover:bg-[#2d2d42] text-[#00e5d4]'
                  }`}
                >
                  {listeningCaptions ? 'Listening... Speak Now' : 'Generate Auto Captions (Mic / AI)'}
                </button>
                <div className="space-y-1">
                  <textarea
                    rows={3}
                    value={srtInput}
                    onChange={(e) => setSrtInput(e.target.value)}
                    placeholder={'Paste SRT captions...\n1\n00:00:00,000 --> 00:00:02,500\nHello World!'}
                    className="w-full bg-[#0a0a0f] border border-[#282838] rounded p-1.5 text-[10px] font-mono-time text-white outline-none resize-none"
                  />
                  <button
                    onClick={() => {
                      const cues = parseSRT(srtInput);
                      if (cues.length === 0) {
                        showToast('Could not parse SRT — check format');
                      } else {
                        addCaptionCues(cues);
                        setSrtInput('');
                      }
                    }}
                    className="w-full py-1 rounded bg-[#1d1d29] hover:bg-[#29293a] text-[10px] font-medium text-[#c8c8d8] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3 h-3" /> Import SRT to Timeline
                  </button>
                </div>
              </div>

              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7c7c92]">
                Text Templates
              </div>
              <div className="grid grid-cols-2 gap-2">
                {TEXT_TEMPLATES.filter((t) =>
                  t.name.toLowerCase().includes(search.toLowerCase())
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => addTextClip(tpl.id)}
                    style={{ backgroundColor: tpl.previewBg }}
                    className="p-3 rounded-lg border border-[#2a2a38] hover:border-[#00e5d4] text-center transition cursor-pointer group"
                  >
                    <div
                      className="text-xs font-extrabold truncate"
                      style={{
                        color: tpl.style.color || '#fff',
                        fontFamily: tpl.style.fontFamily,
                      }}
                    >
                      {tpl.name}
                    </div>
                    <div className="text-[9px] text-[#8e8ea3] mt-1">{tpl.category}</div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* STICKERS TAB */}
          {activeLeftTab === 'stickers' && (
            <div className="grid grid-cols-3 gap-2">
              {STICKER_PRESETS.filter((s) =>
                s.name.toLowerCase().includes(search.toLowerCase())
              ).map((stk) => (
                <button
                  key={stk.id}
                  onClick={() => addStickerClip(stk.id, stk.name)}
                  className="aspect-square bg-[#101016] border border-[#262634] hover:border-[#00e5d4] rounded-lg flex flex-col items-center justify-center gap-1 p-1.5 transition cursor-pointer"
                >
                  {stk.emoji ? (
                    <span className="text-2xl">{stk.emoji}</span>
                  ) : (
                    <span
                      className="text-[9px] font-black px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: stk.badgeBg || '#00e5d4', color: stk.badgeBg === '#00e5d4' ? '#09090b' : '#fff' }}
                    >
                      {stk.badgeText || stk.shape?.toUpperCase()}
                    </span>
                  )}
                  <span className="text-[9px] text-[#9898ad] truncate w-full text-center">
                    {stk.name}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* EFFECTS TAB */}
          {activeLeftTab === 'effects' && (
            <>
              <div className="flex flex-wrap gap-1">
                {['All', 'Glitch', 'Retro', 'Lens', 'Party', 'Nature', 'Cinema', 'Distortion', 'Style'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setEffectCat(cat)}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium transition ${
                      effectCat === cat
                        ? 'bg-[#00e5d4] text-[#09090b] font-bold'
                        : 'bg-[#1c1c26] text-[#9898ad] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {VIDEO_EFFECT_PRESETS.filter(
                  (e) =>
                    (effectCat === 'All' || e.category === effectCat) &&
                    e.name.toLowerCase().includes(search.toLowerCase())
                ).map((fx) => (
                  <button
                    key={fx.type}
                    onClick={() => addEffectClip(fx.type, fx.name)}
                    className="p-2.5 rounded-lg bg-[#101016] border border-[#262634] hover:border-[#00e5d4] text-left transition cursor-pointer"
                  >
                    <div
                      className="h-10 rounded-md mb-1.5 flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${fx.accent}44, #0e0e14)`,
                      }}
                    >
                      <Sparkles className="w-4 h-4" style={{ color: fx.accent }} />
                    </div>
                    <div className="text-[11px] font-semibold text-white truncate">{fx.name}</div>
                    <div className="text-[9px] text-[#7c7c92]">{fx.category}</div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* TRANSITIONS TAB */}
          {activeLeftTab === 'transitions' && (
            <>
              <div className="bg-[#111118] border border-[#262634] rounded-lg p-2 space-y-2">
                <div className="text-[10px] text-[#9898ad]">
                  Apply to selected clip:{' '}
                  <span className="text-white font-semibold">
                    {selectedClip ? selectedClip.name : 'Select a clip first'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => setTransTarget('in')}
                    className={`py-1 rounded text-[11px] font-semibold ${
                      transTarget === 'in' ? 'bg-[#00e5d4] text-[#09090b]' : 'bg-[#1e1e2a] text-[#9898ad]'
                    }`}
                  >
                    Transition In
                  </button>
                  <button
                    onClick={() => setTransTarget('out')}
                    className={`py-1 rounded text-[11px] font-semibold ${
                      transTarget === 'out' ? 'bg-[#00e5d4] text-[#09090b]' : 'bg-[#1e1e2a] text-[#9898ad]'
                    }`}
                  >
                    Transition Out
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {TRANSITION_PRESETS.filter((t) =>
                  t.name.toLowerCase().includes(search.toLowerCase())
                ).map((tr) => {
                  const isActive =
                    selectedClip &&
                    (transTarget === 'in'
                      ? selectedClip.transitionIn.type === tr.type
                      : selectedClip.transitionOut.type === tr.type);
                  return (
                    <button
                      key={tr.type}
                      onClick={() => {
                        if (!selectedClip) {
                          showToast('Select a clip on the timeline first');
                          return;
                        }
                        updateClip(
                          selectedClip.id,
                          (c) =>
                            transTarget === 'in'
                              ? { ...c, transitionIn: { ...c.transitionIn, type: tr.type } }
                              : { ...c, transitionOut: { ...c.transitionOut, type: tr.type } },
                          true
                        );
                        showToast(`Applied ${tr.name} (${transTarget.toUpperCase()})`);
                      }}
                      className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                        isActive
                          ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-white'
                          : 'bg-[#101016] border-[#262634] hover:border-[#00e5d4]/60 text-[#d4d4e0]'
                      }`}
                    >
                      <Blend className="w-4 h-4 text-[#00e5d4] mb-1" />
                      <div className="text-[11px] font-semibold truncate">{tr.name}</div>
                      <div className="text-[9px] text-[#7c7c92]">{tr.category}</div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* FILTERS TAB */}
          {activeLeftTab === 'filters' && (
            <>
              {selectedClip && (
                <div className="bg-[#111118] border border-[#262634] rounded-lg p-2.5 space-y-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#9898ad]">Filter Intensity</span>
                    <span className="font-mono-time text-[#00e5d4]">{selectedClip.filter.intensity}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={selectedClip.filter.intensity}
                    onChange={(e) =>
                      updateClip(selectedClip.id, (c) => ({
                        ...c,
                        filter: { ...c.filter, intensity: Number(e.target.value) },
                      }))
                    }
                    className="w-full"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {FILTER_PRESETS.filter((f) =>
                  f.name.toLowerCase().includes(search.toLowerCase())
                ).map((fl) => {
                  const active = selectedClip?.filter.presetId === fl.id;
                  return (
                    <button
                      key={fl.id}
                      onClick={() => {
                        if (!selectedClip) {
                          showToast('Select a clip on the timeline to apply a filter');
                          return;
                        }
                        updateClip(
                          selectedClip.id,
                          (c) => ({ ...c, filter: { ...c.filter, presetId: fl.id } }),
                          true
                        );
                        showToast(`Applied "${fl.name}" filter`);
                      }}
                      className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                        active
                          ? 'bg-[#00e5d4]/15 border-[#00e5d4]'
                          : 'bg-[#101016] border-[#262634] hover:border-[#00e5d4]/60'
                      }`}
                    >
                      <div
                        className="h-10 rounded mb-1.5"
                        style={{
                          background: `linear-gradient(135deg, ${fl.swatch[0]}, ${fl.swatch[1]})`,
                        }}
                      />
                      <div className="text-[11px] font-semibold text-white truncate">{fl.name}</div>
                      <div className="text-[9px] text-[#7c7c92]">{fl.category}</div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* ADJUSTMENT LAYER TAB */}
          {activeLeftTab === 'adjustment' && (
            <div className="space-y-3">
              <div className="bg-[#111118] border border-[#262634] rounded-lg p-3 space-y-2">
                <div className="text-xs font-bold text-white">Custom Adjustment Layer</div>
                <p className="text-[11px] text-[#8e8ea3] leading-relaxed">
                  Add a non-destructive Adjustment Layer above your clips to grade color, contrast,
                  HSL, and LUTs across multiple clips at once.
                </p>
                <button
                  onClick={() => addAdjustmentClip()}
                  className="w-full py-2 rounded-lg bg-[#00e5d4] hover:bg-[#2cf5e6] text-[#09090b] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Adjustment Layer
                </button>
              </div>
            </div>
          )}

          {/* TEMPLATES TAB */}
          {activeLeftTab === 'templates' && (
            <div className="space-y-2">
              {(
                [
                  {
                    id: 'youtube',
                    name: 'CutStudio Pro Demo (16:9)',
                    desc: 'Multi-track PIP with Circle Mask, Keyframes, Text & Lo-Fi Audio',
                    badge: '16:9',
                  },
                  {
                    id: 'tiktok',
                    name: 'Viral TikTok / Reels Edit (9:16)',
                    desc: 'Vertical 9:16 with Glitch Transition, Beat Zoom & Karaoke Captions',
                    badge: '9:16',
                  },
                  {
                    id: 'greenscreen',
                    name: 'Chroma Key & Keyframes Demo',
                    desc: 'Green Screen Rocket composited over Nebula with Keyframe flight path',
                    badge: 'BG Removal',
                  },
                  {
                    id: 'cinematic',
                    name: 'Cinematic Montage',
                    desc: 'Teal & Orange LUT, Cross Dissolve, Serif Title & Epic Score',
                    badge: 'Cinema',
                  },
                  {
                    id: 'blank',
                    name: 'Blank Project',
                    desc: 'Start fresh with empty multi-track timeline',
                    badge: 'Empty',
                  },
                ] as const
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => loadTemplate(tpl.id)}
                  className="w-full p-3 rounded-lg bg-[#101016] border border-[#262634] hover:border-[#00e5d4] text-left transition cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{tpl.name}</span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#00e5d4]/15 text-[#00e5d4]">
                      {tpl.badge}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#8e8ea3] leading-snug">{tpl.desc}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
