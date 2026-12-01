import React, { useState } from 'react';
import { ArrowLeft, LayoutGrid, List, Menu, Plus, Search, X } from 'lucide-react';
import { LayoutMode } from '../types/note';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  layoutMode: LayoutMode;
  onToggleLayout: () => void;
  onToggleSidebar: () => void;
  onQuickNewNote: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  searchInputRef,
  layoutMode,
  onToggleLayout,
  onToggleSidebar,
  onQuickNewNote,
}) => {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const openMobileSearch = () => {
    setMobileSearchOpen(true);
    setTimeout(() => searchInputRef.current?.focus(), 40);
  };

  return (
    <header className="sticky top-0 z-30 bg-black/95 backdrop-blur-md border-b border-[#19232C] pt-[var(--safe-area-inset-top,env(safe-area-inset-top,0px))]">
      <div className="h-14 sm:h-16 px-2.5 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
      {/* Mobile full-width expanded search mode */}
      {mobileSearchOpen ? (
        <div className="flex sm:hidden items-center gap-2 w-full">
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen(false);
              onSearchChange('');
            }}
            aria-label="Chiudi ricerca"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#00F0FF] active:bg-white/10 inline-flex items-center justify-center shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="relative flex-1 flex items-center">
            <input
              ref={searchInputRef}
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cerca note, liste o etichette…"
              aria-label="Cerca nelle note"
              className="w-full h-11 rounded-xl bg-[#0B0E14] border border-[#00F0FF]/55 pl-3.5 pr-10 text-sm text-[#ECFEFF] placeholder:text-[#669AA6] focus:outline-none focus:border-[#00F0FF]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Cancella ricerca"
                className="absolute right-1.5 min-h-[36px] min-w-[36px] rounded-lg text-[#FF8A4C] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Zone 1: Menu toggle (mobile) + Single-line Brand Wordmark */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Apri o chiudi menu laterale"
              className="min-h-[44px] min-w-[44px] rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10 inline-flex items-center justify-center transition-colors lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
              <img
                src={`${import.meta.env.BASE_URL}app-icon.svg`}
                alt="Ray D Notes"
                width={32}
                height={32}
                className="w-8 h-8 rounded-lg border border-[#00F0FF]/40 shrink-0 block"
              />
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#ECFEFF]">
                Ray <span className="text-[#00F0FF]">D</span>{' '}
                <span className="text-[#FF8A4C]">Notes</span>
              </span>
            </div>
          </div>

          {/* Zone 2: Desktop/Tablet Central Instant Search */}
          <div className="hidden sm:block flex-1 max-w-2xl">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#00F0FF] absolute left-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cerca note, liste o etichette…"
                aria-label="Cerca nelle note"
                className="w-full h-10 rounded-xl bg-[#0B0E14] border border-[#1E2B36] pl-10 pr-16 text-sm text-[#ECFEFF] placeholder:text-[#6B9AA6] focus:outline-none focus:border-[#00F0FF] transition-colors"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Cancella ricerca"
                  className="absolute right-2 h-8 w-8 rounded-lg text-[#FF8A4C] hover:bg-white/5 inline-flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <kbd className="hidden md:inline-flex items-center justify-center absolute right-3 px-1.5 h-5 rounded border border-[#243440] bg-black font-mono text-[11px] text-[#00F0FF]/75 pointer-events-none">
                  /
                </kbd>
              )}
            </div>
          </div>

          {/* Zone 3: Right Controls (Mobile Search Trigger + Layout Toggle + Desktop CTA) */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={openMobileSearch}
              aria-label="Cerca nelle note"
              className={`sm:hidden min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center transition-colors ${
                searchQuery
                  ? 'text-[#FF8A4C] bg-[#FF8A4C]/15'
                  : 'text-[#00F0FF] active:bg-white/10'
              }`}
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onToggleLayout}
              title={layoutMode === 'grid' ? 'Passa alla vista elenco' : 'Passa alla vista griglia'}
              aria-label={
                layoutMode === 'grid' ? 'Passa alla vista elenco' : 'Passa alla vista griglia'
              }
              className="min-h-[44px] min-w-[44px] sm:h-10 sm:w-10 sm:min-h-0 sm:min-w-0 rounded-xl text-[#00F0FF] hover:text-[#FF8A4C] hover:bg-white/5 active:bg-white/10 inline-flex items-center justify-center transition-colors shrink-0"
            >
              {layoutMode === 'grid' ? (
                <List className="w-5 h-5" />
              ) : (
                <LayoutGrid className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={onQuickNewNote}
              className="hidden sm:inline-flex h-10 px-4 rounded-xl bg-[#FF8A4C] text-black hover:bg-[#FFA370] font-display text-sm font-bold items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.75]" />
              <span>Nuova nota</span>
            </button>
          </div>
        </>
      )}
      </div>
    </header>
  );
};
