import React, { useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { PreviewPlayer } from './components/PreviewPlayer';
import { InspectorPanel } from './components/InspectorPanel';
import { Timeline } from './components/Timeline';
import { MobileWorkspace } from './components/MobileWorkspace';
import { ExportModal } from './components/ExportModal';
import { RecorderModal } from './components/RecorderModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { useEditorStore } from './store/useEditorStore';
import { isNativeApp } from './utils/nativeBridge';

export const App: React.FC = () => {
  const toastMessage = useEditorStore((s) => s.toastMessage);
  const native = isNativeApp();
  const [viewMode, setViewMode] = useState<'auto' | 'mobile' | 'desktop'>(native ? 'mobile' : 'auto');
  const [isNarrow, setIsNarrow] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 900 : false
  );

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showMobile = native || viewMode === 'mobile' || (viewMode === 'auto' && isNarrow);

  // Global keyboard shortcuts (CapCut standard bindings)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput) return;

      const s = useEditorStore.getState();
      const ctrl = e.ctrlKey || e.metaKey;

      if (e.code === 'Space') {
        e.preventDefault();
        s.togglePlay();
      } else if (ctrl && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        s.undo();
      } else if ((ctrl && e.shiftKey && e.key.toLowerCase() === 'z') || (ctrl && e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        s.redo();
      } else if ((ctrl && e.key.toLowerCase() === 'b') || (!ctrl && e.key.toLowerCase() === 's')) {
        e.preventDefault();
        s.splitAllAtPlayhead();
      } else if (ctrl && e.key.toLowerCase() === 'c' && s.selectedClipId) {
        e.preventDefault();
        s.copyClip(s.selectedClipId);
      } else if (ctrl && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        s.pasteClip();
      } else if (ctrl && e.key.toLowerCase() === 'd' && s.selectedClipId) {
        e.preventDefault();
        s.duplicateClip(s.selectedClipId);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && s.selectedClipId) {
        e.preventDefault();
        s.deleteClip(s.selectedClipId);
      } else if (e.key.toLowerCase() === 'b') {
        s.setActiveTool('razor');
      } else if (e.key.toLowerCase() === 'v') {
        s.setActiveTool('select');
      } else if (e.key.toLowerCase() === 'n') {
        s.setSnapEnabled(!s.snapEnabled);
      } else if (e.key.toLowerCase() === 'm') {
        s.addMarker();
      } else if (e.key.toLowerCase() === 'k' && s.selectedClipId) {
        const clip = s.clips.find((c) => c.id === s.selectedClipId);
        if (clip) {
          s.addOrUpdateKeyframe(clip.id, {
            x: clip.transform.x,
            y: clip.transform.y,
            scaleX: clip.transform.scaleX,
            scaleY: clip.transform.scaleY,
            rotation: clip.transform.rotation,
            opacity: clip.transform.opacity,
          });
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        s.setCurrentTime(Math.max(0, s.currentTime - 1 / s.project.fps));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        s.setCurrentTime(Math.min(s.getTimelineDuration(), s.currentTime + 1 / s.project.fps));
      } else if (e.key === 'Home') {
        s.setCurrentTime(0);
      } else if (e.key === 'End') {
        s.setCurrentTime(s.getTimelineDuration());
      } else if (e.key.toLowerCase() === 'i') {
        s.setInOutPoints(s.currentTime, s.outPoint);
      } else if (e.key.toLowerCase() === 'o') {
        s.setInOutPoints(s.inPoint, s.currentTime);
      } else if (e.key === '=' || e.key === '+') {
        s.setZoom(s.zoom + 20);
      } else if (e.key === '-') {
        s.setZoom(s.zoom - 20);
      } else if (e.key === '?') {
        s.setShortcutsModalOpen(!s.shortcutsModalOpen);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#0e0e11] text-[#ececf1] overflow-hidden">
      {showMobile ? (
        <MobileWorkspace onSwitchDesktop={() => setViewMode('desktop')} />
      ) : (
        <>
          <TopBar onSwitchMobile={() => setViewMode('mobile')} />
          <div className="flex-1 flex min-h-0 overflow-hidden">
            <LeftPanel />
            <PreviewPlayer />
            <InspectorPanel />
          </div>
          <Timeline />
        </>
      )}

      {/* Modals */}
      <ExportModal />
      <RecorderModal />
      <ShortcutsModal />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-50 bg-[#1b1b26]/95 border border-[#00e5d4]/50 text-white text-xs font-medium px-4 py-2 rounded-full shadow-2xl backdrop-blur pointer-events-none ${
            showMobile ? 'top-16' : 'bottom-[300px]'
          }`}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default App;
