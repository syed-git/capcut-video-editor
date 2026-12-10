import React from 'react';
import { X, Keyboard } from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';

const SHORTCUTS = [
  ['Space', 'Play / Pause'],
  ['S or Ctrl+B', 'Split clip at playhead'],
  ['B / V', 'Switch Razor / Select tool'],
  ['Delete / Backspace', 'Delete selected clip'],
  ['Ctrl+Z / Ctrl+Shift+Z', 'Undo / Redo'],
  ['Ctrl+C / Ctrl+V', 'Copy / Paste clip'],
  ['Ctrl+D', 'Duplicate selected clip'],
  ['K', 'Add Keyframe at playhead'],
  ['M', 'Add Timeline Marker'],
  ['N', 'Toggle Magnetic Snap'],
  ['Left / Right Arrow', 'Step 1 frame back / forward'],
  ['Home / End', 'Jump to start / end'],
  ['I / O', 'Set Export In / Out point'],
  ['+ / -', 'Zoom timeline in / out'],
];

export const ShortcutsModal: React.FC = () => {
  const { shortcutsModalOpen, setShortcutsModalOpen } = useEditorStore();
  if (!shortcutsModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#16161d] border border-[#2d2d3c] rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="px-4 py-3 border-b border-[#262634] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#00e5d4]" />
            <span className="text-sm font-bold text-white">Keyboard Shortcuts</span>
          </div>
          <button
            onClick={() => setShortcutsModalOpen(false)}
            className="p-1 rounded hover:bg-[#262634] text-[#8e8ea3] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 divide-y divide-[#232330] max-h-[70vh] overflow-y-auto">
          {SHORTCUTS.map(([keys, desc]) => (
            <div key={keys} className="py-2 flex items-center justify-between text-xs">
              <span className="text-[#c8c8d8]">{desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-[#232332] border border-[#343448] font-mono-time text-[11px] text-[#00e5d4]">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
