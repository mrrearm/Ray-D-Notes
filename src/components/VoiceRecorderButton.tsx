import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

interface VoiceRecorderButtonProps {
  onTranscript: (text: string) => void;
  className?: string;
  label?: string;
}

interface SpeechRecognitionEventLike {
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

export const VoiceRecorderButton: React.FC<VoiceRecorderButtonProps> = ({
  onTranscript,
  className = '',
  label,
}) => {
  const [listening, setListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const toggleListening = (e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMsg(null);

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg('Dettatura vocale non supportata su questo browser');
      setTimeout(() => setErrorMsg(null), 3200);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'it-IT';
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        let finalText = '';
        for (let i = 0; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalText += event.results[i][0].transcript + ' ';
          }
        }
        const trimmed = finalText.trim();
        if (trimmed) {
          onTranscript(trimmed);
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        if (event.error === 'not-allowed') {
          setErrorMsg('Permesso microfono negato');
        } else {
          setErrorMsg('Impossibile avviare la dettatura');
        }
        setTimeout(() => setErrorMsg(null), 3000);
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setErrorMsg('Microfono non disponibile');
      setTimeout(() => setErrorMsg(null), 3000);
    }
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={toggleListening}
        title={listening ? 'Interrompi dettatura vocale' : 'Dettatura vocale'}
        aria-label={listening ? 'Interrompi dettatura vocale' : 'Dettatura vocale'}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] ${
          listening
            ? 'bg-[#FF8A4C]/25 text-[#FF8A4C] border border-[#FF8A4C]'
            : 'text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10'
        } ${className || 'min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9'}`}
      >
        {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        {label && <span className="text-xs font-medium whitespace-nowrap">{listening ? 'In ascolto…' : label}</span>}
      </button>
      {errorMsg && (
        <div className="absolute bottom-full right-0 mb-2 z-50 w-56 rounded-xl bg-[#1A0D07] border border-[#FF8A4C]/65 px-3 py-2 text-xs text-[#FFC7A6] shadow-xl">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
