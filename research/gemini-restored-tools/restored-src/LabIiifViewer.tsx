import { useEffect, useMemo, useRef, useState } from 'react';
import OpenSeadragon from 'openseadragon';
import {
  BookmarkPlus,
  Columns2,
  ExternalLink,
  Link2,
  Link2Off,
  Maximize2,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ArchiveWork } from '../types';
import { CURATED_IIIF_ITEMS, type CuratedIiifItem, type DetailHotspot } from './labData';
import { resolveIiifUniversal } from '../utils/staticFallback';

interface IiifResolution {
  available: boolean;
  tier: 'master' | 'large' | 'reference' | 'none';
  infoUrl: string | null;
  width: number | null;
  height: number | null;
  tileSize: number | null;
  provider: string;
  note: string;
}

interface LabIiifViewerProps {
  works: ArchiveWork[];
  externalWork: ArchiveWork | null;
  onClearExternalWork: () => void;
}

const CUSTOM_HOTSPOTS_KEY = 'city-on-paper:lab-iiif-hotspots:v1';

export function LabIiifViewer({ works, externalWork, onClearExternalWork }: LabIiifViewerProps) {
  const leftContainerRef = useRef<HTMLDivElement | null>(null);
  const rightContainerRef = useRef<HTMLDivElement | null>(null);
  const leftOsdRef = useRef<OpenSeadragon.Viewer | null>(null);
  const rightOsdRef = useRef<OpenSeadragon.Viewer | null>(null);
  const syncingRef = useRef(false);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(CURATED_IIIF_ITEMS[0].id);
  const [rightPresetId, setRightPresetId] = useState<string>(CURATED_IIIF_ITEMS[2].id);
  const [selectedCatalogWorkId, setSelectedCatalogWorkId] = useState<string>('');
  const [dualMode, setDualMode] = useState(false);
  const [syncLocked, setSyncLocked] = useState(true);

  const [resolved, setResolved] = useState<IiifResolution | null>(null);
  const [resolving, setResolving] = useState(false);
  const [osdReady, setOsdReady] = useState(false);
  const [osdLoadMs, setOsdLoadMs] = useState<number | null>(null);
  const [zoomFactor, setZoomFactor] = useState<number>(1);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [newHotspotLabel, setNewHotspotLabel] = useState('');

  const [customHotspots, setCustomHotspots] = useState<Record<string, DetailHotspot[]>>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_HOTSPOTS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, DetailHotspot[]>) : {};
    } catch {
      return {};
    }
  });

  // Sync externalWork passed from Experiment 1 MapLibre
  useEffect(() => {
    if (externalWork) {
      setSelectedCatalogWorkId(externalWork.id);
    }
  }, [externalWork]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_HOTSPOTS_KEY, JSON.stringify(customHotspots));
    } catch {
      // Ignore storage quota errors
    }
  }, [customHotspots]);

  const locCatalogWorks = useMemo(
    () => works.filter((w) => w.imageUrl.includes('tile.loc.gov')).slice(0, 80),
    [works]
  );

  const activeCatalogWork = useMemo(() => {
    if (!selectedCatalogWorkId) return null;
    return works.find((w) => w.id === selectedCatalogWorkId) || null;
  }, [works, selectedCatalogWorkId]);

  const activePreset: CuratedIiifItem = useMemo(
    () => CURATED_IIIF_ITEMS.find((i) => i.id === selectedPresetId) || CURATED_IIIF_ITEMS[0],
    [selectedPresetId]
  );

  const rightPreset: CuratedIiifItem = useMemo(
    () => CURATED_IIIF_ITEMS.find((i) => i.id === rightPresetId) || CURATED_IIIF_ITEMS[2],
    [rightPresetId]
  );

  // Resolve IIIF info.json dynamically whenever a catalog work is chosen
  useEffect(() => {
    if (!activeCatalogWork) {
      setResolved({
        available: true,
        tier: 'master',
        infoUrl: activePreset.infoUrl,
        width: activePreset.nativeWidth,
        height: activePreset.nativeHeight,
        tileSize: 512,
        provider: activePreset.sourceInstitution,
        note: 'Подлинный IIIF 2.0 мастер-скан (без искусственного повышения разрешения)',
      });
      return;
    }

    let alive = true;
    setResolving(true);
    resolveIiifUniversal(activeCatalogWork.imageUrl)
      .then((data) => {
        if (!alive) return;
        setResolved(data);
        setResolving(false);
      })
      .catch(() => {
        if (!alive) return;
        setResolved({
          available: false,
          tier: 'none',
          infoUrl: null,
          width: null,
          height: null,
          tileSize: null,
          provider: activeCatalogWork.sourceInstitution,
          note: 'Ошибка автопоиска IIIF; открыт прямой файл оригинала.',
        });
        setResolving(false);
      });

    return () => {
      alive = false;
    };
  }, [activeCatalogWork, activePreset]);

  const activeItemKey = activeCatalogWork ? activeCatalogWork.id : activePreset.id;
  const activeTileSource = useMemo(() => {
    if (resolved?.available && resolved.infoUrl) return resolved.infoUrl;
    if (activeCatalogWork) return { type: 'image', url: activeCatalogWork.imageUrl };
    return activePreset.infoUrl;
  }, [resolved, activeCatalogWork, activePreset]);

  // Mount Left (Main) OpenSeadragon Viewer
  useEffect(() => {
    if (!leftContainerRef.current) return;
    setOsdReady(false);
    setActiveHotspotId(null);
    const t0 = performance.now();

    const viewer = OpenSeadragon({
      element: leftContainerRef.current,
      tileSources: activeTileSource,
      crossOriginPolicy: false,
      imageLoaderLimit: 2,
      preload: false,
      showNavigationControl: false,
      animationTime: 0.45,
      maxZoomPixelRatio: 1.5, // Allow inspecting native source pixels without extreme synthetic blur
      minZoomImageRatio: 0.8,
      visibilityRatio: 0.6,
      gestureSettingsTouch: {
        pinchToZoom: true,
        flickEnabled: true,
        dblClickToZoom: true,
      },
    });

    leftOsdRef.current = viewer;

    viewer.addHandler('open', () => {
      setOsdReady(true);
      setOsdLoadMs(Math.round(performance.now() - t0));
      setZoomFactor(Number(viewer.viewport.getZoom(true).toFixed(2)));
    });

    viewer.addHandler('zoom', () => {
      setZoomFactor(Number(viewer.viewport.getZoom(true).toFixed(2)));
    });

    viewer.addHandler('viewport-change', () => {
      if (!syncLocked || syncingRef.current || !rightOsdRef.current) return;
      syncingRef.current = true;
      try {
        const center = viewer.viewport.getCenter(true);
        const zoom = viewer.viewport.getZoom(true);
        rightOsdRef.current.viewport.zoomTo(zoom, undefined, true);
        rightOsdRef.current.viewport.panTo(center, true);
      } finally {
        syncingRef.current = false;
      }
    });

    return () => {
      viewer.destroy();
      leftOsdRef.current = null;
    };
  }, [activeTileSource, syncLocked]);

  // Mount Right OpenSeadragon Viewer in Dual-Pane Sync Comparison Mode
  useEffect(() => {
    if (!dualMode || !rightContainerRef.current) return;

    const viewer = OpenSeadragon({
      element: rightContainerRef.current,
      tileSources: rightPreset.infoUrl,
      crossOriginPolicy: false,
      imageLoaderLimit: 2,
      preload: false,
      showNavigationControl: false,
      animationTime: 0.45,
      maxZoomPixelRatio: 1.5,
      minZoomImageRatio: 0.8,
      visibilityRatio: 0.6,
      gestureSettingsTouch: {
        pinchToZoom: true,
        flickEnabled: true,
        dblClickToZoom: true,
      },
    });

    rightOsdRef.current = viewer;

    viewer.addHandler('viewport-change', () => {
      if (!syncLocked || syncingRef.current || !leftOsdRef.current) return;
      syncingRef.current = true;
      try {
        const center = viewer.viewport.getCenter(true);
        const zoom = viewer.viewport.getZoom(true);
        leftOsdRef.current.viewport.zoomTo(zoom, undefined, true);
        leftOsdRef.current.viewport.panTo(center, true);
      } finally {
        syncingRef.current = false;
      }
    });

    return () => {
      viewer.destroy();
      rightOsdRef.current = null;
    };
  }, [dualMode, rightPreset.infoUrl, syncLocked]);

  const allHotspots: DetailHotspot[] = useMemo(() => {
    const base = activeCatalogWork ? [] : activePreset.hotspots;
    const saved = customHotspots[activeItemKey] || [];
    return [...base, ...saved];
  }, [activeCatalogWork, activePreset, customHotspots, activeItemKey]);

  const focusHotspot = (spot: DetailHotspot) => {
    const viewer = leftOsdRef.current;
    if (!viewer) return;
    setActiveHotspotId(spot.id);
    viewer.viewport.fitBounds(new OpenSeadragon.Rect(spot.x, spot.y, spot.w, spot.h), false);
  };

  const handleSaveCurrentRegion = () => {
    const viewer = leftOsdRef.current;
    const label = newHotspotLabel.trim();
    if (!viewer || !label) return;
    const bounds = viewer.viewport.getBounds(true);
    const created: DetailHotspot = {
      id: `user-${Date.now()}`,
      label,
      note: 'Пользовательская область изучения (сохранена локально в браузере)',
      x: Number(bounds.x.toFixed(4)),
      y: Number(bounds.y.toFixed(4)),
      w: Number(bounds.width.toFixed(4)),
      h: Number(bounds.height.toFixed(4)),
    };
    setCustomHotspots((prev) => ({
      ...prev,
      [activeItemKey]: [...(prev[activeItemKey] || []), created],
    }));
    setNewHotspotLabel('');
    setActiveHotspotId(created.id);
  };

  const handleDeleteCustomHotspot = (spotId: string) => {
    setCustomHotspots((prev) => ({
      ...prev,
      [activeItemKey]: (prev[activeItemKey] || []).filter((s) => s.id !== spotId),
    }));
  };

  const activeMeta = activeCatalogWork
    ? {
        title: activeCatalogWork.title,
        city: activeCatalogWork.city,
        year: activeCatalogWork.dateText,
        artist: activeCatalogWork.artist,
        rights: activeCatalogWork.rights,
        sourceInstitution: activeCatalogWork.sourceInstitution,
        pageUrl: activeCatalogWork.pageUrl,
      }
    : {
        title: activePreset.label,
        city: activePreset.city,
        year: activePreset.year,
        artist: activePreset.artist,
        rights: activePreset.rights,
        sourceInstitution: activePreset.sourceInstitution,
        pageUrl: activePreset.pageUrl,
      };

  const megapixels =
    resolved?.width && resolved?.height
      ? ((resolved.width * resolved.height) / 1_000_000).toFixed(1)
      : null;

  return (
    <div className="space-y-5">
      {/* Selector & Mode Toolbar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pb-4 border-b border-[#D6CEBE]">
        <div className="lg:col-span-5">
          <label className="block text-[11px] uppercase tracking-wider text-[#78716C] mb-1">
            Проверенные IIIF мастер-сканы (без апскейлинга)
          </label>
          <select
            value={activeCatalogWork ? '__custom__' : selectedPresetId}
            onChange={(e) => {
              if (e.target.value !== '__custom__') {
                setSelectedCatalogWorkId('');
                onClearExternalWork();
                setSelectedPresetId(e.target.value);
              }
            }}
            aria-label="Выбрать эталонный IIIF-лист"
            className="w-full min-h-[44px] px-3 py-2 text-xs bg-[#F7F4EE] border border-[#D6CEBE] text-[#1C1917]"
          >
            {activeCatalogWork && (
              <option value="__custom__">
                Из каталога: {activeCatalogWork.city} — {activeCatalogWork.title.slice(0, 48)}
              </option>
            )}
            {CURATED_IIIF_ITEMS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} ({item.nativeWidth}×{item.nativeHeight})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4">
          <label className="block text-[11px] uppercase tracking-wider text-[#78716C] mb-1">
            Или автопоиск IIIF по листу каталога LoC
          </label>
          <select
            value={selectedCatalogWorkId}
            onChange={(e) => {
              setSelectedCatalogWorkId(e.target.value);
              if (!e.target.value) onClearExternalWork();
            }}
            aria-label="Выбрать лист из каталога LoC для автопоиска IIIF"
            className="w-full min-h-[44px] px-3 py-2 text-xs bg-[#F7F4EE] border border-[#D6CEBE] text-[#1C1917]"
          >
            <option value="">Выбрать любой лист Library of Congress…</option>
            {locCatalogWorks.map((w) => (
              <option key={w.id} value={w.id}>
                {w.city} ({w.year || 'б. д.'}) — {w.title.slice(0, 44)}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3 flex items-end gap-2">
          <button
            type="button"
            onClick={() => setDualMode((v) => !v)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] text-xs font-medium border transition-colors cursor-pointer ${
              dualMode
                ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                : 'bg-[#F7F4EE] text-[#1C1917] border-[#D6CEBE] hover:border-[#1C1917]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            {dualMode ? 'Два листа: вкл.' : 'Сравнить 2 листа'}
          </button>
          {dualMode && (
            <button
              type="button"
              onClick={() => setSyncLocked((v) => !v)}
              title={syncLocked ? 'Синхронный зум включён' : 'Синхронный зум выключен'}
              aria-label={syncLocked ? 'Отключить синхронный зум' : 'Включить синхронный зум'}
              className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] border cursor-pointer ${
                syncLocked
                  ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                  : 'bg-[#F7F4EE] text-[#57534E] border-[#D6CEBE]'
              }`}
            >
              {syncLocked ? <Link2 className="w-4 h-4" /> : <Link2Off className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Viewer Controls & Resolution Diagnostics */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-[#F7F4EE] border border-[#D6CEBE] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#1C1917]">
          <span>
            {resolving
              ? 'Поиск IIIF info.json…'
              : resolved?.available
              ? `IIIF 2.0 (${resolved.tier.toUpperCase()}) · ${resolved.width}×${resolved.height} px (${megapixels} МП)`
              : 'Прямой файл без IIIF'}
          </span>
          <span className="text-[#57534E]">Масштаб: {zoomFactor}×</span>
          {osdLoadMs !== null && <span className="text-[#57534E]">Открыто: {osdLoadMs} мс</span>}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => leftOsdRef.current?.viewport.zoomBy(1.5)}
            aria-label="Увеличить"
            className="inline-flex items-center justify-center min-w-[40px] min-h-[36px] border border-[#D6CEBE] bg-[#FBF9F5] hover:border-[#1C1917] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => leftOsdRef.current?.viewport.zoomBy(0.67)}
            aria-label="Уменьшить"
            className="inline-flex items-center justify-center min-w-[40px] min-h-[36px] border border-[#D6CEBE] bg-[#FBF9F5] hover:border-[#1C1917] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              leftOsdRef.current?.viewport.goHome();
              setActiveHotspotId(null);
            }}
            aria-label="Сбросить масштаб"
            className="inline-flex items-center gap-1 px-2.5 min-h-[36px] border border-[#D6CEBE] bg-[#FBF9F5] hover:border-[#1C1917] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Весь лист
          </button>
        </div>
      </div>

      {/* Dual or Single OpenSeadragon Canvas */}
      <div className={`grid gap-4 ${dualMode ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        <div className="space-y-1.5">
          <div className="relative border border-[#D6CEBE] bg-[#1C1917]">
            <div
              ref={leftContainerRef}
              data-testid="lab-osd-left"
              className="w-full h-[360px] sm:h-[460px]"
            />
            {!osdReady && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#1C1917]/60 text-[#FBF9F5] text-xs pointer-events-none">
                Загрузка тайлов IIIF…
              </div>
            )}
          </div>
          <p className="text-[11px] font-mono text-[#57534E] truncate">
            Лист А: {activeMeta.title}
          </p>
        </div>

        {dualMode && (
          <div className="space-y-1.5">
            <div className="relative border border-[#D6CEBE] bg-[#1C1917]">
              <div
                ref={rightContainerRef}
                data-testid="lab-osd-right"
                className="w-full h-[360px] sm:h-[460px]"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                value={rightPresetId}
                onChange={(e) => setRightPresetId(e.target.value)}
                aria-label="Выбрать второй лист для синхронного сравнения"
                className="w-full min-h-[38px] px-2.5 py-1 text-xs bg-[#F7F4EE] border border-[#D6CEBE] text-[#1C1917]"
              >
                {CURATED_IIIF_ITEMS.map((item) => (
                  <option key={item.id} value={item.id}>
                    Лист Б: {item.label} ({item.nativeWidth}×{item.nativeHeight})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Architectural Detail Hotspots + Provenance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
        <div className="lg:col-span-7 bg-[#F7F4EE] border border-[#D6CEBE] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5">
              <Maximize2 className="w-3.5 h-3.5 text-[#9A3412]" aria-hidden="true" />
              Выделенные архитектурные детали (переход к фрагменту)
            </p>
            <span className="text-[11px] font-mono text-[#78716C]">{allHotspots.length} фрагм.</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {allHotspots.map((spot) => {
              const isUser = spot.id.startsWith('user-');
              const active = activeHotspotId === spot.id;
              return (
                <div key={spot.id} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => focusHotspot(spot)}
                    className={`px-3 min-h-[40px] sm:min-h-[34px] text-xs border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                        : 'bg-[#FBF9F5] text-[#1C1917] border-[#D6CEBE] hover:border-[#1C1917]'
                    }`}
                  >
                    {spot.label}
                  </button>
                  {isUser && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomHotspot(spot.id)}
                      aria-label={`Удалить метку ${spot.label}`}
                      className="min-h-[40px] sm:min-h-[34px] px-2 border-y border-r border-[#D6CEBE] bg-[#FBF9F5] text-[#78716C] hover:text-[#9A3412] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {activeHotspotId && (
            <p className="text-xs text-[#57534E] border-l-2 border-[#9A3412] pl-3">
              {allHotspots.find((h) => h.id === activeHotspotId)?.note}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#D6CEBE]">
            <input
              type="text"
              value={newHotspotLabel}
              onChange={(e) => setNewHotspotLabel(e.target.value)}
              placeholder="Наведите масштаб на деталь и подпишите фрагмент…"
              aria-label="Название новой архитектурной детали"
              className="flex-1 min-h-[42px] px-3 text-xs bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917]"
            />
            <button
              type="button"
              onClick={handleSaveCurrentRegion}
              disabled={!newHotspotLabel.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Сохранить текущий ракурс
            </button>
          </div>
        </div>

        <aside className="lg:col-span-5 bg-[#F7F4EE] border border-[#D6CEBE] p-4 space-y-2.5 text-xs">
          <p className="text-[11px] uppercase tracking-wider text-[#78716C]">
            Первоисточник и атрибуция листа
          </p>
          <p className="font-serif text-lg font-semibold text-[#1C1917] leading-snug">
            {activeMeta.title}
          </p>
          <dl className="divide-y divide-[#EBE6DF] text-xs">
            <div className="py-1.5 flex justify-between gap-2">
              <dt className="text-[#57534E]">Город / дата</dt>
              <dd className="text-[#1C1917] text-right">{activeMeta.city} · {activeMeta.year}</dd>
            </div>
            <div className="py-1.5 flex justify-between gap-2">
              <dt className="text-[#57534E]">Автор / источник</dt>
              <dd className="text-[#1C1917] text-right">{activeMeta.artist}</dd>
            </div>
            <div className="py-1.5 flex justify-between gap-2">
              <dt className="text-[#57534E]">Правовой статус</dt>
              <dd className="text-[#1C1917] text-right">{activeMeta.rights}</dd>
            </div>
            <div className="py-1.5 flex justify-between gap-2">
              <dt className="text-[#57534E]">Режим изображения</dt>
              <dd className="text-[#1C1917] text-right">
                {resolved?.note || 'Подлинный архивный скан без ИИ-апскейлинга'}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#D6CEBE]">
            {activeMeta.pageUrl && (
              <a
                href={activeMeta.pageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#1E3A8A] font-medium hover:underline"
              >
                Карточка музея
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
            {resolved?.infoUrl && (
              <a
                href={resolved.infoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#1C1917] hover:underline font-mono text-[11px]"
              >
                IIIF info.json
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
