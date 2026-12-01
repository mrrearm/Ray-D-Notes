import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, Trash2, Volume2 } from 'lucide-react';
import { NoteAttachment } from '../types/note';

interface AudioAttachmentPlayerProps {
  attachment: NoteAttachment;
  compact?: boolean;
  onDownload?: () => void;
  onRemove?: () => void;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const AudioAttachmentPlayer: React.FC<AudioAttachmentPlayerProps> = ({
  attachment,
  compact = false,
  onDownload,
  onRemove,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(attachment.duration || 0);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  const togglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    const next = Number(e.target.value);
    if (audio && Number.isFinite(next)) {
      audio.currentTime = next;
      setCurrentTime(next);
    }
  };

  const maxDuration = duration > 0 ? duration : attachment.duration || 1;
  const progressPct = Math.min(100, Math.max(0, (currentTime / maxDuration) * 100));

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`flex items-center gap-2.5 rounded-xl border border-[#00F0FF]/25 bg-[#060B10] ${
        compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
      }`}
    >
      <audio
        ref={audioRef}
        src={attachment.dataUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
          }
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onPause={() => setPlaying(false)}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Metti in pausa nota vocale' : 'Riproduci nota vocale'}
        className={`shrink-0 rounded-full inline-flex items-center justify-center transition-colors ${
          compact ? 'h-8 w-8' : 'h-9 w-9'
        } ${
          playing
            ? 'bg-[#FF8A4C] text-black'
            : 'bg-[#00F0FF]/18 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-black'
        }`}
      >
        {playing ? (
          <Pause className="w-3.5 h-3.5 fill-current" />
        ) : (
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
        )}
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#C8F4F8] truncate">
            <Volume2 className="w-3 h-3 text-[#FF8A4C] shrink-0" />
            <span className="truncate">{attachment.name || 'Nota vocale'}</span>
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[#00F0FF] shrink-0">
            {formatDuration(currentTime)} / {formatDuration(duration || attachment.duration || 0)}
          </span>
        </div>

        <div className="relative h-2 flex items-center">
          <div className="w-full h-1 rounded-full bg-[#192836] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#00F0FF] to-[#FF8A4C] rounded-full transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={maxDuration}
            step={0.1}
            value={Math.min(currentTime, maxDuration)}
            onChange={handleSeek}
            onClick={(e) => e.stopPropagation()}
            aria-label="Avanzamento registrazione vocale"
            className="absolute inset-0 w-full opacity-0 cursor-pointer"
          />
        </div>
      </div>

      {(onDownload || onRemove) && (
        <div className="flex items-center gap-1 shrink-0">
          {onDownload && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDownload();
              }}
              title="Scarica audio"
              aria-label="Scarica registrazione vocale"
              className="h-8 w-8 rounded-lg text-[#00F0FF] hover:bg-white/5 inline-flex items-center justify-center"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              title="Rimuovi audio"
              aria-label="Rimuovi registrazione vocale"
              className="h-8 w-8 rounded-lg text-[#FF8A4C] hover:bg-[#FF8A4C]/12 inline-flex items-center justify-center"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
