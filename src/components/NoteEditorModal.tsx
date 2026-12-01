import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Bell,
  Bold,
  Check,
  CheckSquare,
  Code,
  Copy,
  Download,
  Eye,
  Heading,
  Image as ImageIcon,
  Italic,
  List,
  Lock,
  Palette,
  PenTool,
  Pin,
  Plus,
  Quote,
  RotateCcw,
  Square,
  Tag,
  Trash2,
  Type,
  Unlock,
  X,
} from 'lucide-react';
import { NOTE_COLORS, NOTE_COLOR_LIST } from '../constants/theme';
import { ChecklistItem, Note, NoteAttachment, NoteColorKey } from '../types/note';
import {
  compressImageFile,
  exportAttachmentImage,
  exportNoteAsMarkdown,
  formatRelativeDate,
  formatReminder,
  generateId,
} from '../utils/storage';
import { AudioAttachmentPlayer } from './AudioAttachmentPlayer';
import { MarkdownView } from './MarkdownView';
import { VoiceRecorderButton } from './VoiceRecorderButton';

interface NoteEditorModalProps {
  note: Note | null;
  labels: string[];
  onClose: () => void;
  onUpdate: (updated: Note) => void;
  onAddAttachments: (noteId: string, newAttachments: NoteAttachment[]) => void;
  onAddLabel: (label: string) => void;
  onArchive: (id: string) => void;
  onDuplicate: (id: string) => void;
  onTrash: (id: string) => void;
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onOpenDrawing: (callback: (dataUrl: string) => void) => void;
  onShowToast: (msg: string) => void;
}

