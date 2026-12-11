import React, { useRef, useState } from 'react';
import {
  Download,
  Undo2,
  Redo2,
  Keyboard,
  Video,
  FolderOpen,
  Save,
  Scissors,
  Ratio,
  Check,
  Smartphone,
} from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { AspectRatio } from '../types/editor';
import { triggerDownload } from '../engine/exporter';

const RATIOS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:5', '21:9', '4:3'];

interface TopBarProps {
  onSwitchMobile?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onSwitchMobile }) => {
  const {
    project,
    setProject,
    setAspectRatio,
    past,
    future,
    undo,
    redo,
    setExportModalOpen,
    setShortcutsModalOpen,
    setRecorderModalOpen,
    exportProjectJSON,
    importProjectJSON,
    showToast,
  } = useEditorStore();

  const [editingName, setEditingName] = useState(false);
  const [ratioOpen, setRatioOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveProject = () => {
    const json = exportProjectJSON();
    try {
      localStorage.setItem('cutstudio_autosave_v1', json);
    } catch {
      // ignore quota
    }
    const blob = new Blob([json], { type: 'application/json' });
    triggerDownload(blob, `${project.name.replace(/\s+/g, '_')}.cutstudio.json`);
    showToast('Project saved & downloaded');
  };

  const handleImportProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importProjectJSON(String(reader.result || ''));
      if (!ok) showToast('Invalid project file');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="h-12 bg-[#141419] border-b border-[#262632] px-3 flex items-center justify-between shrink-0 z-30">
      {/* Left: Brand + Project Name + Undo/Redo */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 pr-2 border-r border-[#262632]">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#00e5d4] to-[#0284c7] flex items-center justify-center shadow-lg shadow-[#00e5d4]/20">
            <Scissors className="w-4 h-4 text-[#09090b] stroke-[2.5]" />
          </div>
          <span className="font-bold text-sm tracking-tight text-white hidden sm:inline">
            Cut<span className="text-[#00e5d4]">Studio</span>
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={undo}
            disabled={past.length === 0}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded hover:bg-[#252532] text-[#a1a1b5] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            className="p-1.5 rounded hover:bg-[#252532] text-[#a1a1b5] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div className="h-4 w-px bg-[#262632]" />

        {editingName ? (
          <input
            autoFocus
            value={project.name}
            onChange={(e) => setProject({ name: e.target.value })}
            onBlur={() => setEditingName(false)}
            onKeyDown={(e) => e.key === 'Enter' && setEditingName(false)}
            className="bg-[#1e1e28] border border-[#00e5d4] rounded px-2 py-0.5 text-xs text-white outline-none w-48"
          />
        ) : (
          <button
            onClick={() => setEditingName(true)}
            title="Click to rename project"
            className="text-xs font-medium text-[#d4d4e0] hover:text-white hover:bg-[#1e1e28] px-2 py-1 rounded truncate max-w-[200px] transition"
          >
            {project.name}
          </button>
        )}

        <span className="hidden md:inline-flex items-center gap-1 text-[10px] text-[#6d6d82] bg-[#1b1b24] px-2 py-0.5 rounded-full">
          <Check className="w-3 h-3 text-[#00e5d4]" /> Ready
        </span>
      </div>

      {/* Center: Quick Aspect Ratio & Project Resolution */}
      <div className="hidden lg:flex items-center gap-2 relative">
        <button
          onClick={() => setRatioOpen((o) => !o)}
          className="flex items-center gap-1.5 text-xs bg-[#1c1c25] hover:bg-[#262633] border border-[#2c2c3a] px-2.5 py-1 rounded-md text-[#d4d4e0] transition"
        >
          <Ratio className="w-3.5 h-3.5 text-[#00e5d4]" />
          <span className="font-medium">{project.aspectRatio}</span>
          <span className="text-[10px] text-[#7c7c92]">
            {project.width}×{project.height}
          </span>
        </button>

        {ratioOpen && (
          <div className="absolute top-9 left-0 bg-[#1b1b24] border border-[#2f2f3f] rounded-lg shadow-2xl p-1.5 w-44 z-50">
            <div className="text-[10px] uppercase tracking-wider text-[#7c7c92] px-2 py-1">
              Aspect Ratio
            </div>
            {RATIOS.map((r) => (
              <button
                key={r}
                onClick={() => {
                  setAspectRatio(r);
                  setRatioOpen(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between transition ${
                  project.aspectRatio === r
                    ? 'bg-[#00e5d4]/15 text-[#00e5d4] font-semibold'
                    : 'text-[#d4d4e0] hover:bg-[#272736]'
                }`}
              >
                <span>{r}</span>
                <span className="text-[10px] opacity-60">
                  {r === '9:16' ? 'TikTok/Reels' : r === '16:9' ? 'YouTube' : r === '1:1' ? 'Square' : r === '4:5' ? 'IG Post' : r === '21:9' ? 'Cinema' : 'Classic'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Mobile View, Record, Save/Load, Shortcuts, Export CTA */}
      <div className="flex items-center gap-1.5">
        {onSwitchMobile && (
          <button
            onClick={onSwitchMobile}
            title="Switch to CapCut Mobile UI"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#1d1d27] hover:bg-[#272736] text-[#00e5d4] border border-[#00e5d4]/30 transition cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Mobile UI</span>
          </button>
        )}
        <button
          onClick={() => setRecorderModalOpen(true)}
          title="Record Screen, Webcam or Voiceover"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#1d1d27] hover:bg-[#272736] text-[#d4d4e0] border border-[#2c2c3a] transition"
        >
          <Video className="w-3.5 h-3.5 text-rose-400" />
          <span className="hidden sm:inline">Record</span>
        </button>

        <button
          onClick={handleSaveProject}
          title="Save Project JSON"
          className="p-1.5 rounded-md hover:bg-[#252532] text-[#a1a1b5] hover:text-white transition"
        >
          <Save className="w-4 h-4" />
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          title="Import Project JSON"
          className="p-1.5 rounded-md hover:bg-[#252532] text-[#a1a1b5] hover:text-white transition"
        >
          <FolderOpen className="w-4 h-4" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleImportProject}
        />

        <button
          onClick={() => setShortcutsModalOpen(true)}
          title="Keyboard Shortcuts (?)"
          className="p-1.5 rounded-md hover:bg-[#252532] text-[#a1a1b5] hover:text-white transition"
        >
          <Keyboard className="w-4 h-4" />
        </button>

        <button
          onClick={() => setExportModalOpen(true)}
          className="ml-1 flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold bg-[#00e5d4] hover:bg-[#2cf5e6] text-[#09090b] shadow-lg shadow-[#00e5d4]/20 transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
