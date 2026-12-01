import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bell,
  Check,
  Lightbulb,
  Palette,
  Pin,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { DrawingModal } from './components/DrawingModal';
import { LabelManagerModal } from './components/LabelManagerModal';
import { NoteCard } from './components/NoteCard';
import { NoteComposer } from './components/NoteComposer';
import { NoteEditorModal } from './components/NoteEditorModal';
import { PinModal } from './components/PinModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { NOTE_COLOR_LIST } from './constants/theme';
import {
  ChecklistItem,
  LayoutMode,
  Note,
  NoteAttachment,
  NoteColorKey,
  NoteFilterType,
  SidebarView,
  UndoToastState,
} from './types/note';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import {
  exportAllAsJson,
  generateId,
  hydrateDatabase,
  loadLabels,
  loadLayoutMode,
  loadNotes,
  loadPin,
  parseAndSanitizeBackup,
  saveLabels,
  saveLayoutMode,
  saveNotes,
  savePin,
} from './utils/storage';

const FILTER_TABS: { key: NoteFilterType; label: string }[] = [
  { key: 'all', label: 'Tutte' },
  { key: 'checklist', label: 'Liste' },
  { key: 'reminders', label: 'Promemoria' },
  { key: 'attachments', label: 'Media e audio' },
  { key: 'locked', label: 'Protette' },
];

