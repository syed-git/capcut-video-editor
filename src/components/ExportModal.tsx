import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Film,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Music,
  Image as ImageIcon,
  Share2,
} from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { ExportOptions } from '../types/editor';
import {
  ExportProgress,
  ExportResult,
  exportTimelineVideo,
  triggerDownload,
} from '../engine/exporter';
import { formatShortTime } from '../utils/time';
import { isNativeApp, nativeHaptic, nativeSaveAndShareBlob } from '../utils/nativeBridge';

export const ExportModal: React.FC = () => {
  const {
    exportModalOpen,
    setExportModalOpen,
    project,
    tracks,
    clips,
    mediaAssets,
    currentTime,
    inPoint,
    outPoint,
    masterVolume,
    masterMuted,
    getTimelineDuration,
    setIsPlaying,
  } = useEditorStore();

  const [options, setOptions] = useState<ExportOptions>({
    fileName: project.name || 'CutStudio_Export',
    format: 'mp4',
    resolution: '720p',
    fps: 30,
    quality: 'recommended',
    rangeMode: 'full',
    includeAudio: true,
  });

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  if (!exportModalOpen) return null;

  const totalDur = getTimelineDuration();
  const startT = options.rangeMode === 'selection' && inPoint !== null ? inPoint : 0;
  const endT =
    options.rangeMode === 'selection' && outPoint !== null && outPoint > startT
      ? outPoint
      : totalDur;

  const handleStartExport = async () => {
    setIsPlaying(false);
    setExporting(true);
    setError(null);
    setResult(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await exportTimelineVideo({
        options,
        project,
        tracks,
        clips,
        assets: mediaAssets,
        startTime: startT,
        endTime: endT,
        currentTime,
        masterVolume,
        masterMuted,
        onProgress: (p) => setProgress(p),
        signal: controller.signal,
      });
      setResult(res);
      const url = URL.createObjectURL(res.blob);
      setPreviewUrl(url);
      triggerDownload(res.blob, res.fileName);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setError('Export cancelled.');
      } else {
        setError((err as Error).message || 'Export failed.');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleClose = () => {
    if (exporting) {
      abortRef.current?.abort();
    }
    setExportModalOpen(false);
  };

  const formatBytes = (b: number) => {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#16161d] border border-[#2d2d3c] rounded-xl w-full max-w-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#262634] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#00e5d4]" />
            <h2 className="text-sm font-bold text-white">Export Video</h2>
          </div>
          <button
            onClick={handleClose}
            className="p-1 rounded hover:bg-[#262634] text-[#8e8ea3] hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* File Name */}
          <div>
            <label className="block text-[11px] font-medium text-[#9898ad] mb-1">
              File Name
            </label>
            <input
              type="text"
              value={options.fileName}
              disabled={exporting}
              onChange={(e) => setOptions({ ...options, fileName: e.target.value })}
              className="w-full bg-[#101016] border border-[#2d2d3d] focus:border-[#00e5d4] rounded-lg px-3 py-2 text-xs text-white outline-none"
            />
          </div>

          {/* Format selector */}
          <div>
            <label className="block text-[11px] font-medium text-[#9898ad] mb-1.5">
              Format
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { id: 'mp4', label: 'MP4', sub: 'H.264 Video', icon: Film },
                  { id: 'webm', label: 'WebM', sub: 'VP9 Video', icon: Film },
                  { id: 'wav', label: 'WAV', sub: 'Audio Only', icon: Music },
                  { id: 'png', label: 'PNG', sub: 'Frame Shot', icon: ImageIcon },
                ] as const
              ).map((f) => {
                const Icon = f.icon;
                const active = options.format === f.id;
                return (
                  <button
                    key={f.id}
                    disabled={exporting}
                    onClick={() => setOptions({ ...options, format: f.id })}
                    className={`p-2.5 rounded-lg border text-left transition ${
                      active
                        ? 'bg-[#00e5d4]/12 border-[#00e5d4] text-white'
                        : 'bg-[#111118] border-[#272735] text-[#9898ad] hover:border-[#3d3d52]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-1 ${active ? 'text-[#00e5d4]' : ''}`} />
                    <div className="text-xs font-bold">{f.label}</div>
                    <div className="text-[10px] opacity-70">{f.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Video Settings */}
          {(options.format === 'mp4' || options.format === 'webm' || options.format === 'png') && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#9898ad] mb-1">
                  Resolution
                </label>
                <select
                  value={options.resolution}
                  disabled={exporting}
                  onChange={(e) =>
                    setOptions({ ...options, resolution: e.target.value as ExportOptions['resolution'] })
                  }
                  className="w-full bg-[#101016] border border-[#2d2d3d] rounded-lg px-2.5 py-2 text-xs text-white outline-none"
                >
                  <option value="480p">480p (Fast)</option>
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p Full HD</option>
                  <option value="2k">2K QHD</option>
                  <option value="4k">4K UHD</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#9898ad] mb-1">
                  Frame Rate
                </label>
                <select
                  value={options.fps}
                  disabled={exporting || options.format === 'png'}
                  onChange={(e) =>
                    setOptions({ ...options, fps: Number(e.target.value) as ExportOptions['fps'] })
                  }
                  className="w-full bg-[#101016] border border-[#2d2d3d] rounded-lg px-2.5 py-2 text-xs text-white outline-none disabled:opacity-40"
                >
                  <option value={24}>24 fps (Cinema)</option>
                  <option value={25}>25 fps (PAL)</option>
                  <option value={30}>30 fps (Standard)</option>
                  <option value={50}>50 fps</option>
                  <option value={60}>60 fps (Smooth)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#9898ad] mb-1">
                  Bitrate / Quality
                </label>
                <select
                  value={options.quality}
                  disabled={exporting || options.format === 'png'}
                  onChange={(e) =>
                    setOptions({ ...options, quality: e.target.value as ExportOptions['quality'] })
                  }
                  className="w-full bg-[#101016] border border-[#2d2d3d] rounded-lg px-2.5 py-2 text-xs text-white outline-none disabled:opacity-40"
                >
                  <option value="low">Lower (Smaller file)</option>
                  <option value="recommended">Recommended</option>
                  <option value="high">High Quality</option>
                  <option value="ultra">Ultra (20 Mbps)</option>
                </select>
              </div>
            </div>
          )}

          {/* Range & Audio */}
          <div className="flex items-center justify-between bg-[#111118] border border-[#262634] rounded-lg px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.includeAudio}
                  disabled={exporting || options.format === 'png'}
                  onChange={(e) => setOptions({ ...options, includeAudio: e.target.checked })}
                  className="accent-[#00e5d4]"
                />
                <span className="text-[#d4d4e0]">Include Audio</span>
              </label>

              {inPoint !== null && outPoint !== null && outPoint > inPoint && (
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.rangeMode === 'selection'}
                    disabled={exporting}
                    onChange={(e) =>
                      setOptions({ ...options, rangeMode: e.target.checked ? 'selection' : 'full' })
                    }
                    className="accent-[#00e5d4]"
                  />
                  <span className="text-[#d4d4e0]">Export In/Out Range</span>
                </label>
              )}
            </div>

            <span className="font-mono-time text-[#00e5d4]">
              Duration: {formatShortTime(endT - startT)}
            </span>
          </div>

          {/* Progress bar */}
          {exporting && progress && (
            <div className="bg-[#111118] border border-[#00e5d4]/30 rounded-lg p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-white font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00e5d4]" />
                  {progress.stage}
                </span>
                <span className="font-mono-time text-[#00e5d4] font-bold">
                  {progress.progress}%
                </span>
              </div>
              <div className="w-full h-2 bg-[#232330] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#00e5d4] to-[#38bdf8] transition-all duration-150"
                  style={{ width: `${progress.progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#8e8ea3]">
                <span>
                  Frame {progress.currentFrame} / {progress.totalFrames}
                </span>
                <span>ETA: ~{progress.etaSeconds}s</span>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Success + Video Preview + Re-download */}
          {result && !exporting && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Exported {result.fileName} ({formatBytes(result.sizeBytes)})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {(isNativeApp() || (typeof navigator !== 'undefined' && typeof navigator.share === 'function')) && (
                    <button
                      onClick={async () => {
                        nativeHaptic('medium');
                        if (isNativeApp()) {
                          const ok = await nativeSaveAndShareBlob(result.blob, result.fileName);
                          if (ok) return;
                        }
                        try {
                          const file = new File([result.blob], result.fileName, { type: result.mimeType });
                          if (navigator.canShare?.({ files: [file] })) {
                            await navigator.share({ files: [file], title: result.fileName });
                          } else {
                            triggerDownload(result.blob, result.fileName);
                          }
                        } catch {
                          // user cancelled share sheet
                        }
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#00e5d4] hover:bg-[#2cf5e6] text-[#09090b] text-xs font-bold transition cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Save to Photos
                    </button>
                  )}
                  <button
                    onClick={async () => {
                      nativeHaptic('light');
                      if (isNativeApp()) {
                        const ok = await nativeSaveAndShareBlob(result.blob, result.fileName);
                        if (ok) return;
                      }
                      triggerDownload(result.blob, result.fileName);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[#09090b] text-xs font-bold transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {isNativeApp() ? 'Share / Export' : 'Download'}
                  </button>
                </div>
              </div>
              {previewUrl && result.mimeType.startsWith('video/') && (
                <video
                  src={previewUrl}
                  controls
                  className="w-full max-h-48 rounded-lg bg-black border border-[#2a2a38]"
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#262634] flex items-center justify-end gap-2 bg-[#121218]">
          {exporting ? (
            <button
              onClick={() => abortRef.current?.abort()}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 transition"
            >
              Cancel Export
            </button>
          ) : (
            <>
              <button
                onClick={handleClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-[#a1a1b5] hover:bg-[#232330] transition"
              >
                Close
              </button>
              <button
                onClick={handleStartExport}
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-[#00e5d4] hover:bg-[#2cf5e6] text-[#09090b] shadow-lg shadow-[#00e5d4]/20 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                Export & Download
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
