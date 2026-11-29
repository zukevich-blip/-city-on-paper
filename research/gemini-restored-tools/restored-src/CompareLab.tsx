import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Columns2,
  ExternalLink,
  Layers,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ArchiveWork } from '../types';
import heroLithoImg from '../assets/images/hero_lithograph_paris_1795428924460.jpg';
import modernPhotoImg from '../assets/images/compare_modern_colonnade_1795428925754.jpg';

type CompareMode = 'wipe' | 'opacity' | 'side';

interface CompareLabProps {
  selectedWork: ArchiveWork | null;
  onResetWork: () => void;
  compact?: boolean;
  hideReset?: boolean;
  modernImageUrl?: string | null;
  modernTitle?: string;
  modernCredit?: string;
  modernSourceLabel?: string;
}

export function CompareLab({
  selectedWork,
  onResetWork,
  compact = false,
  hideReset = false,
  modernImageUrl = null,
  modernTitle,
  modernCredit,
  modernSourceLabel,
}: CompareLabProps) {
  const [mode, setMode] = useState<CompareMode>('wipe');
  const [slider, setSlider] = useState<number>(52);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [userPhotoUrl, setUserPhotoUrl] = useState<string | null>(null);
  const [userPhotoName, setUserPhotoName] = useState<string>('');
  const [leftFailed, setLeftFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [isDraggingWipe, setIsDraggingWipe] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(null);

  // Critical fix: reset failure/zoom/pan whenever the selected archival work changes
  useEffect(() => {
    setLeftFailed(false);
    setRetryKey(0);
    setPan({ x: 0, y: 0 });
  }, [selectedWork?.id]);

  // Reset pan when returning to 100% zoom
  useEffect(() => {
    if (zoom <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, [zoom]);

  const isArchivalLeft = Boolean(selectedWork);
  const leftSrc = selectedWork ? selectedWork.imageUrl : heroLithoImg;
  const leftBadge = isArchivalLeft ? 'Подлинный архивный лист' : 'Синтетический демонстрационный макет';
  const leftTitle = selectedWork
    ? `${selectedWork.city} — ${selectedWork.title}`
    : 'Демонстрационный макет · неоклассическая колоннада (синтетическое изображение)';
  const leftCredit = selectedWork
    ? `${selectedWork.artist} · ${selectedWork.dateText} · ${selectedWork.techniqueDetail} · ${selectedWork.sourceInstitution} · ${selectedWork.rights}`
    : 'Синтетический демонстрационный материал для показа шторки сравнения. Не является подлинным музейным экспонатом.';

  const rightSrc = userPhotoUrl || modernImageUrl || modernPhotoImg;
  const rightBadge = userPhotoUrl
    ? 'Локальное фото посетителя'
    : modernImageUrl
      ? modernSourceLabel || 'Современный ракурс'
      : 'Синтетический демонстрационный макет';
  const rightTitle = userPhotoUrl
    ? `Локальная фотография: ${userPhotoName}`
    : modernImageUrl
      ? modernTitle || `${selectedWork?.city || 'Город'} сегодня`
      : 'Демонстрационный макет · современный вид колоннады (синтетическое изображение)';
  const rightCredit = userPhotoUrl
    ? 'Файл открыт локально в вашем браузере и не передаётся на сервер.'
    : modernImageUrl
      ? modernCredit || 'Открытый современный снимок по координатам объекта (Panoramax / Wikimedia Commons).'
      : 'Синтетический демонстрационный кадр · ракурс и точка съёмки не совпадают геометрически. Загрузите собственное фото или выберите лист из Салона.';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (userPhotoUrl) {
      URL.revokeObjectURL(userPhotoUrl);
    }
    const url = URL.createObjectURL(file);
    setUserPhotoUrl(url);
    setUserPhotoName(file.name);
  };

  const handleClearUserPhoto = () => {
    if (userPhotoUrl) {
      URL.revokeObjectURL(userPhotoUrl);
    }
    setUserPhotoUrl(null);
    setUserPhotoName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const cycleZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.round((prev + delta) * 10) / 10;
      return Math.min(2.2, Math.max(1, next));
    });
  };

  const updateWipeFromClientX = (clientX: number) => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.round(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
    setSlider(pct);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode === 'wipe') {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setIsDraggingWipe(true);
      updateWipeFromClientX(e.clientX);
    } else if (zoom > 1) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setIsPanning(true);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingWipe && mode === 'wipe') {
      updateWipeFromClientX(e.clientX);
    } else if (isPanning && panStartRef.current && zoom > 1) {
      const maxOffset = (zoom - 1) * 160;
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      setPan({
        x: Math.min(maxOffset, Math.max(-maxOffset, panStartRef.current.panX + dx)),
        y: Math.min(maxOffset, Math.max(-maxOffset, panStartRef.current.panY + dy)),
      });
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingWipe || isPanning) {
      try {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore when synthetic events don't hold capture
      }
      setIsDraggingWipe(false);
      setIsPanning(false);
      panStartRef.current = null;
    }
  };

  const imgTransformStyle = {
    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
  };

  const leftImgClass = isArchivalLeft
    ? 'w-full h-full object-contain bg-[#EBE6DF] transition-transform duration-150'
    : 'w-full h-full object-cover transition-transform duration-150';

  const renderArchivalError = () => (
    <div
      className="w-full h-full bg-[#EBE6DF] flex flex-col items-center justify-center p-6 text-center"
      role="alert"
    >
      <AlertTriangle className="w-6 h-6 text-[#9A3412] mb-2" aria-hidden="true" />
      <p className="font-serif text-lg font-semibold text-[#1C1917] max-w-md">
        Архивное изображение не загрузилось
      </p>
      <p className="mt-1 text-xs text-[#57534E] max-w-md leading-relaxed">
        Подмена демонстрационным макетом отключена. Вы можете повторить загрузку или открыть первоисточник в каталоге хранителя.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLeftFailed(false);
            setRetryKey((k) => k + 1);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[36px] text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Повторить загрузку
        </button>
        {selectedWork?.pageUrl && (
          <a
            href={selectedWork.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[36px] text-xs font-medium border border-[#1C1917] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FBF9F5] transition-colors"
          >
            Каталог хранителя
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CEBE] pb-3">
        <div className="inline-flex items-center gap-1 bg-[#EBE6DF] p-1" role="tablist" aria-label="Режим сравнения">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'wipe'}
            onClick={() => setMode('wipe')}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-[34px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'wipe'
                ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            Шторка
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'opacity'}
            onClick={() => setMode('opacity')}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-[34px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'opacity'
                ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            Наложение
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'side'}
            onClick={() => setMode('side')}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-[34px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'side'
                ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            Рядом
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact && (
            <>
              <div className="inline-flex items-center border border-[#D6CEBE] bg-[#FBF9F5]">
                <button
                  type="button"
                  onClick={() => cycleZoom(-0.3)}
                  disabled={zoom <= 1}
                  aria-label="Уменьшить масштаб"
                  className="px-3 min-h-[44px] sm:min-h-[34px] text-[#57534E] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-mono tabular-nums text-[#292524]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => cycleZoom(0.3)}
                  disabled={zoom >= 2.2}
                  aria-label="Увеличить масштаб"
                  className="px-3 min-h-[44px] sm:min-h-[34px] text-[#57534E] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[34px] text-xs font-medium border border-[#1C1917] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FBF9F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Своё фото
          </button>

          {!hideReset && (userPhotoUrl || selectedWork) && (
            <button
              type="button"
              onClick={() => {
                handleClearUserPhoto();
                onResetWork();
                setLeftFailed(false);
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="inline-flex items-center gap-1 px-3 min-h-[44px] sm:min-h-[34px] text-xs text-[#57534E] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Сбросить
            </button>
          )}
        </div>
      </div>

      {mode === 'side' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <figure className="border border-[#D6CEBE] bg-[#EBE6DF] overflow-hidden">
            <div
              className={`aspect-[16/10] overflow-hidden ${zoom > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : ''}`}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
            >
              {isArchivalLeft && leftFailed ? (
                renderArchivalError()
              ) : (
                <img
                  key={`${leftSrc}-${retryKey}`}
                  src={leftSrc}
                  alt={leftTitle}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (isArchivalLeft) setLeftFailed(true);
                  }}
                  style={imgTransformStyle}
                  className={leftImgClass}
                />
              )}
            </div>
          </figure>
          <figure className="border border-[#D6CEBE] bg-[#EBE6DF] overflow-hidden">
            <div
              className={`aspect-[16/10] overflow-hidden ${zoom > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : ''}`}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
            >
              <img
                src={rightSrc}
                alt={rightTitle}
                referrerPolicy="no-referrer"
                style={imgTransformStyle}
                className="w-full h-full object-contain bg-[#EBE6DF] transition-transform duration-150"
              />
            </div>
          </figure>
        </div>
      ) : (
        <div className="space-y-3">
          <div
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            className={`relative aspect-[16/10] w-full overflow-hidden border border-[#D6CEBE] bg-[#EBE6DF] select-none touch-none ${
              mode === 'wipe'
                ? 'cursor-ew-resize'
                : zoom > 1
                  ? 'cursor-grab active:cursor-grabbing'
                  : 'cursor-default'
            }`}
          >
            {/* Base layer: Contemporary / Right */}
            <img
              src={rightSrc}
              alt={rightTitle}
              referrerPolicy="no-referrer"
              draggable={false}
              style={imgTransformStyle}
              className={`absolute inset-0 w-full h-full ${userPhotoUrl ? 'object-contain bg-[#EBE6DF]' : 'object-cover'} transition-transform duration-150`}
            />

            {/* Top layer: Historical / Left */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={
                mode === 'wipe'
                  ? { clipPath: `inset(0 ${100 - slider}% 0 0)` }
                  : { opacity: slider / 100 }
              }
            >
              {isArchivalLeft && leftFailed ? (
                renderArchivalError()
              ) : (
                <img
                  key={`${leftSrc}-${retryKey}`}
                  src={leftSrc}
                  alt={leftTitle}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => {
                    if (isArchivalLeft) setLeftFailed(true);
                  }}
                  style={imgTransformStyle}
                  className={leftImgClass}
                />
              )}
            </div>

            {mode === 'wipe' && (
              <div
                className="absolute top-0 bottom-0 w-px bg-[#FBF9F5] shadow-[0_0_0_1px_rgba(28,25,23,0.45)] pointer-events-none"
                style={{ left: `${slider}%` }}
                aria-hidden="true"
              >
                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 bg-[#1C1917]/90 text-[#FBF9F5] flex items-center justify-center text-xs font-mono border border-[#FBF9F5]/70">
                  ⇄
                </div>
              </div>
            )}

            <div className="absolute bottom-2.5 left-2.5 bg-[#1C1917]/85 text-[#FBF9F5] px-2.5 py-1 text-[11px] tracking-wide pointer-events-none max-w-[46%] truncate">
              {isArchivalLeft ? 'Тогда · подлинник' : 'Тогда · демо-макет'}
            </div>
            <div className="absolute bottom-2.5 right-2.5 bg-[#1C1917]/85 text-[#FBF9F5] px-2.5 py-1 text-[11px] tracking-wide pointer-events-none max-w-[46%] truncate">
              {userPhotoUrl
                ? 'Сейчас · ваше фото'
                : modernImageUrl
                  ? `Сейчас · ${modernSourceLabel || 'открытый ракурс'}`
                  : 'Сейчас · демо-макет'}
            </div>
          </div>

          <div className="flex items-center gap-4 min-h-[44px]">
            <label
              htmlFor={compact ? 'hero-compare-range' : 'lab-compare-range'}
              className="text-xs text-[#57534E] whitespace-nowrap shrink-0"
            >
              {mode === 'wipe' ? 'Положение шторки' : 'Прозрачность листа'}
            </label>
            <input
              id={compact ? 'hero-compare-range' : 'lab-compare-range'}
              type="range"
              min={0}
              max={100}
              value={slider}
              onChange={(e) => setSlider(Number(e.target.value))}
              className="w-full h-11 accent-[#9A3412] cursor-pointer"
            />
            <span className="text-xs font-mono tabular-nums text-[#292524] w-10 text-right shrink-0">
              {slider}%
            </span>
          </div>
          {mode === 'wipe' && (
            <p className="text-[11px] text-[#78716C]">
              Подсказка: шторку можно перетягивать пальцем или мышью прямо по изображению.
            </p>
          )}
        </div>
      )}

      {/* Two independently readable image credits with explicit demo vs archival provenance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#D6CEBE]/70 text-xs text-[#57534E]">
        <div>
          <p className="font-medium text-[#1C1917]">
            Левая сторона · <span className={isArchivalLeft ? 'text-[#14532D]' : 'text-[#9A3412]'}>{leftBadge}</span>
          </p>
          <p className="mt-0.5 leading-relaxed text-[#292524]">{leftTitle}</p>
          <p className="mt-1 text-[11px] text-[#78716C] leading-relaxed">{leftCredit}</p>
        </div>
        <div>
          <p className="font-medium text-[#1C1917]">
            Правая сторона · <span className={userPhotoUrl || modernImageUrl ? 'text-[#14532D]' : 'text-[#9A3412]'}>{rightBadge}</span>
          </p>
          <p className="mt-0.5 leading-relaxed text-[#292524]">{rightTitle}</p>
          <p className="mt-1 text-[11px] text-[#78716C] leading-relaxed">{rightCredit}</p>
        </div>
      </div>

      <p className="text-xs text-[#78716C] leading-relaxed">
        Примечание по достоверности ракурса: точное геометрическое совмещение камер не подтверждено; сравнение предназначено для визуального наблюдения за изменениями городской среды и архитектуры.
      </p>
    </div>
  );
}
