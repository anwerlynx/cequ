import React, { useEffect, useRef, useState, useCallback } from 'react';
import { PenTool, Highlighter, Eraser, Undo2, Trash2, Eye, EyeOff, Check } from 'lucide-react';
import { DrawingStroke, StrokePoint } from '../types/quiz';

interface QuestionDrawingCanvasProps {
  strokes: DrawingStroke[];
  onChangeStrokes: (next: DrawingStroke[]) => void;
  isDrawingMode: boolean;
  onToggleDrawingMode: () => void;
  isArabic: boolean;
  showControls?: boolean;
  tool?: 'pen' | 'highlighter' | 'eraser';
  onChangeTool?: (tool: 'pen' | 'highlighter' | 'eraser') => void;
  color?: string;
  onChangeColor?: (color: string) => void;
  showStrokes?: boolean;
  onToggleShowStrokes?: () => void;
}

const COLORS = ['#ef4444', '#f59e0b', '#00bcff'];

export const QuestionDrawingCanvas: React.FC<QuestionDrawingCanvasProps> = ({
  strokes,
  onChangeStrokes,
  isDrawingMode,
  onToggleDrawingMode,
  isArabic,
  showControls = true,
  tool: controlledTool,
  onChangeTool,
  color: controlledColor,
  onChangeColor,
  showStrokes: controlledShowStrokes,
  onToggleShowStrokes,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [internalTool, setInternalTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [internalColor, setInternalColor] = useState<string>(COLORS[0]);
  const [internalShowStrokes, setInternalShowStrokes] = useState(true);

  const tool = controlledTool ?? internalTool;
  const setTool = (next: 'pen' | 'highlighter' | 'eraser') => {
    if (onChangeTool) onChangeTool(next);
    else setInternalTool(next);
  };
  const color = controlledColor ?? internalColor;
  const setColor = (next: string) => {
    if (onChangeColor) onChangeColor(next);
    else setInternalColor(next);
  };
  const showStrokes = controlledShowStrokes ?? internalShowStrokes;
  const toggleShowStrokes = () => {
    if (onToggleShowStrokes) onToggleShowStrokes();
    else setInternalShowStrokes(prev => !prev);
  };

  const activeStrokeRef = useRef<DrawingStroke | null>(null);
  const isPointerDownRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const drawAllStrokes = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);

    if (!showStrokes) {
      ctx.restore();
      return;
    }

    const allToRender = activeStrokeRef.current
      ? [...strokes, activeStrokeRef.current]
      : strokes;

    for (const st of allToRender) {
      if (!st.points || st.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = st.color;
      ctx.globalAlpha = st.tool === 'highlighter' ? 0.35 : isDrawingMode ? 1 : 0.72;
      ctx.lineWidth = st.width;

      ctx.beginPath();
      const p0 = st.points[0];
      ctx.moveTo(p0.x * rect.width, p0.y * rect.height);
      if (st.points.length === 1) {
        ctx.lineTo(p0.x * rect.width + 0.5, p0.y * rect.height + 0.5);
      } else {
        for (let i = 1; i < st.points.length; i++) {
          ctx.lineTo(st.points[i].x * rect.width, st.points[i].y * rect.height);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }, [strokes, showStrokes, isDrawingMode]);

  useEffect(() => {
    const id = requestAnimationFrame(drawAllStrokes);
    return () => cancelAnimationFrame(id);
  }, [drawAllStrokes]);

  useEffect(() => {
    const handleResize = () => {
      requestAnimationFrame(drawAllStrokes);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [drawAllStrokes]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const eraseAtPoint = (pt: StrokePoint) => {
    const threshold = 0.035;
    const filtered = strokes.filter(st =>
      !st.points.some(p => Math.hypot(p.x - pt.x, p.y - pt.y) < threshold)
    );
    if (filtered.length !== strokes.length) {
      onChangeStrokes(filtered);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode) return;
    // Palm rejection: pen and mouse draw; finger (touch) scrolls without drawing!
    if (e.pointerType === 'touch') return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    isPointerDownRef.current = true;

    if (tool === 'eraser') {
      eraseAtPoint(pt);
      return;
    }

    activeStrokeRef.current = {
      tool,
      color,
      width: tool === 'highlighter' ? 14 : 2.5,
      points: [pt],
    };
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(drawAllStrokes);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode || !isPointerDownRef.current) return;
    if (e.pointerType === 'touch') return;

    const pt = getNormalizedPoint(e);
    if (!pt) return;

    if (tool === 'eraser') {
      eraseAtPoint(pt);
      return;
    }

    if (activeStrokeRef.current) {
      activeStrokeRef.current.points.push(pt);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(drawAllStrokes);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    if (activeStrokeRef.current && activeStrokeRef.current.points.length > 0) {
      onChangeStrokes([...strokes, activeStrokeRef.current]);
      activeStrokeRef.current = null;
    }
  };

  return (
    <>
      {/* Transparent Canvas Overlay over Question + Options */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: isDrawingMode ? 'pan-y' : 'auto' }}
        className={`absolute inset-0 w-full h-full z-20 rounded-xl ${
          isDrawingMode ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
        }`}
      />

      {/* Floating Pen Toolbar & 48px "رسم / تم" Button */}
      {showControls && (
        <div className="fixed bottom-16 sm:bottom-20 end-3 sm:end-6 z-40 flex items-center justify-end gap-2 max-w-[calc(100vw-1.5rem)] flex-wrap">
          {isDrawingMode && (
            <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-700 shadow-xl backdrop-blur-sm animate-fade-in">
              <button
                type="button"
                onClick={() => setTool('pen')}
                className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                  tool === 'pen' ? 'bg-zinc-900 text-white dark:bg-[#00bcff] dark:text-zinc-950' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
                title={isArabic ? 'قلم' : 'Pen'}
              >
                <PenTool className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setTool('highlighter')}
                className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                  tool === 'highlighter' ? 'bg-zinc-900 text-white dark:bg-[#00bcff] dark:text-zinc-950' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
                title={isArabic ? 'هايلايتر' : 'Highlighter'}
              >
                <Highlighter className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setTool('eraser')}
                className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                  tool === 'eraser' ? 'bg-rose-600 text-white' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
                title={isArabic ? 'ممحاة' : 'Eraser'}
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>

              <span className="w-px h-4 bg-zinc-200 dark:bg-zinc-700 mx-0.5" />

              {COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setColor(c);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                    color === c && tool !== 'eraser' ? 'scale-125 ring-2 ring-zinc-900 dark:ring-white' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}

              <span className="w-px h-4 bg-zinc-200 dark:bg-zinc-700 mx-0.5" />

              <button
                type="button"
                disabled={strokes.length === 0}
                onClick={() => onChangeStrokes(strokes.slice(0, -1))}
                className="p-1.5 rounded-full text-zinc-500 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                title={isArabic ? 'تراجع' : 'Undo'}
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                disabled={strokes.length === 0}
                onClick={() => onChangeStrokes([])}
                className="p-1.5 rounded-full text-rose-500 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                title={isArabic ? 'مسح الكل' : 'Clear all'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Eye Toggle when strokes exist & Drawing Mode is OFF */}
          {!isDrawingMode && strokes.length > 0 && (
            <button
              type="button"
              onClick={toggleShowStrokes}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              title={showStrokes ? (isArabic ? 'إخفاء الرسم' : 'Hide marks') : (isArabic ? 'إظهار الرسم' : 'Show marks')}
            >
              {showStrokes ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          )}

          {/* 48px Floating Pen / Done Button */}
          <button
            type="button"
            onClick={onToggleDrawingMode}
            className={`h-12 px-3.5 rounded-full shadow-xl flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer transition-all ${
              isDrawingMode
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-zinc-900 hover:bg-zinc-800 dark:bg-[#00bcff] dark:hover:bg-[#00a8e8] text-white dark:text-zinc-950'
            }`}
            title={isArabic ? 'وضع الرسم بالقلم (D)' : 'Drawing Mode (D)'}
          >
            {isDrawingMode ? (
              <>
                <Check className="w-4 h-4" />
                <span>{isArabic ? 'تم' : 'Done'}</span>
              </>
            ) : (
              <>
                <PenTool className="w-4 h-4" />
                <span>{isArabic ? 'رسم' : 'Draw'}</span>
              </>
            )}
          </button>
        </div>
      )}
    </>
  );
};
