import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, RotateCcw, Trash2, Check, X } from 'lucide-react';

interface DrawingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (dataUrl: string) => void;
}

const PEN_COLORS = [
  { name: 'Ciano Acceso', hex: '#00F0FF' },
  { name: 'Pesca Acceso', hex: '#FF8A4C' },
  { name: 'Ghiaccio', hex: '#ECFEFF' },
  { name: 'Menta', hex: '#2EF2C9' },
  { name: 'Corallo', hex: '#FF6B57' },
  { name: 'Albicocca', hex: '#FFB36B' },
];

const STROKE_SIZES = [2, 5, 10];
const CANVAS_BG = '#050608';

export const DrawingModal: React.FC<DrawingModalProps> = ({ isOpen, onClose, onSave }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [penColor, setPenColor] = useState(PEN_COLORS[0].hex);
  const [strokeSize, setStrokeSize] = useState(4);
  const [isEraser, setIsEraser] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);
  const historyRef = useRef<ImageData[]>([]);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 720;
    canvas.height = 1280;
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    setHasStrokes(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const getCoordinates = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = getCoordinates(e);
    lastPointRef.current = point;
    setIsDrawing(true);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    ctx.beginPath();
    ctx.arc(point.x, point.y, (isEraser ? strokeSize * 2.4 : strokeSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? CANVAS_BG : penColor;
    ctx.fill();
    setHasStrokes(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !lastPointRef.current) return;

    const point = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(point.x, point.y);
    ctx.strokeStyle = isEraser ? CANVAS_BG : penColor;
    ctx.lineWidth = isEraser ? strokeSize * 2.4 : strokeSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPointRef.current = point;
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (historyRef.current.length > 25) {
        historyRef.current.shift();
      }
    }
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
    setHasStrokes(historyRef.current.length > 1);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    setHasStrokes(false);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    onSave(dataUrl);
    onClose();
  };

  return (
    <div
      data-modal-open="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl h-[100dvh] sm:h-[94dvh] sm:rounded-2xl bg-[#0A0D12] sm:border border-[#00F0FF]/35 flex flex-col overflow-hidden shadow-2xl pt-[var(--safe-area-inset-top,env(safe-area-inset-top,0px))] sm:pt-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-[#192530] shrink-0">
          <div className="flex items-center gap-2.5">
            <PenTool className="w-4 h-4 text-[#00F0FF]" />
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#ECFEFF]">
              Disegno · <span className="text-[#FF8A4C] font-mono text-xs">9:16</span>
            </h2>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={handleUndo}
              title="Annulla tratto"
              className="min-h-[40px] sm:min-h-0 sm:h-9 px-2.5 sm:px-3 rounded-xl text-xs font-medium text-[#00F0FF] hover:bg-white/5 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Annulla</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              title="Pulisci tela"
              className="min-h-[40px] sm:min-h-0 sm:h-9 px-2.5 sm:px-3 rounded-xl text-xs font-medium text-[#FF8A4C] hover:bg-[#FF8A4C]/12 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Pulisci</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi finestra disegno"
              className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-xl text-[#89B3BF] hover:text-[#ECFEFF] hover:bg-white/5 inline-flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Maximized 9:16 drawing sheet stage */}
        <div className="flex-1 min-h-0 p-2 sm:p-3 bg-black flex items-center justify-center overflow-hidden">
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ containerType: 'size' }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-[min(100cqw,calc(100cqh*9/16))] h-[min(100cqh,calc(100cqw*16/9))] rounded-xl border border-[#1E2E3B] bg-[#050608] touch-none cursor-crosshair block"
            />
          </div>
        </div>

        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 px-4 sm:px-5 py-3 pb-[max(0.75rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))] border-t border-[#192530] bg-[#07090D]">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {/* Ink colors */}
            <div className="flex items-center gap-2">
              {PEN_COLORS.map((c) => {
                const active = !isEraser && penColor === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    aria-label={`Colore ${c.name}`}
                    onClick={() => {
                      setPenColor(c.hex);
                      setIsEraser(false);
                    }}
                    className={`w-8 h-8 sm:w-7 sm:h-7 rounded-full transition-transform ${
                      active
                        ? 'ring-2 ring-offset-2 ring-offset-[#07090D] ring-white scale-110'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>

            <div className="hidden sm:block h-5 w-px bg-[#22303D]" />

            {/* Stroke widths & Eraser */}
            <div className="flex items-center gap-1.5">
              {STROKE_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    setStrokeSize(sz);
                    setIsEraser(false);
                  }}
                  aria-label={`Spessore tratto ${sz}`}
                  className={`h-9 w-9 sm:h-8 sm:w-8 rounded-xl flex items-center justify-center transition-colors ${
                    !isEraser && strokeSize === sz
                      ? 'bg-[#00F0FF]/18 border border-[#00F0FF]/65'
                      : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <span
                    className="rounded-full"
                    style={{
                      width: `${sz + 4}px`,
                      height: `${sz + 4}px`,
                      backgroundColor: penColor,
                    }}
                  />
                </button>
              ))}

              <button
                type="button"
                onClick={() => setIsEraser((v) => !v)}
                className={`h-9 sm:h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  isEraser
                    ? 'bg-[#FF8A4C]/22 text-[#FF8A4C] border border-[#FF8A4C]'
                    : 'text-[#00F0FF] hover:bg-white/5 border border-transparent'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                Gomma
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={!hasStrokes}
            onClick={handleSave}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-xl text-sm font-bold bg-[#00F0FF] text-black hover:bg-[#57F6FF] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            Salva nella nota
          </button>
        </div>
      </div>
    </div>
  );
};
