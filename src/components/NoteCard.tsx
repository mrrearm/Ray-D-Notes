import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Bell,
  Check,
  CheckSquare,
  Copy,
  Image as ImageIcon,
  Lock,
  Palette,
  Pin,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import { NOTE_COLORS, NOTE_COLOR_LIST } from '../constants/theme';
import { Note, NoteColorKey } from '../types/note';
import { formatRelativeDate, formatReminder } from '../utils/storage';
import { AudioAttachmentPlayer } from './AudioAttachmentPlayer';
import { MarkdownView } from './MarkdownView';

interface NoteCardProps {
  note: Note;
  isSelected: boolean;
  selectionMode: boolean;
  onToggleSelect: (id: string) => void;
  onOpen: (note: Note) => void;
  onTogglePin: (id: string) => void;
  onChangeColor: (id: string, color: NoteColorKey) => void;
  onToggleChecklistItem: (noteId: string, itemId: string) => void;
  onArchive: (id: string) => void;
  onDuplicate: (id: string) => void;
  onTrash: (id: string) => void;
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onDragStart: (id: string) => void;
  onDragOver: (e: React.DragEvent, id: string) => void;
  onDrop: (id: string) => void;
}

export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  isSelected,
  selectionMode,
  onToggleSelect,
  onOpen,
  onTogglePin,
  onChangeColor,
  onToggleChecklistItem,
  onArchive,
  onDuplicate,
  onTrash,
  onRestore,
  onDeleteForever,
  onDragStart,
  onDragOver,
  onDrop,
}) => {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [imgError, setImgError] = useState(false);

  const visualAttachments = note.attachments.filter((a) => a.type !== 'audio');
  const audioAttachments = note.attachments.filter((a) => a.type === 'audio');
  const firstAttachment = visualAttachments[0];
  useEffect(() => {
    setImgError(false);
  }, [firstAttachment?.dataUrl]);

  const theme = NOTE_COLORS[note.color] || NOTE_COLORS.obsidian;
  const reminderInfo = formatReminder(note.reminder);
  const uncheckedItems = note.checklist.filter((i) => !i.checked);
  const checkedItems = note.checklist.filter((i) => i.checked);

  return (
    <article
      draggable={!note.trashed}
      onDragStart={() => onDragStart(note.id)}
      onDragOver={(e) => onDragOver(e, note.id)}
      onDrop={() => onDrop(note.id)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        setShowColorPicker(false);
      }}
      onClick={() => {
        if (selectionMode) {
          onToggleSelect(note.id);
        } else {
          onOpen(note);
        }
      }}
      className="group relative rounded-2xl transition-all duration-150 cursor-pointer flex flex-col"
      style={{
        backgroundColor: theme.bg,
        border: `1px solid ${
          isSelected ? '#00F0FF' : hovered ? theme.hoverBorder : theme.border
        }`,
        boxShadow: isSelected ? '0 0 0 1px rgba(0, 240, 255, 0.55)' : undefined,
      }}
    >
      {/* Multi-select checkbox corner */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleSelect(note.id);
        }}
        aria-label={isSelected ? 'Deseleziona nota' : 'Seleziona nota'}
        className={`absolute -top-2 -left-2 z-20 h-7 w-7 sm:h-6 sm:w-6 rounded-full border flex items-center justify-center transition-opacity ${
          isSelected
            ? 'bg-[#00F0FF] border-[#00F0FF] text-black opacity-100'
            : 'bg-black border-[#00F0FF]/45 text-[#00F0FF] opacity-0 group-hover:opacity-100 focus:opacity-100'
        }`}
      >
        <Check className="w-3.5 h-3.5 stroke-[2.75]" />
      </button>

      {/* Top attachment preview (if unlocked) */}
      {!note.locked && firstAttachment && (
        <div className="overflow-hidden rounded-t-[15px] border-b border-white/[0.08] bg-[#05080C] transform-gpu">
          {imgError ? (
            <div className="w-full h-32 flex items-center justify-center gap-2 text-xs text-[#FF8A4C] bg-[#06090D]">
              <ImageIcon className="w-4 h-4" />
              <span>Anteprima immagine non disponibile</span>
            </div>
          ) : (
            <img
              src={firstAttachment.dataUrl}
              alt={
                firstAttachment.type === 'drawing'
                  ? 'Disegno nella nota'
                  : 'Immagine nella nota'
              }
              onError={() => setImgError(true)}
              className={`w-full h-44 sm:h-48 block bg-[#05080C] ${
                firstAttachment.type === 'drawing' ? 'object-contain' : 'object-cover'
              }`}
            />
          )}
          {visualAttachments.length > 1 && (
            <div className="px-3 py-1 text-[11px] font-mono tabular-nums text-[#00F0FF] bg-[#06090D]">
              +{visualAttachments.length - 1} altri allegati
            </div>
          )}
        </div>
      )}

      {/* Main Card Body */}
      <div className="p-4 flex-1 flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          {note.title ? (
            <h3 className="font-display text-[15.5px] font-semibold leading-snug text-[#2BF3FF] break-words flex-1">
              {note.title}
            </h3>
          ) : (
            <div className="flex-1" />
          )}

          {!note.trashed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(note.id);
              }}
              title={note.pinned ? 'Rimuovi da in evidenza' : 'Fissa in alto'}
              aria-label={note.pinned ? 'Rimuovi da in evidenza' : 'Fissa in alto'}
              className={`min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 -mr-2 -mt-1.5 rounded-xl inline-flex items-center justify-center transition-all shrink-0 ${
                note.pinned
                  ? 'text-[#FF8A4C] opacity-100'
                  : 'text-[#6DB0BC] hover:text-[#FF8A4C] hover:bg-white/5 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
              }`}
            >
              <Pin className={`w-4 h-4 ${note.pinned ? 'fill-[#FF8A4C]' : ''}`} />
            </button>
          )}
        </div>

        {/* Locked preview vs Content */}
        {note.locked ? (
          <div className="py-4 flex items-center gap-3 text-sm text-[#FF8A4C]">
            <Lock className="w-4 h-4 shrink-0" />
            <div>
              <p className="font-semibold text-[#FFA978]">Nota protetta da PIN</p>
              <p className="text-xs text-[#8DC3CF]">Tocca per inserire il codice</p>
            </div>
          </div>
        ) : note.isChecklist ? (
          <div className="space-y-1.5">
            {uncheckedItems.slice(0, 6).map((item) => (
              <div key={item.id} className="flex items-start gap-2.5 text-[14px] text-[#ECFEFF]">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleChecklistItem(note.id, item.id);
                  }}
                  aria-label={`Segna "${item.text}" come completato`}
                  className="p-1 -m-1 mt-0 text-[#00F0FF] hover:text-[#FF8A4C] shrink-0"
                >
                  <Square className="w-4 h-4" />
                </button>
                <span className="leading-snug break-words">{item.text}</span>
              </div>
            ))}
            {uncheckedItems.length > 6 && (
              <p className="text-xs text-[#4CF4FF] pl-6">
                +{uncheckedItems.length - 6} altre voci…
              </p>
            )}
            {checkedItems.length > 0 && (
              <div className="pt-1.5 mt-1 border-t border-white/[0.08] space-y-1">
                {checkedItems.slice(0, 2).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-2.5 text-xs text-[#7EA3AE]"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleChecklistItem(note.id, item.id);
                      }}
                      aria-label={`Ripristina "${item.text}"`}
                      className="p-1 -m-1 mt-0 text-[#FF8A4C]/85 hover:text-[#FF8A4C] shrink-0"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                    </button>
                    <span className="line-through leading-snug break-words">{item.text}</span>
                  </div>
                ))}
                {checkedItems.length > 2 && (
                  <p className="text-[11px] font-mono tabular-nums text-[#7EA3AE] pl-5">
                    +{checkedItems.length - 2} completate
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          note.content && <MarkdownView text={note.content} compact />
        )}

        {/* Inline playable audio notes (if unlocked) */}
        {!note.locked && audioAttachments.length > 0 && (
          <div className="space-y-1.5 pt-0.5">
            {audioAttachments.slice(0, 2).map((att) => (
              <AudioAttachmentPlayer key={att.id} attachment={att} compact />
            ))}
            {audioAttachments.length > 2 && (
              <p className="text-[11px] font-mono tabular-nums text-[#00F0FF]">
                +{audioAttachments.length - 2} altre note vocali
              </p>
            )}
          </div>
        )}

        {/* Quiet unboxed metadata line */}
        <div className="pt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {reminderInfo && (
            <span
              className={`inline-flex items-center gap-1 tabular-nums font-medium ${
                reminderInfo.isPast ? 'text-[#FF6B4A]' : 'text-[#FF955E]'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>
                {reminderInfo.isPast ? `Scaduto · ${reminderInfo.text}` : reminderInfo.text}
              </span>
            </span>
          )}

          {reminderInfo && note.labels.length > 0 && (
            <span className="text-[#4B6F7A]" aria-hidden="true">
              ·
            </span>
          )}

          {note.labels.length > 0 && (
            <span className="text-[#38F2FF] font-medium truncate">
              {note.labels.join(' · ')}
            </span>
          )}

          {!reminderInfo && note.labels.length === 0 && (
            <span className="text-[11px] text-[#6E97A3] tabular-nums">
              {formatRelativeDate(note.updatedAt)}
            </span>
          )}
        </div>
      </div>

      {/* Action bar: always visible on mobile touchscreens, reveal on hover for desktop */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative px-2.5 sm:px-3 pb-2 sm:pb-2.5 pt-1 flex items-center justify-between border-t border-white/[0.05] sm:border-transparent transition-opacity duration-150 ${
          hovered || showColorPicker
            ? 'opacity-100'
            : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100'
        }`}
      >
        {note.trashed ? (
          <div className="flex items-center gap-1 w-full justify-between">
            <button
              type="button"
              onClick={() => onRestore(note.id)}
              className="min-h-[40px] sm:min-h-0 sm:h-8 px-2.5 rounded-xl text-xs font-semibold text-[#00F0FF] hover:bg-[#00F0FF]/12 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ripristina
            </button>
            <button
              type="button"
              onClick={() => onDeleteForever(note.id)}
              className="min-h-[40px] sm:min-h-0 sm:h-8 px-2.5 rounded-xl text-xs font-semibold text-[#FF8A4C] hover:bg-[#FF8A4C]/12 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Elimina
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setShowColorPicker((v) => !v)}
                title="Cambia colore"
                aria-label="Cambia colore nota"
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10 inline-flex items-center justify-center"
              >
                <Palette className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onArchive(note.id)}
                title={note.archived ? 'Rimuovi da archivio' : 'Archivia'}
                aria-label={note.archived ? 'Rimuovi da archivio' : 'Archivia'}
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10 inline-flex items-center justify-center"
              >
                {note.archived ? (
                  <ArchiveRestore className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                ) : (
                  <Archive className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onDuplicate(note.id)}
                title="Duplica nota"
                aria-label="Duplica nota"
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10 inline-flex items-center justify-center"
              >
                <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onTrash(note.id)}
                title="Sposta nel cestino"
                aria-label="Sposta nel cestino"
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#FF9B66] hover:text-[#FF7B3D] hover:bg-[#FF8A4C]/12 active:bg-[#FF8A4C]/20 inline-flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>

            <span className="text-[11px] font-mono tabular-nums text-[#729CA8] pr-1">
              {formatRelativeDate(note.updatedAt)}
            </span>

            {showColorPicker && (
              <div className="absolute left-2 right-2 sm:left-3 sm:right-auto bottom-full mb-1.5 z-30 p-2 rounded-2xl bg-[#07090D] border border-[#00F0FF]/40 shadow-2xl flex flex-wrap items-center justify-between sm:justify-start gap-1.5">
                {NOTE_COLOR_LIST.map((swatch) => (
                  <button
                    key={swatch.key}
                    type="button"
                    title={swatch.label}
                    onClick={() => {
                      onChangeColor(note.id, swatch.key);
                      setShowColorPicker(false);
                    }}
                    className={`w-7 h-7 sm:w-6 sm:h-6 rounded-full border flex items-center justify-center transition-transform hover:scale-110 ${
                      note.color === swatch.key
                        ? 'border-[#00F0FF] ring-2 ring-[#00F0FF]/60'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: swatch.swatch }}
                  >
                    {note.color === swatch.key && (
                      <Check className="w-3 h-3 text-white drop-shadow" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </article>
  );
};