export default function App() {
  const [notes, setNotes] = useState<Note[]>(() => loadNotes());
  const [labels, setLabels] = useState<string[]>(() => loadLabels());
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => loadLayoutMode());
  const [masterPin, setMasterPin] = useState<string>(() => loadPin());

  const [currentView, setCurrentView] = useState<SidebarView>({ type: 'notes' });
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<NoteFilterType>('all');
  const [colorFilter, setColorFilter] = useState<NoteColorKey | null>(null);

  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkColor, setShowBulkColor] = useState(false);

  const [labelManagerOpen, setLabelManagerOpen] = useState(false);
  const [drawingOpen, setDrawingOpen] = useState(false);
  const drawingCallbackRef = useRef<((dataUrl: string) => void) | null>(null);

  const [pinModalState, setPinModalState] = useState<{
    open: boolean;
    mode: 'unlock' | 'change';
    pendingNoteId?: string;
  }>({ open: false, mode: 'unlock' });

  const [toast, setToast] = useState<UndoToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [composerSignal, setComposerSignal] = useState(0);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const draggedNoteIdRef = useRef<string | null>(null);
  const [dbHydrated, setDbHydrated] = useState(false);

  // Configure Android native status bar (light icons on pure black bar)
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      void SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch(() => {});
    }
  }, []);

  // Hydrate full durable database from IndexedDB on startup
  useEffect(() => {
    let active = true;
    hydrateDatabase().then((snapshot) => {
      if (!active) return;
      if (snapshot.notes) setNotes(snapshot.notes);
      if (snapshot.labels) setLabels(snapshot.labels);
      if (snapshot.pin) setMasterPin(snapshot.pin);
      if (snapshot.layout) setLayoutMode(snapshot.layout);
      setDbHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!dbHydrated) return;
    saveNotes(notes);
  }, [notes, dbHydrated]);

  useEffect(() => {
    if (!dbHydrated) return;
    saveLabels(labels);
  }, [labels, dbHydrated]);

  useEffect(() => {
    if (!dbHydrated) return;
    saveLayoutMode(layoutMode);
  }, [layoutMode, dbHydrated]);

  const showToast = (message: string, actionLabel?: string, onUndo?: () => void) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, actionLabel, onUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Keyboard shortcuts: / for search, N for new note, Esc to dismiss
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (editingNoteId) setEditingNoteId(null);
        else if (selectedIds.length > 0) setSelectedIds([]);
        return;
      }

      if (isInputFocused) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (currentView.type === 'archive' || currentView.type === 'trash') {
          setCurrentView({ type: 'notes' });
        }
        setComposerSignal((s) => s + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingNoteId, selectedIds.length, currentView.type]);

  // Sidebar counters
  const counts = useMemo(() => {
    let activeNotes = 0;
    let reminders = 0;
    let archive = 0;
    let trash = 0;
    const byLabel: Record<string, number> = {};

    for (const n of notes) {
      if (n.trashed) {
        trash++;
        continue;
      }
      if (n.archived) {
        archive++;
      } else {
        activeNotes++;
      }
      if (n.reminder) {
        reminders++;
      }
      for (const lbl of n.labels) {
        byLabel[lbl] = (byLabel[lbl] || 0) + 1;
      }
    }
    return { notes: activeNotes, reminders, archive, trash, byLabel };
  }, [notes]);

  // Filtered & sorted notes for current view
  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return notes
      .filter((note) => {
        if (currentView.type === 'trash') {
          if (!note.trashed) return false;
        } else {
          if (note.trashed) return false;
          if (currentView.type === 'notes' && note.archived) return false;
          if (currentView.type === 'archive' && !note.archived) return false;
          if (currentView.type === 'reminders' && !note.reminder) return false;
          if (currentView.type === 'label' && !note.labels.includes(currentView.label)) {
            return false;
          }
        }

        if (activeFilter === 'checklist' && !note.isChecklist) return false;
        if (activeFilter === 'reminders' && !note.reminder) return false;
        if (activeFilter === 'attachments' && note.attachments.length === 0) return false;
        if (activeFilter === 'locked' && !note.locked) return false;

        if (colorFilter && note.color !== colorFilter) return false;

        if (q) {
          const inTitle = note.title.toLowerCase().includes(q);
          const inContent = !note.locked && note.content.toLowerCase().includes(q);
          const inChecklist =
            !note.locked &&
            note.checklist.some((item) => item.text.toLowerCase().includes(q));
          const inLabels = note.labels.some((lbl) => lbl.toLowerCase().includes(q));
          if (!inTitle && !inContent && !inChecklist && !inLabels) return false;
        }

        return true;
      })
      .sort((a, b) => a.order - b.order);
  }, [notes, currentView, activeFilter, colorFilter, searchQuery]);

  const pinnedNotes = useMemo(
    () =>
      currentView.type === 'notes' || currentView.type === 'label'
        ? visibleNotes.filter((n) => n.pinned)
        : [],
    [visibleNotes, currentView.type]
  );

  const otherNotes = useMemo(
    () =>
      currentView.type === 'notes' || currentView.type === 'label'
        ? visibleNotes.filter((n) => !n.pinned)
        : visibleNotes,
    [visibleNotes, currentView.type]
  );

  const editingNote = useMemo(
    () => notes.find((n) => n.id === editingNoteId) || null,
    [notes, editingNoteId]
  );

  const triggerNewNote = () => {
    if (currentView.type === 'archive' || currentView.type === 'trash') {
      setCurrentView({ type: 'notes' });
    }
    setComposerSignal((s) => s + 1);
  };

  // Handlers
  const handleCreateNote = (draft: {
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
  }) => {
    const now = Date.now();
    const minOrder = notes.reduce((acc, n) => Math.min(acc, n.order), 0);
    const created: Note = {
      id: generateId('note'),
      ...draft,
      archived: false,
      trashed: false,
      order: minOrder - 1,
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [created, ...prev]);
    showToast('Nota creata');
  };

  const handleUpdateNote = (updated: Note) => {
    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  };

  const handleAddAttachments = (noteId: string, newAttachments: NoteAttachment[]) => {
    if (newAttachments.length === 0) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              attachments: [...n.attachments, ...newAttachments],
              updatedAt: Date.now(),
            }
          : n
      )
    );
  };

  const handleOpenNote = (note: Note) => {
    if (note.locked) {
      setPinModalState({ open: true, mode: 'unlock', pendingNoteId: note.id });
    } else {
      setEditingNoteId(note.id);
    }
  };

  const handleTogglePin = (id: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n
      )
    );
  };

  const handleChangeColor = (id: string, color: NoteColorKey) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, color, updatedAt: Date.now() } : n))
    );
  };

  const handleToggleChecklistItem = (noteId: string, itemId: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              checklist: n.checklist.map((item) =>
                item.id === itemId ? { ...item, checked: !item.checked } : item
              ),
              updatedAt: Date.now(),
            }
          : n
      )
    );
  };

  const handleArchive = (id: string) => {
    const target = notes.find((n) => n.id === id);
    if (!target) return;
    const nextArchived = !target.archived;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? { ...n, archived: nextArchived, pinned: nextArchived ? false : n.pinned }
          : n
      )
    );
    showToast(
      nextArchived ? 'Nota archiviata' : 'Nota spostata in Note',
      'Annulla',
      () => {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === id
              ? { ...n, archived: target.archived, pinned: target.pinned }
              : n
          )
        );
      }
    );
  };

  const handleDuplicate = (id: string) => {
    const target = notes.find((n) => n.id === id);
    if (!target) return;
    const now = Date.now();
    const minOrder = notes.reduce((acc, n) => Math.min(acc, n.order), 0);
    const copy: Note = {
      ...target,
      id: generateId('note'),
      title: target.title ? `${target.title} (copia)` : '',
      checklist: target.checklist.map((i) => ({ ...i, id: generateId('chk') })),
      attachments: target.attachments.map((a) => ({ ...a, id: generateId('att') })),
      order: minOrder - 1,
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [copy, ...prev]);
    showToast('Nota duplicata');
  };

  const handleTrash = (id: string) => {
    const target = notes.find((n) => n.id === id);
    if (!target) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? { ...n, trashed: true, pinned: false, trashedAt: Date.now() }
          : n
      )
    );
    showToast('Nota spostata nel cestino', 'Annulla', () => {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === id
            ? { ...n, trashed: false, pinned: target.pinned, trashedAt: undefined }
            : n
        )
      );
    });
  };

  const handleRestore = (id: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, trashed: false, trashedAt: undefined } : n
      )
    );
    showToast('Nota ripristinata');
  };

  const handleDeleteForever = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    showToast('Nota eliminata definitivamente');
  };

  const handleEmptyTrash = () => {
    setNotes((prev) => prev.filter((n) => !n.trashed));
    showToast('Cestino svuotato');
  };

  // Drag & Drop reordering
  const handleDragStart = (id: string) => {
    draggedNoteIdRef.current = id;
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (targetId: string) => {
    const draggedId = draggedNoteIdRef.current;
    draggedNoteIdRef.current = null;
    if (!draggedId || draggedId === targetId) return;

    setNotes((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const fromIdx = sorted.findIndex((n) => n.id === draggedId);
      const toIdx = sorted.findIndex((n) => n.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = sorted.splice(fromIdx, 1);
      sorted.splice(toIdx, 0, moved);
      return sorted.map((n, index) => ({ ...n, order: index }));
    });
  };

  // Multi-select bulk actions
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkPin = () => {
    setNotes((prev) =>
      prev.map((n) =>
        selectedIds.includes(n.id) ? { ...n, pinned: true, updatedAt: Date.now() } : n
      )
    );
    setSelectedIds([]);
    showToast('Note fissate in alto');
  };

  const handleBulkColor = (color: NoteColorKey) => {
    setNotes((prev) =>
      prev.map((n) =>
        selectedIds.includes(n.id) ? { ...n, color, updatedAt: Date.now() } : n
      )
    );
    setShowBulkColor(false);
    setSelectedIds([]);
    showToast('Colore aggiornato');
  };

  const handleBulkArchive = () => {
    setNotes((prev) =>
      prev.map((n) =>
        selectedIds.includes(n.id) ? { ...n, archived: true, pinned: false } : n
      )
    );
    const count = selectedIds.length;
    setSelectedIds([]);
    showToast(`${count} note archiviate`);
  };

  const handleBulkTrash = () => {
    setNotes((prev) =>
      prev.map((n) =>
        selectedIds.includes(n.id)
          ? { ...n, trashed: true, pinned: false, trashedAt: Date.now() }
          : n
      )
    );
    const count = selectedIds.length;
    setSelectedIds([]);
    showToast(`${count} note spostate nel cestino`);
  };

  // Label management
  const handleAddLabel = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setLabels((prev) =>
      prev.some((l) => l.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed]
    );
  };

  const handleRenameLabel = (oldName: string, newName: string) => {
    setLabels((prev) => prev.map((l) => (l === oldName ? newName : l)));
    setNotes((prev) =>
      prev.map((n) => ({
        ...n,
        labels: n.labels.map((l) => (l === oldName ? newName : l)),
      }))
    );
    if (currentView.type === 'label' && currentView.label === oldName) {
      setCurrentView({ type: 'label', label: newName });
    }
  };

  const handleDeleteLabel = (name: string) => {
    setLabels((prev) => prev.filter((l) => l !== name));
    setNotes((prev) =>
      prev.map((n) => ({
        ...n,
        labels: n.labels.filter((l) => l !== name),
      }))
    );
    if (currentView.type === 'label' && currentView.label === name) {
      setCurrentView({ type: 'notes' });
    }
  };

  // Backup import/export (APK + Web compatible)
  const handleExportBackup = async () => {
    const outcome = await exportAllAsJson(notes, labels, masterPin);
    if (outcome === 'shared') {
      showToast('Database pronto per salvataggio o condivisione (.json)');
    } else if (outcome === 'saved-documents') {
      showToast('Database salvato in Documenti/RayDNotes (.json)');
    } else if (outcome === 'downloaded') {
      showToast('Database esportato (.json)');
    } else if (outcome === 'error') {
      showToast('Errore durante l’esportazione del database');
    }
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onerror = () => {
      showToast('Impossibile leggere il file selezionato');
    };
    reader.onload = () => {
      const sanitized = parseAndSanitizeBackup(String(reader.result || ''));
      if (!sanitized) {
        showToast('File backup non valido: seleziona un file .json di Ray D Notes');
        return;
      }
      setDbHydrated(true);
      setNotes(sanitized.notes);
      saveNotes(sanitized.notes);
      if (sanitized.labels && sanitized.labels.length > 0) {
        setLabels(sanitized.labels);
        saveLabels(sanitized.labels);
      }
      if (sanitized.pin) {
        setMasterPin(sanitized.pin);
        savePin(sanitized.pin);
      }
      showToast(`Database caricato: ${sanitized.notes.length} note`);
    };
    reader.readAsText(file);
  };

  const openDrawingTool = (callback: (dataUrl: string) => void) => {
    drawingCallbackRef.current = callback;
    setDrawingOpen(true);
  };

  const viewTitle = useMemo(() => {
    switch (currentView.type) {
      case 'notes':
        return 'Le tue note';
      case 'reminders':
        return 'Promemoria';
      case 'label':
        return currentView.label;
      case 'archive':
        return 'Archivio';
      case 'trash':
        return 'Cestino';
    }
  }, [currentView]);

  const renderCardsGrid = (items: Note[]) => {
    if (layoutMode === 'list') {
      return (
        <div className="max-w-2xl mx-auto space-y-3">
          {items.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              isSelected={selectedIds.includes(note.id)}
              selectionMode={selectedIds.length > 0}
              onToggleSelect={toggleSelect}
              onOpen={handleOpenNote}
              onTogglePin={handleTogglePin}
              onChangeColor={handleChangeColor}
              onToggleChecklistItem={handleToggleChecklistItem}
              onArchive={handleArchive}
              onDuplicate={handleDuplicate}
              onTrash={handleTrash}
              onRestore={handleRestore}
              onDeleteForever={handleDeleteForever}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
            />
          ))}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3 sm:block sm:columns-2 xl:columns-3 2xl:columns-4 sm:gap-4">
        {items.map((note) => (
          <div key={note.id} className="break-inside-avoid sm:mb-4">
            <NoteCard
              note={note}
              isSelected={selectedIds.includes(note.id)}
              selectionMode={selectedIds.length > 0}
              onToggleSelect={toggleSelect}
              onOpen={handleOpenNote}
              onTogglePin={handleTogglePin}
              onChangeColor={handleChangeColor}
              onToggleChecklistItem={handleToggleChecklistItem}
              onArchive={handleArchive}
              onDuplicate={handleDuplicate}
              onTrash={handleTrash}
              onRestore={handleRestore}
              onDeleteForever={handleDeleteForever}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
            />
          </div>
        ))}
      </div>
    );
  };

  const showComposer =
    currentView.type === 'notes' ||
    currentView.type === 'reminders' ||
    currentView.type === 'label';

  return (
    <div className="min-h-screen bg-black text-[#ECFEFF] flex flex-col">
      <TopBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchInputRef={searchInputRef}
        layoutMode={layoutMode}
        onToggleLayout={() => setLayoutMode((m) => (m === 'grid' ? 'list' : 'grid'))}
        onToggleSidebar={() => setSidebarOpenMobile((v) => !v)}
        onQuickNewNote={triggerNewNote}
      />

      {/* Multi-select contextual bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="sticky top-[calc(3.5rem+var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] sm:top-[calc(4rem+var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] z-20 bg-[#051820] border-b border-[#00F0FF]/45 px-3 sm:px-4 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              aria-label="Annulla selezione"
              className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#00F0FF] hover:bg-white/5 inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-[#ECFEFF] tabular-nums">
              {selectedIds.length} {selectedIds.length === 1 ? 'selezionata' : 'selezionate'}
            </span>
          </div>

          <div className="relative flex items-center gap-1">
            <button
              type="button"
              onClick={handleBulkPin}
              className="min-h-[40px] sm:min-h-0 sm:h-8 px-2.5 sm:px-3 rounded-xl text-xs font-semibold text-[#FF8A4C] hover:bg-white/5 inline-flex items-center gap-1.5"
            >
              <Pin className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Fissa</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBulkColor((v) => !v)}
              className="min-h-[40px] sm:min-h-0 sm:h-8 px-2.5 sm:px-3 rounded-xl text-xs font-semibold text-[#00F0FF] hover:bg-white/5 inline-flex items-center gap-1.5"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Colore</span>
            </button>

            <button
              type="button"
              onClick={handleBulkArchive}
              className="min-h-[40px] sm:min-h-0 sm:h-8 px-2.5 sm:px-3 rounded-xl text-xs font-semibold text-[#00F0FF] hover:bg-white/5 inline-flex items-center gap-1.5"
            >
              <Archive className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Archivia</span>
            </button>

            <button
              type="button"
              onClick={handleBulkTrash}
              className="min-h-[40px] sm:min-h-0 sm:h-8 px-2.5 sm:px-3 rounded-xl text-xs font-semibold text-[#FF8A4C] hover:bg-[#FF8A4C]/12 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Cestino</span>
            </button>

            {showBulkColor && (
              <div className="absolute right-0 top-full mt-2 z-30 p-2 rounded-2xl bg-[#07090D] border border-[#00F0FF]/40 shadow-2xl flex items-center gap-1.5">
                {NOTE_COLOR_LIST.map((swatch) => (
                  <button
                    key={swatch.key}
                    type="button"
                    title={swatch.label}
                    onClick={() => handleBulkColor(swatch.key)}
                    className="w-7 h-7 sm:w-6 sm:h-6 rounded-full border border-white/25 hover:scale-110 transition-transform"
                    style={{ backgroundColor: swatch.swatch }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <Sidebar
          currentView={currentView}
          onSelectView={(view) => {
            setCurrentView(view);
            setSelectedIds([]);
          }}
          labels={labels}
          counts={counts}
          isOpenMobile={sidebarOpenMobile}
          onCloseMobile={() => setSidebarOpenMobile(false)}
          onOpenLabelManager={() => setLabelManagerOpen(true)}
          onOpenPinSettings={() => setPinModalState({ open: true, mode: 'change' })}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
        />

        <main className="flex-1 min-w-0 px-3 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-24 lg:pb-10 max-w-[1440px] mx-auto w-full">
          {/* Quick capture composer */}
          {showComposer && (
            <NoteComposer
              labels={labels}
              defaultLabel={currentView.type === 'label' ? currentView.label : undefined}
              forceExpandSignal={composerSignal}
              onCreateNote={handleCreateNote}
              onOpenDrawing={openDrawingTool}
              onShowToast={(msg) => showToast(msg)}
            />
          )}

          {/* Contextual view header & filter bar */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 sm:gap-4 mb-5 sm:mb-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-baseline gap-2.5">
                <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#00F0FF]">
                  {viewTitle}
                </h1>
                <span className="font-mono text-xs tabular-nums text-[#FF9B66]">
                  {visibleNotes.length} {visibleNotes.length === 1 ? 'nota' : 'note'}
                </span>
              </div>

              {currentView.type === 'trash' && counts.trash > 0 && (
                <button
                  type="button"
                  onClick={handleEmptyTrash}
                  className="sm:hidden min-h-[40px] px-3 rounded-xl border border-[#FF8A4C]/55 text-xs font-semibold text-[#FF8A4C] active:bg-[#FF8A4C]/15 whitespace-nowrap"
                >
                  Svuota cestino
                </button>
              )}
            </div>

            {currentView.type === 'trash' && counts.trash > 0 ? (
              <button
                type="button"
                onClick={handleEmptyTrash}
                className="hidden sm:inline-flex items-center h-9 px-3.5 rounded-xl border border-[#FF8A4C]/55 text-xs font-semibold text-[#FF8A4C] hover:bg-[#FF8A4C]/12 transition-colors whitespace-nowrap"
              >
                Svuota cestino
              </button>
            ) : (
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
                {/* Horizontally scrollable interactive filter tabs */}
                <div className="inline-flex items-center p-1 rounded-xl bg-[#0A0D12] border border-[#1B2833] overflow-x-auto no-scrollbar max-w-full">
                  {FILTER_TABS.map((tab) => {
                    const active = activeFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveFilter(tab.key)}
                        className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#00F0FF]/18 text-[#00F0FF]'
                            : 'text-[#89BAC6] hover:text-[#FF9E66]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Color quick filter dots (accessible on mobile too) */}
                <div className="flex items-center gap-2 sm:gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  {NOTE_COLOR_LIST.slice(0, 6).map((sw) => {
                    const active = colorFilter === sw.key;
                    return (
                      <button
                        key={sw.key}
                        type="button"
                        title={`Filtra per ${sw.label}`}
                        aria-label={`Filtra per colore ${sw.label}`}
                        onClick={() =>
                          setColorFilter((prev) => (prev === sw.key ? null : sw.key))
                        }
                        className={`w-6 h-6 sm:w-5 sm:h-5 rounded-full border flex items-center justify-center transition-transform hover:scale-110 shrink-0 ${
                          active
                            ? 'border-[#FF8A4C] ring-2 ring-[#FF8A4C]/70'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: sw.swatch }}
                      >
                        {active && <Check className="w-3 h-3 text-white drop-shadow" />}
                      </button>
                    );
                  })}
                  {colorFilter && (
                    <button
                      type="button"
                      onClick={() => setColorFilter(null)}
                      className="text-xs font-semibold text-[#FF8A4C] hover:underline ml-1 whitespace-nowrap"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Trash retention info */}
          {currentView.type === 'trash' && visibleNotes.length > 0 && (
            <p className="text-xs text-[#9CC7D1] mb-5">
              Le note nel cestino possono essere ripristinate in qualsiasi momento o eliminate definitivamente.
            </p>
          )}

          {/* Notes Feed */}
          {visibleNotes.length === 0 ? (
            <div className="py-16 sm:py-20 flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-[#0A0E14] border border-[#00F0FF]/35 flex items-center justify-center mb-4">
                {currentView.type === 'reminders' ? (
                  <Bell className="w-6 h-6 text-[#FF8A4C]" />
                ) : currentView.type === 'archive' ? (
                  <Archive className="w-6 h-6 text-[#00F0FF]" />
                ) : currentView.type === 'trash' ? (
                  <Trash2 className="w-6 h-6 text-[#FF8A4C]" />
                ) : currentView.type === 'label' ? (
                  <Tag className="w-6 h-6 text-[#00F0FF]" />
                ) : (
                  <Lightbulb className="w-6 h-6 text-[#FF8A4C]" />
                )}
              </div>
              <h2 className="font-display text-base font-semibold text-[#ECFEFF] mb-1.5">
                {searchQuery || activeFilter !== 'all' || colorFilter
                  ? 'Nessuna nota corrisponde ai filtri'
                  : currentView.type === 'trash'
                    ? 'Il cestino è vuoto'
                    : currentView.type === 'archive'
                      ? 'Nessuna nota archiviata'
                      : currentView.type === 'reminders'
                        ? 'Nessun promemoria attivo'
                        : 'Nessuna nota in questa vista'}
              </h2>
              <p className="text-sm text-[#82B2BE] mb-5">
                {searchQuery || activeFilter !== 'all' || colorFilter
                  ? 'Prova a modificare la parola cercata o a rimuovere i filtri attivi.'
                  : 'Crea una nota, una lista o uno schizzo per iniziare a organizzare le tue idee.'}
              </p>
              {searchQuery || activeFilter !== 'all' || colorFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveFilter('all');
                    setColorFilter(null);
                  }}
                  className="min-h-[44px] sm:min-h-0 sm:h-9 px-5 rounded-xl bg-[#00F0FF] text-black text-sm font-bold hover:bg-[#57F6FF] transition-colors"
                >
                  Mostra tutte le note
                </button>
              ) : (
                showComposer && (
                  <button
                    type="button"
                    onClick={triggerNewNote}
                    className="min-h-[44px] sm:min-h-0 sm:h-9 px-5 rounded-xl bg-[#FF8A4C] text-black text-sm font-bold hover:bg-[#FFA370] transition-colors"
                  >
                    Crea la prima nota
                  </button>
                )
              )}
            </div>
          ) : (
            <div className="space-y-7 sm:space-y-8">
              {pinnedNotes.length > 0 && (
                <section aria-label="Note in evidenza">
                  <div className="flex items-center gap-2 mb-3">
                    <Pin className="w-3.5 h-3.5 text-[#FF8A4C] fill-[#FF8A4C]" />
                    <h2 className="font-display text-xs font-bold text-[#FF8A4C] tracking-wide">
                      In evidenza
                    </h2>
                  </div>
                  {renderCardsGrid(pinnedNotes)}
                </section>
              )}

              {otherNotes.length > 0 && (
                <section aria-label="Altre note">
                  {pinnedNotes.length > 0 && (
                    <h2 className="font-display text-xs font-bold text-[#00F0FF] tracking-wide mb-3">
                      Altre note
                    </h2>
                  )}
                  {renderCardsGrid(otherNotes)}
                </section>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Thumb-Zone Bottom Navigation Bar (lg:hidden, compact 56px + Android safe area) */}
      <nav
        aria-label="Navigazione rapida mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-black/95 backdrop-blur-md border-t border-[#192530] pb-[var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px))]"
      >
        <div className="grid grid-cols-5 items-center h-14 px-1">
          <button
            type="button"
            onClick={() => {
              setCurrentView({ type: 'notes' });
              setSelectedIds([]);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
              currentView.type === 'notes' ? 'text-[#00F0FF]' : 'text-[#7EAAB5]'
            }`}
          >
            <Lightbulb className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Note</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCurrentView({ type: 'reminders' });
              setSelectedIds([]);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
              currentView.type === 'reminders' ? 'text-[#FF8A4C]' : 'text-[#7EAAB5]'
            }`}
          >
            <Bell className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Avvisi</span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={triggerNewNote}
              aria-label="Crea nuova nota"
              className="h-11 w-11 rounded-2xl bg-[#FF8A4C] text-black active:scale-95 inline-flex items-center justify-center shadow-lg transition-transform"
            >
              <Plus className="w-6 h-6 stroke-[2.75]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpenMobile(true)}
            className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
              currentView.type === 'label' ? 'text-[#00F0FF]' : 'text-[#7EAAB5]'
            }`}
          >
            <Tag className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Etichette</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCurrentView({ type: 'archive' });
              setSelectedIds([]);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
              currentView.type === 'archive' ? 'text-[#00F0FF]' : 'text-[#7EAAB5]'
            }`}
          >
            <Archive className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Archivio</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <NoteEditorModal
        note={editingNote}
        labels={labels}
        onClose={() => setEditingNoteId(null)}
        onUpdate={handleUpdateNote}
        onAddAttachments={handleAddAttachments}
        onAddLabel={handleAddLabel}
        onArchive={handleArchive}
        onDuplicate={handleDuplicate}
        onTrash={handleTrash}
        onRestore={handleRestore}
        onDeleteForever={handleDeleteForever}
        onOpenDrawing={openDrawingTool}
        onShowToast={(msg) => showToast(msg)}
      />

      <DrawingModal
        isOpen={drawingOpen}
        onClose={() => setDrawingOpen(false)}
        onSave={(dataUrl) => {
          drawingCallbackRef.current?.(dataUrl);
          drawingCallbackRef.current = null;
          showToast('Disegno salvato nella nota');
        }}
      />

      <LabelManagerModal
        isOpen={labelManagerOpen}
        labels={labels}
        onClose={() => setLabelManagerOpen(false)}
        onAddLabel={handleAddLabel}
        onRenameLabel={handleRenameLabel}
        onDeleteLabel={handleDeleteLabel}
      />

      <PinModal
        isOpen={pinModalState.open}
        mode={pinModalState.mode}
        currentPin={masterPin}
        onClose={() => setPinModalState((prev) => ({ ...prev, open: false }))}
        onSuccess={(newPin) => {
          if (pinModalState.mode === 'unlock' && pinModalState.pendingNoteId) {
            setEditingNoteId(pinModalState.pendingNoteId);
          } else if (pinModalState.mode === 'change' && newPin) {
            setMasterPin(newPin);
            savePin(newPin);
            showToast('PIN aggiornato con successo');
          }
          setPinModalState({ open: false, mode: 'unlock' });
        }}
      />

      {/* Undo Toast (lifted above mobile bottom nav) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 lg:bottom-5 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-50 flex items-center justify-between sm:justify-start gap-4 px-4 py-3 rounded-2xl bg-[#070B10] border border-[#00F0FF]/45 shadow-2xl"
        >
          <span className="text-sm text-[#ECFEFF]">{toast.message}</span>
          <div className="flex items-center gap-3 shrink-0">
            {toast.actionLabel && toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.();
                  setToast(null);
                }}
                className="text-sm font-bold text-[#FF8A4C] hover:text-[#FFB185] whitespace-nowrap"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Chiudi notifica"
              className="text-[#00F0FF] hover:text-[#ECFEFF]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
