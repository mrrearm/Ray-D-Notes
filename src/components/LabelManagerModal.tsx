import React, { useState } from 'react';
import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';

interface LabelManagerModalProps {
  isOpen: boolean;
  labels: string[];
  onClose: () => void;
  onAddLabel: (name: string) => void;
  onRenameLabel: (oldName: string, newName: string) => void;
  onDeleteLabel: (name: string) => void;
}

export const LabelManagerModal: React.FC<LabelManagerModalProps> = ({
  isOpen,
  labels,
  onClose,
  onAddLabel,
  onRenameLabel,
  onDeleteLabel,
}) => {
  const [newLabel, setNewLabel] = useState('');
  const [editingLabel, setEditingLabel] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    if (!labels.some((l) => l.toLowerCase() === trimmed.toLowerCase())) {
      onAddLabel(trimmed);
    }
    setNewLabel('');
  };

  const handleSaveRename = (oldName: string) => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== oldName) {
      onRenameLabel(oldName, trimmed);
    }
    setEditingLabel(null);
    setEditValue('');
  };

  return (
    <div
      data-modal-open="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0A0D12] border border-[#00F0FF]/35 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#192530]">
          <h2 className="font-display text-base font-semibold text-[#00F0FF]">
            Modifica etichette
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi gestione etichette"
            className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#89B3BF] hover:text-[#ECFEFF] hover:bg-white/5 inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="px-5 py-4 border-b border-[#15202A]">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Crea nuova etichetta…"
              className="flex-1 h-11 sm:h-10 rounded-xl bg-black border border-[#223442] px-3 text-sm text-[#ECFEFF] placeholder:text-[#628E9A] focus:outline-none focus:border-[#00F0FF]"
            />
            <button
              type="submit"
              disabled={!newLabel.trim()}
              className="h-11 sm:h-10 px-4 rounded-xl bg-[#00F0FF] text-black text-sm font-bold hover:bg-[#57F6FF] disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Aggiungi
            </button>
          </div>
        </form>

        <div className="max-h-72 overflow-y-auto px-3 py-2 divide-y divide-[#151E26]">
          {labels.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#7DA8B5]">
              Nessuna etichetta creata.
            </p>
          ) : (
            labels.map((label) => {
              const isEditing = editingLabel === label;
              return (
                <div
                  key={label}
                  className="flex items-center justify-between gap-2 px-2 py-2 group"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <Tag className="w-4 h-4 text-[#FF8A4C] shrink-0" />
                    {isEditing ? (
                      <input
                        type="text"
                        autoFocus
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(label);
                          if (e.key === 'Escape') setEditingLabel(null);
                        }}
                        className="flex-1 bg-black border border-[#00F0FF] rounded-lg px-2.5 py-1.5 text-sm text-[#ECFEFF] focus:outline-none"
                      />
                    ) : (
                      <span className="text-sm text-[#E3FDFF] truncate">{label}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isEditing ? (
                      <button
                        type="button"
                        onClick={() => handleSaveRename(label)}
                        aria-label="Salva nome etichetta"
                        className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#00F0FF] hover:bg-[#00F0FF]/12 inline-flex items-center justify-center"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLabel(label);
                          setEditValue(label);
                        }}
                        aria-label={`Rinomina ${label}`}
                        className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#00F0FF] hover:bg-white/5 inline-flex items-center justify-center"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteLabel(label)}
                      aria-label={`Elimina ${label}`}
                      className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#FF8A4C] hover:bg-[#FF8A4C]/12 inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#192530] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] sm:min-h-0 sm:h-9 px-5 rounded-xl text-sm font-bold text-[#FF8A4C] hover:bg-[#FF8A4C]/12 transition-colors"
          >
            Fine
          </button>
        </div>
      </div>
    </div>
  );
};