export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({
  note,
  labels,
  onClose,
  onUpdate,
  onAddAttachments,
  onAddLabel,
  onArchive,
  onDuplicate,
  onTrash,
  onRestore,
  onDeleteForever,
  onOpenDrawing,
  onShowToast,
}) => {
  const [previewMode, setPreviewMode] = useState(false);
  const [newCheckItem, setNewCheckItem] = useState('');
  const [newLabelName, setNewLabelName] = useState('');
  const [activePopover, setActivePopover] = useState<'color' | 'labels' | 'reminder' | null>(null);
  const [copied, setCopied] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPreviewMode(false);
    setActivePopover(null);
    setNewCheckItem('');
    setCopied(false);
    setLightboxUrl(null);
  }, [note?.id]);

  if (!note) return null;

  const theme = NOTE_COLORS[note.color] || NOTE_COLORS.obsidian;
  const reminderInfo = formatReminder(note.reminder);
  const visualAttachments = note.attachments.filter((a) => a.type !== 'audio');
  const audioAttachments = note.attachments.filter((a) => a.type === 'audio');

  const patch = (changes: Partial<Note>) => {
    onUpdate({
      ...note,
      ...changes,
      updatedAt: Date.now(),
    });
  };

  const toggleMode = () => {
    if (note.isChecklist) {
      const text = note.checklist.map((i) => i.text).join('\n');
      patch({ isChecklist: false, content: text });
    } else {
      const lines = note.content
        .split('\n')
        .map((l) => l.replace(/^[-*•]\s*/, '').trim())
        .filter(Boolean);
      const items: ChecklistItem[] = lines.map((text) => ({
        id: generateId('chk'),
        text,
        checked: false,
      }));
      patch({ isChecklist: true, checklist: items });
    }
  };

  const insertMarkdown = (prefix: string, suffix = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = note.content.slice(start, end) || 'testo';
    const next =
      note.content.slice(0, start) + prefix + selected + suffix + note.content.slice(end);
    patch({ content: next });
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 10);
  };

  const handleAddCheckItem = () => {
    const trimmed = newCheckItem.trim();
    if (!trimmed) return;
    patch({
      checklist: [...note.checklist, { id: generateId('chk'), text: trimmed, checked: false }],
    });
    setNewCheckItem('');
  };

  const moveCheckItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= note.checklist.length) return;
    const next = [...note.checklist];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    patch({ checklist: next });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const files = inputEl.files;
    if (!files || files.length === 0) return;

    const targetNoteId = note.id;
    const fileArray = Array.from(files);
    setUploadingImages(true);

    const created: NoteAttachment[] = [];
    let failedCount = 0;

    try {
      for (const file of fileArray) {
        try {
          const fileName = file.name || `immagine-${Date.now()}.jpg`;
          const dataUrl = await compressImageFile(file);
          created.push({ id: generateId('img'), type: 'image', dataUrl, name: fileName });
        } catch {
          failedCount++;
        }
      }

      if (created.length > 0) {
        onAddAttachments(targetNoteId, created);
        scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }

      if (failedCount > 0) {
        onShowToast(
          created.length > 0
            ? `${created.length} immagini caricate, ${failedCount} non supportate`
            : 'Impossibile caricare l’immagine selezionata'
        );
      } else if (created.length > 0) {
        onShowToast(created.length === 1 ? 'Immagine aggiunta' : `${created.length} immagini aggiunte`);
      }
    } finally {
      setUploadingImages(false);
      inputEl.value = '';
    }
  };

  const handleCopyContent = async () => {
    const text = note.isChecklist
      ? `${note.title ? note.title + '\n\n' : ''}${note.checklist
          .map((i) => `${i.checked ? '[x]' : '[ ]'} ${i.text}`)
          .join('\n')}`
      : `${note.title ? note.title + '\n\n' : ''}${note.content}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onShowToast('Contenuto copiato negli appunti');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onShowToast('Impossibile copiare negli appunti');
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
    patch({ reminder: d.toISOString() });
    setActivePopover(null);
  };

  const wordCount = note.isChecklist
    ? note.checklist.length
    : note.content.trim()
      ? note.content.trim().split(/\s+/).length
      : 0;

  return (
    <div
      data-modal-open="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-6"
      onClick={onClose}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleImageUpload}
      />

      <div
        className="w-full sm:max-w-2xl h-[92dvh] sm:h-auto sm:max-h-[90vh] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        style={{
          backgroundColor: theme.bg,
          border: `1px solid ${theme.hoverBorder}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-[#00F0FF]/40" />
        </div>

        {/* Scrollable body */}
        <div ref={scrollBodyRef} className="flex-1 overflow-y-auto">
          {/* Visual Attachments strip */}
          {(visualAttachments.length > 0 || uploadingImages) && (
            <div className="p-4 pb-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visualAttachments.map((att) => (
                <div
                  key={att.id}
                  className="relative group rounded-xl overflow-hidden border border-[#00F0FF]/25 bg-[#05080C]"
                >
                  <img
                    src={att.dataUrl}
                    alt={att.type === 'drawing' ? 'Disegno' : 'Immagine allegata'}
                    onClick={() => setLightboxUrl(att.dataUrl)}
                    className={`w-full object-contain bg-[#05080C] block cursor-zoom-in ${
                      att.type === 'drawing' ? 'h-72 sm:h-80' : 'h-48 sm:h-52'
                    }`}
                  />
                  <div className="absolute top-2 right-2 flex items-center gap-1.5 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={async (ev) => {
                        ev.stopPropagation();
                        const outcome = await exportAttachmentImage(att);
                        if (outcome === 'shared') {
                          onShowToast('File pronto per salvataggio o condivisione');
                        } else if (outcome === 'saved-documents') {
                          onShowToast('Immagine salvata in Documenti/RayDNotes');
                        } else if (outcome === 'downloaded') {
                          onShowToast('Immagine scaricata');
                        } else if (outcome === 'error') {
                          onShowToast('Errore durante il salvataggio dell’immagine');
                        }
                      }}
                      aria-label="Scarica allegato"
                      title="Scarica allegato"
                      className="h-9 w-9 rounded-xl bg-black/85 text-[#00F0FF] inline-flex items-center justify-center"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    {!note.trashed && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          patch({
                            attachments: note.attachments.filter((item) => item.id !== att.id),
                          });
                        }}
                        aria-label="Rimuovi allegato"
                        title="Rimuovi allegato"
                        className="h-9 w-9 rounded-xl bg-black/85 text-[#FF8A4C] inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {uploadingImages && (
                <div className="h-48 sm:h-52 rounded-xl border border-dashed border-[#00F0FF]/45 bg-[#050A0F] flex flex-col items-center justify-center gap-2 text-xs text-[#00F0FF]">
                  <span className="w-6 h-6 rounded-full border-2 border-[#00F0FF] border-t-transparent animate-spin" />
                  <span>Caricamento immagine…</span>
                </div>
              )}
            </div>
          )}

          {/* Audio Attachments list */}
          {audioAttachments.length > 0 && (
            <div className="px-4 pt-4 space-y-2">
              {audioAttachments.map((att) => (
                <AudioAttachmentPlayer
                  key={att.id}
                  attachment={att}
                  onDownload={async () => {
                    const outcome = await exportAttachmentImage(att);
                    if (outcome === 'shared') {
                      onShowToast('Audio pronto per salvataggio o condivisione');
                    } else if (outcome === 'saved-documents') {
                      onShowToast('Audio salvato in Documenti/RayDNotes');
                    } else if (outcome === 'downloaded') {
                      onShowToast('Registrazione vocale scaricata');
                    } else if (outcome === 'error') {
                      onShowToast('Errore durante il salvataggio dell’audio');
                    }
                  }}
                  onRemove={
                    !note.trashed
                      ? () =>
                          patch({
                            attachments: note.attachments.filter((item) => item.id !== att.id),
                          })
                      : undefined
                  }
                />
              ))}
            </div>
          )}

          <div className="p-4 sm:p-5 space-y-4">
            {/* Title + Pin + Close */}
            <div className="flex items-start gap-1.5 sm:gap-2">
              <input
                type="text"
                disabled={note.trashed}
                value={note.title}
                onChange={(e) => patch({ title: e.target.value })}
                placeholder="Titolo della nota"
                className="flex-1 bg-transparent font-display text-lg sm:text-xl font-bold text-[#2BF3FF] placeholder:text-[#5B8794] focus:outline-none disabled:opacity-75 pt-1"
              />
              {!note.trashed && (
                <button
                  type="button"
                  onClick={() => patch({ pinned: !note.pinned })}
                  title={note.pinned ? 'Rimuovi da in evidenza' : 'Fissa in alto'}
                  className={`min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl inline-flex items-center justify-center transition-colors shrink-0 ${
                    note.pinned
                      ? 'text-[#FF8A4C] bg-[#FF8A4C]/18'
                      : 'text-[#7BB8C4] hover:text-[#FF8A4C] hover:bg-white/5'
                  }`}
                >
                  <Pin className={`w-4 h-4 ${note.pinned ? 'fill-[#FF8A4C]' : ''}`} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Chiudi editor"
                className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#7BB8C4] hover:text-[#ECFEFF] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            {/* Markdown formatting bar */}
            {!note.isChecklist && !note.trashed && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    disabled={previewMode}
                    onClick={() => insertMarkdown('**', '**')}
                    title="Grassetto"
                    className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 disabled:opacity-35 inline-flex items-center justify-center shrink-0"
                  >
                    <Bold className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={previewMode}
                    onClick={() => insertMarkdown('*', '*')}
                    title="Corsivo"
                    className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 disabled:opacity-35 inline-flex items-center justify-center shrink-0"
                  >
                    <Italic className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={previewMode}
                    onClick={() => insertMarkdown('### ')}
                    title="Titolo sezione"
                    className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 disabled:opacity-35 inline-flex items-center justify-center shrink-0"
                  >
                    <Heading className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={previewMode}
                    onClick={() => insertMarkdown('- ')}
                    title="Elenco puntato"
                    className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 disabled:opacity-35 inline-flex items-center justify-center shrink-0"
                  >
                    <List className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={previewMode}
                    onClick={() => insertMarkdown('`', '`')}
                    title="Codice inline"
                    className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 disabled:opacity-35 inline-flex items-center justify-center shrink-0"
                  >
                    <Code className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={previewMode}
                    onClick={() => insertMarkdown('> ')}
                    title="Citazione"
                    className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 disabled:opacity-35 inline-flex items-center justify-center shrink-0"
                  >
                    <Quote className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-xl bg-black/50 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setPreviewMode(false)}
                    className={`px-3 py-1.5 sm:py-1 rounded-lg text-xs font-semibold transition-colors ${
                      !previewMode
                        ? 'bg-[#00F0FF]/18 text-[#00F0FF]'
                        : 'text-[#84B3BF] hover:text-[#ECFEFF]'
                    }`}
                  >
                    Modifica
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode(true)}
                    className={`px-3 py-1.5 sm:py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                      previewMode
                        ? 'bg-[#FF8A4C]/22 text-[#FF8A4C]'
                        : 'text-[#84B3BF] hover:text-[#ECFEFF]'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    Anteprima
                  </button>
                </div>
              </div>
            )}

            {/* Main Content Area */}
            {note.isChecklist ? (
              <div className="space-y-2.5">
                {note.checklist.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2 group">
                    <button
                      type="button"
                      disabled={note.trashed}
                      onClick={() =>
                        patch({
                          checklist: note.checklist.map((c) =>
                            c.id === item.id ? { ...c, checked: !c.checked } : c
                          ),
                        })
                      }
                      className="p-1.5 -ml-1.5 text-[#00F0FF] hover:text-[#FF8A4C] shrink-0"
                    >
                      {item.checked ? (
                        <CheckSquare className="w-4 h-4 text-[#FF8A4C]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <input
                      type="text"
                      disabled={note.trashed}
                      value={item.text}
                      onChange={(e) =>
                        patch({
                          checklist: note.checklist.map((c) =>
                            c.id === item.id ? { ...c, text: e.target.value } : c
                          ),
                        })
                      }
                      className={`flex-1 bg-transparent text-[15px] focus:outline-none ${
                        item.checked ? 'line-through text-[#6E939E]' : 'text-[#ECFEFF]'
                      }`}
                    />

                    {!note.trashed && (
                      <div className="flex items-center gap-0.5 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => moveCheckItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Sposta su"
                          className="p-1.5 text-[#00F0FF]/80 hover:text-[#00F0FF] disabled:opacity-25"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCheckItem(idx, 1)}
                          disabled={idx === note.checklist.length - 1}
                          aria-label="Sposta giù"
                          className="p-1.5 text-[#00F0FF]/80 hover:text-[#00F0FF] disabled:opacity-25"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            patch({
                              checklist: note.checklist.filter((c) => c.id !== item.id),
                            })
                          }
                          aria-label="Elimina voce"
                          className="p-1.5 text-[#FF9B66] hover:text-[#FF7B3D]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {!note.trashed && (
                  <div className="flex items-center gap-2 pt-2.5 border-t border-white/[0.08]">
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
                      placeholder="Aggiungi nuova voce…"
                      className="flex-1 bg-transparent text-sm text-[#ECFEFF] placeholder:text-[#608F9C] focus:outline-none py-1"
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
                )}

                {!note.trashed && note.checklist.some((c) => c.checked) && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        patch({ checklist: note.checklist.filter((c) => !c.checked) })
                      }
                      className="text-xs font-medium text-[#FF8A4C] hover:underline py-1"
                    >
                      Rimuovi voci completate
                    </button>
                  </div>
                )}
              </div>
            ) : previewMode ? (
              <div className="min-h-[180px] py-1">
                {note.content.trim() ? (
                  <MarkdownView text={note.content} />
                ) : (
                  <p className="text-sm text-[#6E97A3]">Nessun contenuto da visualizzare.</p>
                )}
              </div>
            ) : (
              <textarea
                ref={textareaRef}
                disabled={note.trashed}
                rows={8}
                value={note.content}
                onChange={(e) => patch({ content: e.target.value })}
                placeholder="Scrivi qui la tua nota in testo o Markdown…"
                className="w-full bg-transparent text-[15px] leading-relaxed text-[#E6FDFF] placeholder:text-[#5F8B96] resize-y focus:outline-none min-h-[180px]"
              />
            )}

            {/* Metadata summary line */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.08] text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {reminderInfo && (
                  <span className="inline-flex items-center gap-1.5 text-[#FF8A4C] font-medium">
                    <Bell className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      {reminderInfo.isPast
                        ? `Scaduto · ${reminderInfo.text}`
                        : reminderInfo.text}
                    </span>
                    {!note.trashed && (
                      <button
                        type="button"
                        onClick={() => patch({ reminder: undefined })}
                        aria-label="Rimuovi promemoria"
                        className="hover:text-[#ECFEFF] p-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </span>
                )}

                {note.labels.map((lbl) => (
                  <span key={lbl} className="inline-flex items-center gap-1 text-[#00F0FF] font-medium">
                    <span>#{lbl}</span>
                    {!note.trashed && (
                      <button
                        type="button"
                        onClick={() =>
                          patch({ labels: note.labels.filter((item) => item !== lbl) })
                        }
                        aria-label={`Rimuovi etichetta ${lbl}`}
                        className="hover:text-[#FF8A4C] p-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </span>
                ))}

                {note.locked && (
                  <span className="inline-flex items-center gap-1 text-[#FF8A4C] font-medium">
                    <Lock className="w-3 h-3" />
                    Protetta da PIN
                  </span>
                )}
              </div>

              <span className="font-mono text-[11px] tabular-nums text-[#729CA8]">
                {note.isChecklist ? `${wordCount} voci` : `${wordCount} parole`} ·{' '}
                {formatRelativeDate(note.updatedAt)}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom action toolbar */}
        <div className="relative px-3 sm:px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/[0.1] bg-black/55 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          {note.trashed ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <span className="text-xs text-[#FF8A4C]">
                Nota nel cestino · Ripristinala per modificarla
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRestore(note.id);
                    onClose();
                  }}
                  className="min-h-[42px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl text-xs font-bold bg-[#00F0FF] text-black hover:bg-[#57F6FF] inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Ripristina
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteForever(note.id);
                    onClose();
                  }}
                  className="min-h-[42px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl text-xs font-semibold text-[#FF8A4C] hover:bg-[#FF8A4C]/15 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Elimina
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
                <button
                  type="button"
                  onClick={toggleMode}
                  title={note.isChecklist ? 'Converti in nota di testo' : 'Converti in lista'}
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  {note.isChecklist ? (
                    <Type className="w-4 h-4" />
                  ) : (
                    <CheckSquare className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'color' ? null : 'color'))}
                  title="Colore nota"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  <Palette className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActivePopover((p) => (p === 'reminder' ? null : 'reminder'))
                  }
                  title="Promemoria"
                  className={`min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                    note.reminder
                      ? 'text-[#FF8A4C] bg-[#FF8A4C]/18'
                      : 'text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'labels' ? null : 'labels'))}
                  title="Etichette"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  <Tag className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const targetNoteId = note.id;
                    onOpenDrawing((dataUrl) => {
                      onAddAttachments(targetNoteId, [
                        { id: generateId('drw'), type: 'drawing', dataUrl },
                      ]);
                    });
                  }}
                  title="Aggiungi disegno"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#FF8A4C] hover:text-[#00F0FF] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  <PenTool className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Allega immagine"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>

                <div className="shrink-0">
                  <VoiceRecorderButton
                    onTranscript={(txt) => {
                      if (note.isChecklist) {
                        patch({
                          checklist: [
                            ...note.checklist,
                            { id: generateId('chk'), text: txt, checked: false },
                          ],
                        });
                      } else {
                        patch({ content: note.content ? `${note.content} ${txt}` : txt });
                      }
                    }}
                    onAudioRecorded={(audio) => {
                      onAddAttachments(note.id, [
                        {
                          id: generateId('aud'),
                          type: 'audio',
                          dataUrl: audio.dataUrl,
                          name: audio.name,
                          duration: audio.duration,
                        },
                      ]);
                      scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                      onShowToast('Nota vocale salvata nella nota');
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    patch({ locked: !note.locked });
                    onShowToast(
                      !note.locked
                        ? 'Nota protetta con PIN'
                        : 'Protezione PIN rimossa dalla nota'
                    );
                  }}
                  title={note.locked ? 'Rimuovi blocco PIN' : 'Proteggi con PIN'}
                  className={`min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                    note.locked
                      ? 'text-[#FF8A4C] bg-[#FF8A4C]/18'
                      : 'text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5'
                  }`}
                >
                  {note.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleCopyContent}
                  title="Copia testo"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-[#FF8A4C]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const outcome = await exportNoteAsMarkdown(note);
                    if (outcome === 'shared') {
                      onShowToast('File Markdown pronto per salvataggio o condivisione');
                    } else if (outcome === 'saved-documents') {
                      onShowToast('Nota salvata in Documenti/RayDNotes (.md)');
                    } else if (outcome === 'downloaded') {
                      onShowToast('Nota esportata in Markdown (.md)');
                    } else if (outcome === 'error') {
                      onShowToast('Errore durante l’esportazione Markdown');
                    }
                  }}
                  title="Esporta Markdown (.md)"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  <Download className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onDuplicate(note.id);
                    onClose();
                  }}
                  title="Duplica nota"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onArchive(note.id);
                    onClose();
                  }}
                  title={note.archived ? 'Ripristina da archivio' : 'Archivia'}
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center shrink-0"
                >
                  {note.archived ? (
                    <ArchiveRestore className="w-4 h-4" />
                  ) : (
                    <Archive className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onTrash(note.id);
                    onClose();
                  }}
                  title="Sposta nel cestino"
                  className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#FF9B66] hover:text-[#FF7B3D] hover:bg-[#FF8A4C]/12 inline-flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 sm:h-9 px-5 rounded-xl text-sm sm:text-xs font-bold bg-[#FF8A4C] text-black hover:bg-[#FFA370] transition-colors whitespace-nowrap shrink-0"
              >
                Chiudi
              </button>

              {/* Mobile-safe Editor Popovers */}
              {activePopover === 'color' && (
                <div className="absolute left-3 right-3 sm:left-4 sm:right-auto bottom-full mb-2 z-40 p-2.5 rounded-2xl bg-[#07090D] border border-[#00F0FF]/40 shadow-2xl flex flex-wrap items-center justify-between sm:justify-start gap-2">
                  {NOTE_COLOR_LIST.map((swatch) => (
                    <button
                      key={swatch.key}
                      type="button"
                      title={swatch.label}
                      onClick={() => {
                        patch({ color: swatch.key as NoteColorKey });
                        setActivePopover(null);
                      }}
                      className={`w-8 h-8 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center transition-transform hover:scale-110 ${
                        note.color === swatch.key
                          ? 'border-[#00F0FF] ring-2 ring-[#00F0FF]/55'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: swatch.swatch }}
                    >
                      {note.color === swatch.key && (
                        <Check className="w-3.5 h-3.5 text-white drop-shadow" />
                      )}
                    </button>
                  ))}
                </div>
              )}

              {activePopover === 'labels' && (
                <div className="absolute left-3 right-3 sm:left-12 sm:right-auto sm:w-60 bottom-full mb-2 z-40 p-2.5 rounded-2xl bg-[#07090D] border border-[#00F0FF]/40 shadow-2xl space-y-1.5">
                  <p className="px-1.5 text-xs font-semibold text-[#00F0FF]">Assegna etichette</p>
                  <div className="max-h-44 overflow-y-auto space-y-0.5">
                    {labels.map((lbl) => {
                      const active = note.labels.includes(lbl);
                      return (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() =>
                            patch({
                              labels: active
                                ? note.labels.filter((x) => x !== lbl)
                                : [...note.labels, lbl],
                            })
                          }
                          className="w-full flex items-center justify-between px-2.5 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl text-xs text-[#E3FDFF] hover:bg-white/5"
                        >
                          <span className="truncate">{lbl}</span>
                          {active && <Check className="w-4 h-4 text-[#FF8A4C]" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1 pt-1.5 border-t border-[#1C2A35]">
                    <input
                      type="text"
                      value={newLabelName}
                      onChange={(e) => setNewLabelName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newLabelName.trim()) {
                          e.preventDefault();
                          const trimmed = newLabelName.trim();
                          onAddLabel(trimmed);
                          if (!note.labels.includes(trimmed)) {
                            patch({ labels: [...note.labels, trimmed] });
                          }
                          setNewLabelName('');
                        }
                      }}
                      placeholder="Nuova etichetta e Invio…"
                      className="flex-1 h-9 sm:h-7 rounded-lg bg-black border border-[#243747] px-2 text-xs text-[#ECFEFF] focus:outline-none focus:border-[#00F0FF]"
                    />
                  </div>
                </div>
              )}

              {activePopover === 'reminder' && (
                <div className="absolute left-3 right-3 sm:left-8 sm:right-auto sm:w-64 bottom-full mb-2 z-40 p-3 rounded-2xl bg-[#07090D] border border-[#FF8A4C]/50 shadow-2xl space-y-2">
                  <p className="text-xs font-semibold text-[#FF8A4C]">Imposta promemoria</p>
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
                  <div className="pt-2 border-t border-[#1C2A35]">
                    <label className="block text-[11px] text-[#7EC7D4] mb-1">
                      Data e ora personalizzate
                    </label>
                    <input
                      type="datetime-local"
                      onChange={(e) => {
                        if (e.target.value) {
                          patch({ reminder: new Date(e.target.value).toISOString() });
                          setActivePopover(null);
                        }
                      }}
                      className="w-full h-10 sm:h-8 rounded-xl bg-black border border-[#243747] px-2 text-xs text-[#ECFEFF] focus:outline-none focus:border-[#00F0FF]"
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Fullscreen image preview lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxUrl(null);
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxUrl(null);
            }}
            aria-label="Chiudi anteprima immagine"
            className="absolute top-[max(1rem,var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] right-4 h-11 w-11 rounded-2xl bg-[#0A1016] border border-[#00F0FF]/40 text-[#00F0FF] inline-flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Anteprima immagine a schermo intero"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88dvh] object-contain rounded-xl"
          />
        </div>
      )}
    </div>
  );
};
