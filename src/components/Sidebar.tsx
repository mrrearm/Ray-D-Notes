import React, { useRef } from 'react';
import {
  Archive,
  Bell,
  Download,
  Lightbulb,
  Pencil,
  Shield,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SidebarView } from '../types/note';

interface SidebarProps {
  currentView: SidebarView;
  onSelectView: (view: SidebarView) => void;
  labels: string[];
  counts: {
    notes: number;
    reminders: number;
    archive: number;
    trash: number;
    byLabel: Record<string, number>;
  };
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onOpenLabelManager: () => void;
  onOpenPinSettings: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  labels,
  counts,
  isOpenMobile,
  onCloseMobile,
  onOpenLabelManager,
  onOpenPinSettings,
  onExportBackup,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isActive = (target: SidebarView) => {
    if (target.type !== currentView.type) return false;
    if (target.type === 'label' && currentView.type === 'label') {
      return target.label === currentView.label;
    }
    return true;
  };

  const handleNav = (view: SidebarView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-3 px-3.5 min-h-[44px] lg:min-h-0 lg:h-10 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-[#00F0FF]/14 text-[#00F0FF] border border-[#00F0FF]/45'
        : 'text-[#C8F4F8] hover:text-[#FF9E66] hover:bg-white/[0.05] border border-transparent'
    }`;

  const content = (
    <div className="flex flex-col h-full bg-[#050608] border-r border-[#17212B] w-72 max-w-[85vw] lg:w-64 select-none pt-[var(--safe-area-inset-top,env(safe-area-inset-top,0px))] lg:pt-0">
      <div className="flex items-center justify-between px-4 h-14 border-b border-[#161F28] lg:hidden shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}app-icon.svg`}
            alt="Ray D Notes"
            width={26}
            height={26}
            className="w-6.5 h-6.5 rounded-md border border-[#00F0FF]/40 shrink-0"
          />
          <span className="font-display font-bold text-base text-[#ECFEFF]">
            Ray <span className="text-[#00F0FF]">D</span>{' '}
            <span className="text-[#FF8A4C]">Notes</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Chiudi menu"
          className="min-h-[44px] min-w-[44px] rounded-xl text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <button
          type="button"
          onClick={() => handleNav({ type: 'notes' })}
          className={navItemClass(isActive({ type: 'notes' }))}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Lightbulb
              className={`w-4 h-4 shrink-0 ${
                isActive({ type: 'notes' }) ? 'text-[#00F0FF]' : 'text-[#FF8A4C]'
              }`}
            />
            <span className="truncate">Note</span>
          </span>
          <span className="font-mono text-xs tabular-nums text-[#4DF5FF]/85">
            {counts.notes}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleNav({ type: 'reminders' })}
          className={navItemClass(isActive({ type: 'reminders' }))}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Bell
              className={`w-4 h-4 shrink-0 ${
                isActive({ type: 'reminders' }) ? 'text-[#00F0FF]' : 'text-[#FF8A4C]'
              }`}
            />
            <span className="truncate">Promemoria</span>
          </span>
          {counts.reminders > 0 && (
            <span className="font-mono text-xs tabular-nums text-[#FF8A4C] font-medium">
              {counts.reminders}
            </span>
          )}
        </button>

        {/* Labels Section */}
        <div className="pt-5 pb-1.5 px-3.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-[#5EE8F5]/80">Etichette</span>
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenLabelManager();
            }}
            title="Gestisci etichette"
            className="text-xs font-medium text-[#FF8A4C] hover:text-[#FFB385] inline-flex items-center gap-1 py-1 px-1.5 rounded-lg transition-colors"
          >
            <Pencil className="w-3 h-3" />
            Modifica
          </button>
        </div>

        <div className="space-y-0.5">
          {labels.map((label) => {
            const active = isActive({ type: 'label', label });
            return (
              <button
                key={label}
                type="button"
                onClick={() => handleNav({ type: 'label', label })}
                className={navItemClass(active)}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Tag
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#00F0FF]' : 'text-[#2CE6F5]'
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </span>
                {(counts.byLabel[label] || 0) > 0 && (
                  <span className="font-mono text-xs tabular-nums text-[#7DCBD4]">
                    {counts.byLabel[label]}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="my-4 border-t border-[#161F28]" />

        <button
          type="button"
          onClick={() => handleNav({ type: 'archive' })}
          className={navItemClass(isActive({ type: 'archive' }))}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Archive
              className={`w-4 h-4 shrink-0 ${
                isActive({ type: 'archive' }) ? 'text-[#00F0FF]' : 'text-[#4CE8F5]'
              }`}
            />
            <span className="truncate">Archivio</span>
          </span>
          {counts.archive > 0 && (
            <span className="font-mono text-xs tabular-nums text-[#7DCBD4]">
              {counts.archive}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleNav({ type: 'trash' })}
          className={navItemClass(isActive({ type: 'trash' }))}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Trash2
              className={`w-4 h-4 shrink-0 ${
                isActive({ type: 'trash' }) ? 'text-[#FF8A4C]' : 'text-[#FF9E66]'
              }`}
            />
            <span className="truncate">Cestino</span>
          </span>
          {counts.trash > 0 && (
            <span className="font-mono text-xs tabular-nums text-[#FF8A4C] font-medium">
              {counts.trash}
            </span>
          )}
        </button>
      </nav>

      {/* Quiet local-first tools footer */}
      <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#161F28] space-y-1.5">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenPinSettings();
          }}
          className="w-full flex items-center gap-2.5 px-3 min-h-[44px] lg:min-h-0 lg:h-9 rounded-xl text-xs font-medium text-[#C5F2F7] hover:text-[#FF8A4C] hover:bg-white/[0.05] transition-colors"
        >
          <Shield className="w-4 h-4 text-[#FF8A4C]" />
          PIN note protette
        </button>

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={onExportBackup}
            className="flex items-center justify-center gap-1.5 min-h-[42px] lg:min-h-0 lg:h-9 rounded-xl bg-[#0A1116] border border-[#00F0FF]/30 text-xs font-medium text-[#00F0FF] hover:border-[#00F0FF] hover:bg-[#00F0FF]/10 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Esporta
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 min-h-[42px] lg:min-h-0 lg:h-9 rounded-xl bg-[#140D09] border border-[#FF8A4C]/35 text-xs font-medium text-[#FF8A4C] hover:border-[#FF8A4C] hover:bg-[#FF8A4C]/10 transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Importa
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json,text/plain,*/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportBackup(file);
                e.target.value = '';
                onCloseMobile();
              }
            }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block shrink-0 h-[calc(100vh-4rem)] sticky top-16">
        {content}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-black/80 backdrop-blur-xs"
          onClick={onCloseMobile}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            {content}
          </div>
        </div>
      )}
    </>
  );
};
