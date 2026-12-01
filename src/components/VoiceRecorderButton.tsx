import React, { useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Mic, Square } from 'lucide-react';

export interface RecordedAudioPayload {
  dataUrl: string;
  duration: number;
  name: string;
}

interface VoiceRecorderButtonProps {
  onTranscript: (text: string) => void;
  onAudioRecorded?: (audio: RecordedAudioPayload) => void;
  onRecordingStateChange?: (isRecording: boolean) => void;
  className?: string;
  label?: string;
}

interface NativeSpeechPlugin {
  listen(options: { lang?: string }): Promise<{ text: string; cancelled?: boolean }>;
}

const NativeSpeech = registerPlugin<NativeSpeechPlugin>('NativeSpeech');

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToAudioDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Errore salvataggio audio'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result.startsWith('data:')) {
        resolve(result);
      } else {
        reject(new Error('Formato audio non valido'));
      }
    };
    reader.readAsDataURL(blob);
  });
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const VoiceRecorderButton: React.FC<VoiceRecorderButtonProps> = ({
  onTranscript,
  onAudioRecorded,
  onRecordingStateChange,
  className = '',
  label,
}) => {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startedAtRef = useRef<number>(0);
  const timerIntervalRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const errorTimerRef = useRef<number | null>(null);

  const showError = (msg: string) => {
    if (errorTimerRef.current) {
      window.clearTimeout(errorTimerRef.current);
    }
    setErrorMsg(msg);
    errorTimerRef.current = window.setTimeout(() => {
      setErrorMsg(null);
    }, 4500);
  };

  const stopAuxResources = () => {
    if (timerIntervalRef.current) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error
    }
    recognitionRef.current = null;
  };

  const releaseStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) {
        window.clearTimeout(errorTimerRef.current);
      }
      stopAuxResources();
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore cleanup
      }
      releaseStream();
    };
  }, []);

  const startBestEffortSpeechRecognition = () => {
    if (Capacitor.isNativePlatform()) return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      const recognition = new SpeechRec();
      recognition.lang = 'it-IT';
      recognition.continuous = !isMobile;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const startIdx = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
        let finalText = '';
        for (let i = startIdx; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalText += event.results[i][0].transcript + ' ';
          }
        }
        const trimmed = finalText.trim();
        if (trimmed) {
          onTranscript(trimmed);
        }
      };

      // Silent fallback: if iframe or browser blocks Web Speech API, keep MediaRecorder running smoothly!
      recognition.onerror = () => {
        recognitionRef.current = null;
      };
      recognition.onend = () => {
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      recognitionRef.current = null;
    }
  };

  const stopRecording = () => {
    stopAuxResources();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        releaseStream();
        setRecording(false);
        onRecordingStateChange?.(false);
      }
    } else {
      releaseStream();
      setRecording(false);
      onRecordingStateChange?.(false);
    }
  };

  const startRecording = async () => {
    // Primary universal path: real microphone audio recording via getUserMedia + MediaRecorder
    // Works in AI Studio preview iframe, Web browsers, and Capacitor Android WebView!
    const canRecordAudio =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';

    if (canRecordAudio) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
          },
        });

        mediaStreamRef.current = stream;
        chunksRef.current = [];

        const mimeType = pickSupportedAudioMime();
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        mediaRecorderRef.current = recorder;
        startedAtRef.current = Date.now();
        setElapsedSec(0);
        setRecording(true);
        onRecordingStateChange?.(true);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };

        recorder.onerror = () => {
          stopAuxResources();
          releaseStream();
          setRecording(false);
          onRecordingStateChange?.(false);
          showError('Errore durante la registrazione audio');
        };

        recorder.onstop = async () => {
          const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
          const finalMime = recorder.mimeType || mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: finalMime });
          chunksRef.current = [];
          mediaRecorderRef.current = null;
          releaseStream();
          setRecording(false);
          onRecordingStateChange?.(false);

          if (blob.size > 0 && onAudioRecorded) {
            try {
              const dataUrl = await blobToAudioDataUrl(blob);
              const timeTag = new Date().toLocaleTimeString('it-IT', {
                hour: '2-digit',
                minute: '2-digit',
              });
              onAudioRecorded({
                dataUrl,
                duration: durationSec,
                name: `Nota vocale ${timeTag}`,
              });
            } catch {
              showError('Impossibile salvare la registrazione');
            }
          }
        };

        // 250ms timeslice guarantees chunks are always flushed even on brief recordings
        recorder.start(250);

        timerIntervalRef.current = window.setInterval(() => {
          setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000));
        }, 500);

        // Also run optional live speech-to-text transcription in parallel when supported
        startBestEffortSpeechRecognition();
        return;
      } catch (err) {
        releaseStream();
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          // If on Capacitor Android and WebView mic was denied, try native SpeechRecognizer fallback
          if (Capacitor.isNativePlatform()) {
            try {
              setRecording(true);
              onRecordingStateChange?.(true);
              const result = await NativeSpeech.listen({ lang: 'it-IT' });
              const text = result?.text?.trim();
              if (text) onTranscript(text);
              return;
            } catch {
              showError('Permesso microfono negato: abilitalo nelle impostazioni app');
              return;
            } finally {
              setRecording(false);
              onRecordingStateChange?.(false);
            }
          }
          showError('Microfono bloccato: consenti l’accesso al microfono nel browser');
          return;
        }
        if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          showError('Nessun microfono rilevato sul dispositivo');
          return;
        }
        showError('Impossibile accedere al microfono');
        return;
      }
    }

    // Fallback when MediaRecorder is unavailable (e.g., native Android speech-only fallback)
    if (Capacitor.isNativePlatform()) {
      setRecording(true);
      onRecordingStateChange?.(true);
      try {
        const result = await NativeSpeech.listen({ lang: 'it-IT' });
        const text = result?.text?.trim();
        if (text) onTranscript(text);
      } catch {
        showError('Permesso microfono negato o dettatura non disponibile');
      } finally {
        setRecording(false);
        onRecordingStateChange?.(false);
      }
      return;
    }

    showError('Registrazione audio non supportata su questo browser');
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMsg(null);
    if (recording) {
      stopRecording();
    } else {
      void startRecording();
    }
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={handleClick}
        title={recording ? 'Ferma e salva registrazione' : 'Registra nota vocale'}
        aria-label={recording ? 'Ferma e salva registrazione' : 'Registra nota vocale'}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] ${
          recording
            ? 'px-2.5 h-10 sm:h-9 bg-[#FF8A4C]/22 text-[#FF8A4C] border border-[#FF8A4C]'
            : `text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10 ${
                className || 'min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9'
              }`
        }`}
      >
        {recording ? (
          <>
            <span className="w-2 h-2 rounded-full bg-[#FF8A4C] animate-pulse shrink-0" />
            <span className="font-mono text-xs font-semibold tabular-nums">
              {formatTimer(elapsedSec)}
            </span>
            <Square className="w-3.5 h-3.5 fill-current shrink-0" />
          </>
        ) : (
          <>
            <Mic className="w-4 h-4" />
            {label && <span className="text-xs font-medium whitespace-nowrap">{label}</span>}
          </>
        )}
      </button>

      {errorMsg && (
        <div className="fixed sm:absolute bottom-20 sm:bottom-full left-3 right-3 sm:left-auto sm:right-0 sm:mb-2 z-50 sm:w-64 rounded-xl bg-[#1A0D07] border border-[#FF8A4C]/65 px-3 py-2 text-xs text-[#FFC7A6] shadow-xl">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
