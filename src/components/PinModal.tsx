import React, { useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';

interface PinModalProps {
  isOpen: boolean;
  mode: 'unlock' | 'change';
  currentPin: string;
  onClose: () => void;
  onSuccess: (newPin?: string) => void;
}

export const PinModal: React.FC<PinModalProps> = ({
  isOpen,
  mode,
  currentPin,
  onClose,
  onSuccess,
}) => {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'unlock') {
      if (input === currentPin) {
        setInput('');
        setError('');
        onSuccess();
      } else {
        setError('PIN non corretto. Suggerimento predefinito: 1234');
      }
    } else {
      if (!/^\d{4}$/.test(input)) {
        setError('Inserisci esattamente 4 cifre numeriche.');
        return;
      }
      setInput('');
      setError('');
      onSuccess(input);
    }
  };

  return (
    <div
      data-modal-open="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#0A0D12] border border-[#FF8A4C]/45 shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            {mode === 'unlock' ? (
              <Lock className="w-4 h-4 text-[#FF8A4C]" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#00F0FF]" />
            )}
            <h2 className="font-display text-base font-semibold text-[#ECFEFF]">
              {mode === 'unlock' ? 'Sblocca nota protetta' : 'Imposta PIN note private'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded-xl text-[#89B3BF] hover:text-[#ECFEFF] hover:bg-white/5 inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#9CD3DE] mb-4 leading-relaxed">
          {mode === 'unlock'
            ? 'Inserisci il PIN a 4 cifre per aprire questa nota (predefinito: 1234).'
            : 'Scegli un nuovo PIN a 4 cifre per proteggere le tue note riservate su questo dispositivo.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            autoFocus
            value={input}
            onChange={(e) => {
              setInput(e.target.value.replace(/\D/g, '').slice(0, 4));
              setError('');
            }}
            placeholder="••••"
            className="w-full h-13 rounded-xl bg-black border border-[#00F0FF]/45 text-center font-mono text-2xl tracking-[0.55em] text-[#00F0FF] focus:outline-none focus:border-[#00F0FF]"
          />
          {error && <p className="text-xs font-medium text-[#FF8A4C]">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-xl text-sm text-[#9CD3DE] hover:bg-white/5 transition-colors"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-5 rounded-xl text-sm font-bold bg-[#FF8A4C] text-black hover:bg-[#FFA370] transition-colors"
            >
              {mode === 'unlock' ? 'Sblocca' : 'Salva PIN'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
