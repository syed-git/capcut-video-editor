import React, { useEffect, useRef, useState } from 'react';
import { X, Video, Monitor, Mic, Square, Circle } from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { uid } from '../utils/time';

export const RecorderModal: React.FC = () => {
  const { recorderModalOpen, setRecorderModalOpen, addMediaAsset, addClipFromAsset, showToast } =
    useEditorStore();

  const [mode, setMode] = useState<'camera' | 'screen' | 'voice'>('camera');
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    if (!recorderModalOpen) stopStream();
    return () => stopStream();
  }, [recorderModalOpen]);

  if (!recorderModalOpen) return null;

  const startRecording = async () => {
    setError(null);
    try {
      let stream: MediaStream;
      if (mode === 'screen') {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      } else if (mode === 'camera') {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      streamRef.current = stream;
      if (videoRef.current && mode !== 'voice') {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }

      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      const startTs = Date.now();

      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const dur = Math.max(1, (Date.now() - startTs) / 1000);
        const isAudio = mode === 'voice';
        const blob = new Blob(chunksRef.current, {
          type: isAudio ? 'audio/webm' : 'video/webm',
        });
        const url = URL.createObjectURL(blob);
        const assetId = uid('rec');
        addMediaAsset({
          id: assetId,
          name: `${mode === 'screen' ? 'Screen' : mode === 'camera' ? 'Webcam' : 'Voiceover'} ${new Date().toLocaleTimeString()}`,
          type: isAudio ? 'audio' : 'video',
          url,
          duration: dur,
          category: 'Recorded',
        });
        addClipFromAsset(assetId);
        stopStream();
        setRecording(false);
        setElapsed(0);
        setRecorderModalOpen(false);
        showToast('Recording added to Media & Timeline');
      };

      rec.start(250);
      setRecording(true);
      setElapsed(0);
      timerRef.current = window.setInterval(() => {
        setElapsed((s) => s + 1);
      }, 1000);
    } catch (err) {
      setError((err as Error).message || 'Could not access camera/screen/microphone.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#16161d] border border-[#2d2d3c] rounded-xl w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="px-4 py-3 border-b border-[#262634] flex items-center justify-between">
          <span className="text-sm font-bold text-white">Studio Recorder</span>
          <button
            onClick={() => {
              stopStream();
              setRecorderModalOpen(false);
            }}
            className="p-1 rounded hover:bg-[#262634] text-[#8e8ea3] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'camera', label: 'Webcam', icon: Video },
                { id: 'screen', label: 'Screen', icon: Monitor },
                { id: 'voice', label: 'Voiceover', icon: Mic },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  disabled={recording}
                  onClick={() => setMode(m.id)}
                  className={`py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    mode === m.id
                      ? 'bg-[#00e5d4]/15 border-[#00e5d4] text-[#00e5d4]'
                      : 'bg-[#101016] border-[#272735] text-[#9898ad] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>

          <div className="aspect-video bg-[#0b0b10] rounded-lg border border-[#262634] flex items-center justify-center overflow-hidden relative">
            {mode === 'voice' ? (
              <div className="text-center space-y-2">
                <Mic className={`w-10 h-10 mx-auto ${recording ? 'text-rose-500 animate-pulse' : 'text-[#5a5a70]'}`} />
                <div className="text-xs text-[#9898ad]">
                  {recording ? `Recording Voiceover... ${elapsed}s` : 'Ready to record microphone voiceover'}
                </div>
              </div>
            ) : (
              <video ref={videoRef} muted playsInline className="w-full h-full object-contain" />
            )}
            {recording && (
              <div className="absolute top-3 left-3 bg-rose-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                REC 00:{String(elapsed).padStart(2, '0')}
              </div>
            )}
          </div>

          {error && <div className="text-xs text-rose-400 bg-rose-500/10 p-2.5 rounded-lg">{error}</div>}

          <div className="flex justify-center">
            {!recording ? (
              <button
                onClick={startRecording}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/30 transition cursor-pointer"
              >
                <Circle className="w-3.5 h-3.5 fill-white" />
                Start Recording
              </button>
            ) : (
              <button
                onClick={stopRecording}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#00e5d4] hover:bg-[#2cf5e6] text-[#09090b] text-xs font-bold transition cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-[#09090b]" />
                Stop & Add to Timeline
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
