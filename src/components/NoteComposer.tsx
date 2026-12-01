import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckSquare,
  Image as ImageIcon,
  Lock,
  Palette,
  PenTool,
  Pin,
  Plus,
  Square,
  Tag,
  Type,
  Unlock,
  X,
} from 'lucide-react';
import { NOTE_COLORS, NOTE_COLOR_LIST } from '../constants/theme';
import { ChecklistItem, NoteAttachment, NoteColorKey } from '../types/note';
import { compressImageFile, formatReminder, generateId } from '../utils/storage';
import { AudioAttachmentPlayer } from './AudioAttachmentPlayer';
import { RecordedAudioPayload, VoiceRecorderButton } from './VoiceRecorderButton';

interface NoteComposerProps {
  labels: string[];
  defaultLabel?: string;
  forceExpandSignal: number;
  onCreateNote: (draft: {
    title: string;
    content: string;
    isChecklist: boolean;
    checklist: ChecklistItem[];
    color: NoteColorKey;
    pinned: boolean;
    labels: string[];
    reminder?: string;
    attachments: NoteAttachment[];
    locked: boolean;
  }) => void;
  onOpenDrawing: (callback: (dataUrl: string) => void) => void;
  onShowToast: (msg: string) => void;
}

export const NoteComposer: React.FC<NoteComposerProps> = ({
  labels,
  defaultLabel,
  forceExpandSignal,
  onCreateNote,
  onOpenDrawing,
  onShowToast,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isChecklist, setIsChecklist] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newCheckItem, setNewCheckItem] = useState('');
  const [color, setColor] = useState<NoteColorKey>('obsidian');
  const [pinned, setPinned] = useState(false);
  const [selectedLabels, setSelectedLabels] = useState<string[]>(
    defaultLabel ? [defaultLabel] : []
  );
  const [reminder, setReminder] = useState<string | undefined>(undefined);
  const [attachments, setAttachments] = useState<NoteAttachment[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [locked, setLocked] = useState(false);

  const [activePopover, setActivePopover] = useState<'color' | 'labels' | 'reminder' | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (defaultLabel) {
      setSelectedLabels((prev) => (prev.includes(defaultLabel) ? prev : [defaultLabel]));
    }
  }, [defaultLabel]);

  useEffect(() => {
    if (forceExpandSignal > 0) {
      setExpanded(true);
      setTimeout(() => {
        containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        titleInputRef.current?.focus();
      }, 40);
    }
  }, [forceExpandSignal]);

  const resetDraft = () => {
    setTitle('');
    setContent('');
    setIsChecklist(false);
    setChecklist([]);
    setNewCheckItem('');
    setColor('obsidian');
    setPinned(false);
    setSelectedLabels(defaultLabel ? [defaultLabel] : []);
    setReminder(undefined);
    setAttachments([]);
    setLocked(false);
    setActivePopover(null);
    setExpanded(false);
  };

  const commitNote = () => {
    const finalChecklist = [...checklist];
    if (newCheckItem.trim()) {
      finalChecklist.push({
        id: generateId('chk'),
        text: newCheckItem.trim(),
        checked: false,
      });
    }

    const hasContent =
      title.trim().length > 0 ||
      content.trim().length > 0 ||
      finalChecklist.length > 0 ||
      attachments.length > 0;

    if (hasContent) {
      onCreateNote({
        title: title.trim(),
        content: content.trim(),
        isChecklist,
        checklist: finalChecklist,
        color,
        pinned,
        labels: selectedLabels,
        reminder,
        attachments,
        locked,
      });
    }
    resetDraft();
  };

  useEffect(() => {
    if (!expanded) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (uploadingImages || recordingAudio) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        const modalOpen = document.querySelector('[data-modal-open="true"]');
        if (modalOpen) return;
        commitNote();
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  });

  const handleAddCheckItem = () => {
    const trimmed = newCheckItem.trim();
    if (!trimmed) return;
    setChecklist((prev) => [...prev, { id: generateId('chk'), text: trimmed, checked: false }]);
    setNewCheckItem('');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const files = inputEl.files;
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    setExpanded(true);
    setUploadingImages(true);

    let addedCount = 0;
    let failedCount = 0;

    try {
      for (const file of fileArray) {
        try {
          const fileName = file.name || `immagine-${Date.now()}.jpg`;
          const dataUrl = await compressImageFile(file);
          setAttachments((prev) => [
            ...prev,
            { id: generateId('img'), type: 'image', dataUrl, name: fileName },
          ]);
          addedCount++;
        } catch {
          failedCount++;
        }
      }
      if (failedCount > 0) {
        onShowToast(
          addedCount > 0
            ? `${addedCount} immagini caricate, ${failedCount} non supportate`
            : 'Impossibile caricare l’immagine selezionata'
        );
      } else if (addedCount > 0) {
        onShowToast(addedCount === 1 ? 'Immagine aggiunta alla nota' : `${addedCount} immagini aggiunte`);
      }
    } finally {
      setUploadingImages(false);
      inputEl.value = '';
    }
  };

  const setQuickReminder = (hoursAhead: number, fixedHour?: number) => {
    const d = new Date();
    if (fixedHour !== undefined) {
      d.setDate(d.getDate() + (hoursAhead >= 24 ? Math.floor(hoursAhead / 24) : 0));
      d.setHours(fixedHour, 0, 0, 0);
    } else {
      d.setTime(d.getTime() + hoursAhead * 3600 * 1000);
      d.setMinutes(0, 0, 0);
    }
    setReminder(d.toISOString());
    setActivePopover(null);
  };

  const handleAudioRecorded = (audio: RecordedAudioPayload) => {
    setExpanded(true);
    setAttachments((prev) => [
      ...prev,
      {
        id: generateId('aud'),
        type: 'audio',
        dataUrl: audio.dataUrl,
        name: audio.name,
        duration: audio.duration,
      },
    ]);
    onShowToast('Nota vocale aggiunta');
  };

  const theme = NOTE_COLORS[color];
  const formattedReminder = formatReminder(reminder);
  const visualAttachments = attachments.filter((a) => a.type !== 'audio');
  const audioAttachments = attachments.filter((a) => a.type === 'audio');

  return (
    <div ref={containerRef} className="w-full max-w-2xl mx-auto mb-6 sm:mb-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleImageUpload}
      />

      <div
        className="rounded-2xl transition-colors duration-150"
        style={{
          backgroundColor: expanded ? theme.bg : '#0A0D12',
          border: `1px solid ${expanded ? theme.hoverBorder : '#1C2A35'}`,
        }}
      >
        {!expanded ? (
          <div className="flex items-center justify-between gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2">
            <button
              type="button"
              onClick={() => {
                setExpanded(true);
                setTimeout(() => titleInputRef.current?.focus(), 30);
              }}
              className="flex-1 min-h-[44px] text-left text-sm text-[#89C8D4] hover:text-[#ECFEFF] transition-colors truncate"
            >
              Scrivi una nota…
            </button>

            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <button
                type="button"
                title="Nuova lista"
                aria-label="Crea nuova lista"
                onClick={() => {
                  setIsChecklist(true);
                  setExpanded(true);
                }}
                className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10 inline-flex items-center justify-center transition-colors"
              >
                <CheckSquare className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                title="Nuovo disegno"
                aria-label="Crea disegno a mano libera"
                onClick={() => {
                  setExpanded(true);
                  onOpenDrawing((dataUrl) => {
                    setAttachments((prev) => [
                      ...prev,
                      { id: generateId('drw'), type: 'drawing', dataUrl },
                    ]);
                  });
                }}
                className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#FF8A4C] hover:text-[#00F0FF] hover:bg-white/5 active:bg-white/10 inline-flex items-center justify-center transition-colors"
              >
                <PenTool className="w-[18px] h-[18px]" />
              </button>

              <VoiceRecorderButton
                onTranscript={(txt) => {
                  setContent((prev) => (prev ? `${prev} ${txt}` : txt));
                }}
                onAudioRecorded={handleAudioRecorded}
              />

              <button
                type="button"
                title="Allega immagine"
                aria-label="Allega immagine"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10 inline-flex items-center justify-center transition-colors"
              >
                <ImageIcon className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3.5 sm:p-4 space-y-3">
            {/* Attached images/drawings preview */}
            {(visualAttachments.length > 0 || uploadingImages) && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {visualAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative group rounded-xl overflow-hidden border border-[#00F0FF]/25 bg-[#05080C]"
                  >
                    <img
                      src={att.dataUrl}
                      alt={att.type === 'drawing' ? 'Disegno allegato' : 'Immagine allegata'}
                      className="w-full h-32 object-cover block bg-[#05080C]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                      }
                      aria-label="Rimuovi allegato"
                      className="absolute top-1.5 right-1.5 h-8 w-8 rounded-lg bg-black/80 text-[#FF8A4C] sm:opacity-0 sm:group-hover:opacity-100 inline-flex items-center justify-center transition-opacity"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {uploadingImages && (
                  <div className="h-32 rounded-xl border border-dashed border-[#00F0FF]/45 bg-[#050A0F] flex flex-col items-center justify-center gap-1.5 text-xs text-[#00F0FF]">
                    <span className="w-5 h-5 rounded-full border-2 border-[#00F0FF] border-t-transparent animate-spin" />
                    <span>Caricamento…</span>
                  </div>
                )}
              </div>
            )}

            {/* Recorded audio clips */}
            {audioAttachments.length > 0 && (
              <div className="space-y-2">
                {audioAttachments.map((att) => (
                  <AudioAttachmentPlayer
                    key={att.id}
                    attachment={att}
                    compact
                    onRemove={() =>
                      setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                    }
                  />
                ))}
              </div>
            )}

            {/* Title row + Pin */}
            <div className="flex items-center gap-2">
              <input
                ref={titleInputRef}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Titolo"
                className="flex-1 bg-transparent font-display text-base font-semibold text-[#33F3FF] placeholder:text-[#608F9C] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setPinned((p) => !p)}
                title={pinned ? 'Rimuovi da in evidenza' : 'Fissa in alto'}
                aria-label={pinned ? 'Rimuovi da in evidenza' : 'Fissa in alto'}
                className={`min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl inline-flex items-center justify-center transition-colors ${
                  pinned
                    ? 'text-[#FF8A4C] bg-[#FF8A4C]/18'
                    : 'text-[#6DB0BC] hover:text-[#FF8A4C] hover:bg-white/5'
                }`}
              >
                <Pin className={`w-4 h-4 ${pinned ? 'fill-[#FF8A4C]' : ''}`} />
              </button>
            </div>

            {/* Body: Checklist OR Markdown Textarea */}
            {isChecklist ? (
              <div className="space-y-2">
                {checklist.map((item) => (
                  <div key={item.id} className="flex items-center gap-2.5 group">
                    <button
                      type="button"
                      onClick={() =>
                        setChecklist((prev) =>
                          prev.map((c) =>
                            c.id === item.id ? { ...c, checked: !c.checked } : c
                          )
                        )
                      }
                      className="p-1 -ml-1 text-[#00F0FF] hover:text-[#FF8A4C] shrink-0"
                    >
                      {item.checked ? (
                        <CheckSquare className="w-4 h-4 text-[#FF8A4C]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="text"
                      value={item.text}
                      onChange={(e) =>
                        setChecklist((prev) =>
                          prev.map((c) =>
                            c.id === item.id ? { ...c, text: e.target.value } : c
                          )
                        )
                      }
                      className={`flex-1 bg-transparent text-sm focus:outline-none ${
                        item.checked ? 'line-through text-[#6D8F99]' : 'text-[#ECFEFF]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setChecklist((prev) => prev.filter((c) => c.id !== item.id))
                      }
                      aria-label="Rimuovi voce"
                      className="sm:opacity-0 sm:group-hover:opacity-100 text-[#92B0BA] hover:text-[#FF8A4C] p-1.5"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                <div className="flex items-center gap-2.5 pt-1">
                  <Plus className="w-4 h-4 text-[#FF8A4C] shrink-0" />
                  <input
                    type="text"
                    value={newCheckItem}
                    onChange={(e) => setNewCheckItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCheckItem();
                      }
                    }}
                    placeholder="Aggiungi voce elenco e premi Invio…"
                    className="flex-1 bg-transparent text-sm text-[#ECFEFF] placeholder:text-[#608F9C] focus:outline-none"
                  />
                  {newCheckItem.trim() && (
                    <button
                      type="button"
                      onClick={handleAddCheckItem}
                      className="text-xs font-semibold text-[#00F0FF] hover:underline px-2 py-1"
                    >
                      Aggiungi
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Scrivi una nota… Supporta Markdown (**grassetto**, *corsivo*, - liste, `codice`)"
                className="w-full bg-transparent text-sm leading-relaxed text-[#E6FDFF] placeholder:text-[#608F9C] resize-none focus:outline-none"
              />
            )}

            {/* Quiet unboxed metadata line */}
            {(formattedReminder || selectedLabels.length > 0 || locked) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs pt-1">
                {formattedReminder && (
                  <span className="inline-flex items-center gap-1.5 text-[#FF8A4C] font-medium">
                    <Bell className="w-3.5 h-3.5" />
                    <span className="tabular-nums">{formattedReminder.text}</span>
                    <button
                      type="button"
                      onClick={() => setReminder(undefined)}
                      aria-label="Rimuovi promemoria"
                      className="hover:text-[#ECFEFF] p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
                {selectedLabels.map((lbl) => (
                  <span key={lbl} className="inline-flex items-center gap-1 text-[#00F0FF] font-medium">
                    <span>#{lbl}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedLabels((prev) => prev.filter((item) => item !== lbl))
                      }
                      aria-label={`Rimuovi etichetta ${lbl}`}
                      className="hover:text-[#FF8A4C] p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
                {locked && (
                  <span className="inline-flex items-center gap-1 text-[#FF8A4C] font-medium">
                    <Lock className="w-3 h-3" />
                    Protetta da PIN
                  </span>
                )}
              </div>
            )}

            {/* Action toolbar */}
            <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2.5 border-t border-white/[0.08]">
              <div className="flex flex-wrap items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setIsChecklist((v) => !v)}
                  title={isChecklist ? 'Passa a testo Markdown' : 'Passa a lista'}
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center transition-colors"
                >
                  {isChecklist ? <Type className="w-4 h-4" /> : <CheckSquare className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'color' ? null : 'color'))}
                  title="Colore nota"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center transition-colors"
                >
                  <Palette className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'reminder' ? null : 'reminder'))}
                  title="Imposta promemoria"
                  className={`min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl inline-flex items-center justify-center transition-colors ${
                    reminder
                      ? 'text-[#FF8A4C] bg-[#FF8A4C]/18'
                      : 'text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'labels' ? null : 'labels'))}
                  title="Aggiungi etichetta"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center transition-colors"
                >
                  <Tag className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onOpenDrawing((dataUrl) => {
                      setAttachments((prev) => [
                        ...prev,
                        { id: generateId('drw'), type: 'drawing', dataUrl },
                      ]);
                    })
                  }
                  title="Aggiungi disegno"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#FF8A4C] hover:text-[#00F0FF] hover:bg-white/5 inline-flex items-center justify-center transition-colors"
                >
                  <PenTool className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Allega immagine"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center transition-colors"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>

                <VoiceRecorderButton
                  onTranscript={(txt) => {
                    if (isChecklist) {
                      setChecklist((prev) => [
                        ...prev,
                        { id: generateId('chk'), text: txt, checked: false },
                      ]);
                    } else {
                      setContent((prev) => (prev ? `${prev} ${txt}` : txt));
                    }
                  }}
                  onAudioRecorded={handleAudioRecorded}
                  onRecordingStateChange={setRecordingAudio}
                />

                <button
                  type="button"
                  onClick={() => setLocked((l) => !l)}
                  title={locked ? 'Rimuovi protezione PIN' : 'Proteggi con PIN'}
                  className={`min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl inline-flex items-center justify-center transition-colors ${
                    locked
                      ? 'text-[#FF8A4C] bg-[#FF8A4C]/18'
                      : 'text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5'
                  }`}
                >
                  {locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={resetDraft}
                  className="min-h-[42px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl text-xs font-medium text-[#8AC4CF] hover:text-[#ECFEFF] hover:bg-white/5 transition-colors"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={commitNote}
                  className="min-h-[42px] sm:min-h-0 sm:h-9 px-4 rounded-xl text-xs font-bold bg-[#00F0FF] text-black hover:bg-[#57F6FF] transition-colors whitespace-nowrap"
                >
                  Salva nota
                </button>
              </div>

              {/* Mobile-safe Popovers */}
              {activePopover === 'color' && (
                <div className="absolute left-0 right-0 sm:right-auto top-full mt-2 z-30 p-2.5 rounded-2xl bg-[#07090D] border border-[#00F0FF]/35 shadow-2xl flex flex-wrap items-center justify-between sm:justify-start gap-2">
                  {NOTE_COLOR_LIST.map((swatch) => (
                    <button
                      key={swatch.key}
                      type="button"
                      title={swatch.label}
                      onClick={() => {
                        setColor(swatch.key);
                        setActivePopover(null);
                      }}
                      className={`w-8 h-8 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center transition-transform hover:scale-110 ${
                        color === swatch.key
                          ? 'border-[#00F0FF] ring-2 ring-[#00F0FF]/55'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: swatch.swatch }}
                    >
                      {color === swatch.key && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                    </button>
                  ))}
                </div>
              )}

              {activePopover === 'labels' && (
                <div className="absolute left-0 right-0 sm:left-12 sm:right-auto sm:w-56 top-full mt-2 z-30 p-2.5 rounded-2xl bg-[#07090D] border border-[#00F0FF]/35 shadow-2xl space-y-1">
                  <p className="px-2 py-1 text-xs font-semibold text-[#00F0FF]">Etichette</p>
                  {labels.map((lbl) => {
                    const active = selectedLabels.includes(lbl);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() =>
                          setSelectedLabels((prev) =>
                            active ? prev.filter((x) => x !== lbl) : [...prev, lbl]
                          )
                        }
                        className="w-full flex items-center justify-between px-2.5 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl text-xs text-[#E3FDFF] hover:bg-white/5"
                      >
                        <span className="truncate">{lbl}</span>
                        {active && <Check className="w-4 h-4 text-[#FF8A4C]" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {activePopover === 'reminder' && (
                <div className="absolute left-0 right-0 sm:left-8 sm:right-auto sm:w-64 top-full mt-2 z-30 p-3 rounded-2xl bg-[#07090D] border border-[#FF8A4C]/45 shadow-2xl space-y-2">
                  <p className="text-xs font-semibold text-[#FF8A4C]">Promemoria rapido</p>
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setQuickReminder(3)}
                      className="w-full text-left px-2.5 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl text-xs text-[#E3FDFF] hover:bg-white/5"
                    >
                      Tra 3 ore
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickReminder(24, 9)}
                      className="w-full text-left px-2.5 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl text-xs text-[#E3FDFF] hover:bg-white/5"
                    >
                      Domani mattina · 09:00
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickReminder(24 * 7, 9)}
                      className="w-full text-left px-2.5 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl text-xs text-[#E3FDFF] hover:bg-white/5"
                    >
                      Prossima settimana · 09:00
                    </button>
                  </div>
                  <div className="pt-2 border-t border-[#1D2936]">
                    <label className="block text-[11px] text-[#7EC7D4] mb-1">
                      Data e ora personalizzate
                    </label>
                    <input
                      type="datetime-local"
                      onChange={(e) => {
                        if (e.target.value) {
                          setReminder(new Date(e.target.value).toISOString());
                          setActivePopover(null);
                        }
                      }}
                      className="w-full h-10 sm:h-8 rounded-xl bg-black border border-[#243747] px-2 text-xs text-[#ECFEFF] focus:outline-none focus:border-[#00F0FF]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
