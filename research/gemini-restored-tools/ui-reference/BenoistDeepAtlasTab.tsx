import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Compass,
  Download,
  ExternalLink,
  Eye,
  Gavel,
  Map as MapIcon,
  Wrench,
} from 'lucide-react';

interface NicePart {
  part: number;
  label: string;
  collation: string;
  digitizedPageCount: number;
  categoryUrl: string;
}

interface JerseyPlateAudit {
  plateNumber: number;
  status: 'digitized_verified' | 'missing_in_open_digitization';
  section: string;
  caption: string;
  pageUrl: string | null;
  thumbUrl: string | null;
  pixelDimensions: string | null;
  stoneReuseNote: string | null;
}

interface DeepAlbum {
  albumId: string;
  title: string;
  year: string;
  authorsAndText: string;
  publisherImprint: string;
  bindingAndCoverDescription: string;
  digitizedTitlePagesAndFrontispieces: { label: string; pageUrl: string; thumbUrl: string }[];
  structureAndCollation: {
    totalParts: number;
    canonicalPlateCount: string;
    partsBreakdown?: NicePart[];
    totalOpenDigitizedPagesFound?: number;
    plateSequenceAudit?: JerseyPlateAudit[];
    volumesStructure?: string[];
    fullDigitizedLibraryAccess?: { institution: string; url: string }[];
  };
  editionVariants: string[];
  gapAnalysisVsClaude1963: Record<string, unknown>;
  sources: string[];
}

interface HistoricMap {
  id: string;
  title: string;
  year: number;
  purpose: string;
  pageUrl?: string;
  thumbUrl?: string;
  width?: number;
  height?: number;
}

interface GeometryStudy {
  studyId: string;
  plateId: string;
  companionPlateIds: string[];
  title: string;
  imageUrl: string | null;
  monumentCoords: { lat: number; lon: number };
  projectionType: string;
  vanishingPointsNormalized: {
    horizonY: number;
    vp1: { x: number; y: number; label: string } | null;
    vp2: { x: number; y: number; label: string } | null;
    verticalConvergence: string;
  };
  facadeOrientation: Record<string, string | number>;
  estimatedVantage: {
    isEstablishedFact: boolean;
    epistemicStatus: string;
    confidenceLevel: string;
    coords: { lat: number; lon: number };
    uncertaintyRadiusMeters: number;
    azimuthDeg: number;
    azimuthUncertaintyDeg: number;
    estimatedEyeElevationMeters: string;
    justification: string;
    caveatsAndAlternatives: string;
  };
  historicalMapIds: string[];
  sources: string[];
}

interface MarketRecord {
  id: string;
  priceType: 'realized_auction_sale' | 'auction_estimate_only' | 'retail_asking_price';
  priceTypeLabel: string;
  workOrAlbum: string;
  artist: string;
  edition: string;
  houseOrDealer: string;
  lotNumber: string;
  saleDate: string;
  currency: string;
  realizedPrice: number | null;
  estimateLow: number | null;
  estimateHigh: number | null;
  askingPrice: string | null;
  dimensions: string;
  condition: string;
  sourceUrl: string;
  note: string;
}

interface RestoredTool {
  toolId: string;
  name: string;
  statusInClaude4dd681ca: string;
  fileInPackage: string;
  reactSource: string;
  dependencies: string;
  capabilities: string[];
}

interface DeepAtlasPayload {
  summary: {
    generatedAt: string;
    stage: string;
    totals: {
      originalAlbumsAudited: number;
      niceEtSavoieOpenDigitizedPages: number;
      jerseyPlatesVerifiedInSequence: number;
      jerseyMissingPlatesIdentified: number;
      historicalGeometryStudies: number;
      historicalParisMapsLinked: number;
      collectorMarketTotalRecords: number;
      collectorMarketBreakdown: Record<string, number>;
      restoredStandaloneToolsCount: number;
    };
  };
  albums: DeepAlbum[];
  historicParisMaps: HistoricMap[];
  geometryStudies: GeometryStudy[];
  marketRecords: MarketRecord[];
  restoredTools: RestoredTool[];
}

type AtlasSubView = 'albums' | 'geometry' | 'market' | 'tools';

function AtlasImg({ src, alt, className = 'w-full h-full object-cover' }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (!src || failed) {
    return (
      <div className="w-full h-full min-h-[160px] flex items-center justify-center p-4 text-center bg-[#EBE6DF] text-xs text-[#57534E]">
        Изображение доступно по прямой ссылке первоисточника
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function BenoistDeepAtlasTab() {
  const [data, setData] = useState<DeepAtlasPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subView, setSubView] = useState<AtlasSubView>('albums');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('nice-et-savoie-1864');
  const [selectedStudyId, setSelectedStudyId] = useState<string>('geom-madeleine-exterior');
  const [showPerspectiveOverlay, setShowPerspectiveOverlay] = useState(true);
  const [marketFilter, setMarketFilter] = useState<'all' | 'realized_auction_sale' | 'auction_estimate_only' | 'retail_asking_price'>('all');
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('./research-lab/benoist-deep-atlas.json')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((payload: DeepAtlasPayload) => {
        if (!active) return;
        setData(payload);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Ошибка загрузки');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeAlbum = useMemo(() => {
    if (!data) return null;
    return data.albums.find((a) => a.albumId === selectedAlbumId) || data.albums[0];
  }, [data, selectedAlbumId]);

  const activeStudy = useMemo(() => {
    if (!data) return null;
    return data.geometryStudies.find((s) => s.studyId === selectedStudyId) || data.geometryStudies[0];
  }, [data, selectedStudyId]);

  const activeStudyMaps = useMemo(() => {
    if (!data || !activeStudy) return [];
    return activeStudy.historicalMapIds
      .map((id) => data.historicParisMaps.find((m) => m.id === id))
      .filter((m): m is HistoricMap => Boolean(m));
  }, [data, activeStudy]);

  const filteredMarket = useMemo(() => {
    if (!data) return [];
    if (marketFilter === 'all') return data.marketRecords;
    return data.marketRecords.filter((m) => m.priceType === marketFilter);
  }, [data, marketFilter]);

  const handleDownloadDeepAtlasZip = async () => {
    const fileName = 'city-on-paper-benoist-deep-atlas-stage2.zip';
    setDownloadingZip(true);
    setDownloadMsg(null);
    try {
      const res = await fetch(`./api/download/${encodeURIComponent(fileName)}`, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (blob.size === 0) throw new Error('0 байт');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setDownloadMsg('Пакет Deep Atlas (Этап 2) скачан ✓');
    } catch (err) {
      setDownloadMsg(`Ошибка: ${err instanceof Error ? err.message : 'сетевая ошибка'}`);
    } finally {
      setDownloadingZip(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-[#57534E]">Загрузка BENOIST DEEP ATLAS (Этап 2)…</div>;
  }

  if (error || !data) {
    return (
      <div className="p-5 bg-[#F7F4EE] border border-[#9A3412]/40 text-sm text-[#9A3412]">
        Не удалось загрузить данные BENOIST DEEP ATLAS ({error || 'нет данных'}).
      </div>
    );
  }

  const t = data.summary.totals;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#D6CEBE]">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#1E3A8A]">
            BENOIST DEEP ATLAS · ЭТАП 2 · АЛЬБОМЫ · ГЕОМЕТРИЯ · РЫНОК · АВТОНОМНЫЕ ИНСТРУМЕНТЫ (0 ₽)
          </p>
          <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917]">
            Оригинальные альбомы и пробелы, историческая геометрия с неопределённостью и рынок торгов
          </h3>
          <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
            Все материалы Этапа 1 сохранены без изменений. Этап 2 углубляет структуру оригинальных изданий (включая 338 оцифрованных страниц «Nice et Savoie» и полный аудит 20/25 листов «Jersey»), строит честную перспективную геометрию с историческими картами 1836–1868 гг., строго разделяет цены продажи / оценки / предложения и восстанавливает 6 автономных инструментов Gemini, отсутствующих у Claude и Codex.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadDeepAtlasZip}
            disabled={downloadingZip}
            className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-medium bg-[#1E3A8A] text-[#FBF9F5] hover:bg-[#1C1917] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {downloadingZip ? 'Скачивание пакета…' : 'Скачать пакет Deep Atlas · Этап 2 (.zip)'}
          </button>
          {downloadMsg && <span className="text-xs text-[#14532D] font-medium">{downloadMsg}</span>}
        </div>
      </div>

      {/* Institutional Ledger KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pb-5 border-b border-[#D6CEBE]">
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Оригинальных альбомов</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">{t.originalAlbumsAudited}</p>
          <p className="text-[11px] text-[#14532D] font-mono">338 стр. Nice et Savoie</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Аудит Jersey (1870)</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {t.jerseyPlatesVerifiedInSequence} / 25
          </p>
          <p className="text-[11px] text-[#9A3412] font-mono">пробел: пл. 21–25</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Геометрия листов</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">{t.historicalGeometryStudies}</p>
          <p className="text-[11px] text-[#78716C]">{t.historicalParisMapsLinked} карт 1836–1868 гг.</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Цены продаж (аукцион)</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#14532D]">
            {t.collectorMarketBreakdown.realized_auction_sale || 0}
          </p>
          <p className="text-[11px] text-[#78716C]">реальные молотки</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Оценки и предложения</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1E3A8A]">
            {(t.collectorMarketBreakdown.auction_estimate_only || 0) + (t.collectorMarketBreakdown.retail_asking_price || 0)}
          </p>
          <p className="text-[11px] text-[#78716C]">строго отделены</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Инструментов Gemini</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#9A3412]">{t.restoredStandaloneToolsCount}</p>
          <p className="text-[11px] text-[#78716C]">+ zero-build HTML</p>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'albums', label: '1. Полные альбомы, титулы и пробелы', icon: BookOpen },
            { id: 'geometry', label: '2. Историческая геометрия и перспектива', icon: Compass },
            { id: 'market', label: '3. Коллекционный рынок (17 записей)', icon: Gavel },
            { id: 'tools', label: '4. Восстановленные инструменты (6)', icon: Wrench },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[38px] text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#1C1917] text-[#FBF9F5]'
                  : 'bg-[#F7F4EE] text-[#44403C] border border-[#D6CEBE] hover:border-[#1C1917]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-VIEW 1: ORIGINAL ALBUMS, TITLE PAGES, TOC & MISSING PLATES */}
      {subView === 'albums' && activeAlbum && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1.5">
            {data.albums.map((a) => (
              <button
                key={a.albumId}
                type="button"
                onClick={() => setSelectedAlbumId(a.albumId)}
                className={`px-3 min-h-[34px] text-xs cursor-pointer transition-colors ${
                  activeAlbum.albumId === a.albumId
                    ? 'bg-[#1E3A8A] text-[#FBF9F5]'
                    : 'bg-[#F7F4EE] text-[#44403C] border border-[#D6CEBE] hover:border-[#1C1917]'
                }`}
              >
                {a.title.split(':')[0].split(' avec ')[0]} ({a.year.slice(0, 4)})
              </button>
            ))}
          </div>

          <div className="p-5 bg-[#F7F4EE] border border-[#D6CEBE] space-y-5">
            <div className="pb-3 border-b border-[#D6CEBE] space-y-1">
              <p className="text-[11px] font-mono text-[#9A3412]">{activeAlbum.year} · {activeAlbum.publisherImprint}</p>
              <h4 className="font-serif text-xl font-semibold text-[#1C1917]">{activeAlbum.title}</h4>
              <p className="text-xs text-[#44403C]">{activeAlbum.authorsAndText}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
              <div className="space-y-3">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#78716C]">Переплёт и обложка оригинала</p>
                  <p className="mt-1 text-[#292524] leading-relaxed">{activeAlbum.bindingAndCoverDescription}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#78716C]">Канонический состав издания</p>
                  <p className="mt-1 text-[#1C1917] font-medium">{activeAlbum.structureAndCollation.canonicalPlateCount}</p>
                </div>
                {activeAlbum.structureAndCollation.volumesStructure && (
                  <ul className="space-y-1 pl-4 list-disc text-[#44403C]">
                    {activeAlbum.structureAndCollation.volumesStructure.map((v) => (
                      <li key={v}>{v}</li>
                    ))}
                  </ul>
                )}
                {activeAlbum.structureAndCollation.partsBreakdown && (
                  <div className="space-y-2 pt-1">
                    <p className="font-mono text-[10px] uppercase text-[#14532D]">
                      Полная 3-частная оцифровка на Wikimedia Commons / Polona ({activeAlbum.structureAndCollation.totalOpenDigitizedPagesFound} стр.):
                    </p>
                    {activeAlbum.structureAndCollation.partsBreakdown.map((pt) => (
                      <div key={pt.part} className="p-2.5 bg-[#FBF9F5] border border-[#D6CEBE] flex items-center justify-between gap-2">
                        <div>
                          <div className="font-medium text-[#1C1917]">{pt.label} ({pt.digitizedPageCount} стр.)</div>
                          <div className="font-mono text-[11px] text-[#57534E]">{pt.collation}</div>
                        </div>
                        <a
                          href={pt.categoryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline shrink-0"
                        >
                          Commons
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#78716C]">Варианты изданий и состояния</p>
                  <ul className="mt-1 space-y-1.5 pl-4 list-disc text-[#292524]">
                    {activeAlbum.editionVariants.map((ev) => (
                      <li key={ev}>{ev}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 bg-[#FBF9F5] border-l-2 border-[#9A3412] space-y-1">
                  <p className="font-mono text-[10px] uppercase text-[#9A3412]">Выявленные пробелы и сверка с Claude 1 963</p>
                  <p className="text-[#292524]">
                    {String(activeAlbum.gapAnalysisVsClaude1963.missingPlatesEstimate || '')}
                  </p>
                </div>
                {activeAlbum.structureAndCollation.fullDigitizedLibraryAccess && (
                  <div className="flex flex-wrap gap-3 pt-1">
                    {activeAlbum.structureAndCollation.fullDigitizedLibraryAccess.map((lib) => (
                      <a
                        key={lib.url}
                        href={lib.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1E3A8A] font-medium hover:underline"
                      >
                        {lib.institution}
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Digitized Title Pages & Frontispieces */}
            {activeAlbum.digitizedTitlePagesAndFrontispieces.length > 0 && (
              <div className="pt-4 border-t border-[#D6CEBE] space-y-3">
                <p className="font-mono text-[11px] uppercase text-[#57534E]">
                  Оцифрованные титульные листы, обложки и фронтисписы ({activeAlbum.digitizedTitlePagesAndFrontispieces.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeAlbum.digitizedTitlePagesAndFrontispieces.map((tp) => (
                    <a
                      key={tp.pageUrl}
                      href={tp.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block bg-[#FBF9F5] border border-[#D6CEBE] hover:border-[#1C1917] transition-colors"
                    >
                      <div className="aspect-[4/3] bg-[#EBE6DF] overflow-hidden">
                        <AtlasImg src={tp.thumbUrl} alt={tp.label} />
                      </div>
                      <div className="p-3 text-xs text-[#1C1917] font-medium flex items-start justify-between gap-2">
                        <span>{tp.label}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Complete 1-25 Sequence Audit for Jersey */}
            {activeAlbum.structureAndCollation.plateSequenceAudit && (
              <div className="pt-4 border-t border-[#D6CEBE] space-y-3">
                <p className="font-mono text-[11px] uppercase text-[#57534E]">
                  Полная сверка последовательности планш 01–25 (20 подтверждены · 5 недостающих выявлены)
                </p>
                <div className="overflow-x-auto border border-[#D6CEBE] bg-[#FBF9F5]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[#F7F4EE] border-b border-[#D6CEBE] font-mono text-[11px] text-[#57534E]">
                      <tr>
                        <th className="py-2 px-3">№</th>
                        <th className="py-2 px-3">Статус</th>
                        <th className="py-2 px-3">Секция и название листа</th>
                        <th className="py-2 px-3">Ссылка</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EBE6DF]">
                      {activeAlbum.structureAndCollation.plateSequenceAudit.map((pl) => (
                        <tr key={pl.plateNumber} className="align-top">
                          <td className="py-2 px-3 font-mono tabular-nums font-semibold text-[#1C1917]">
                            {String(pl.plateNumber).padStart(2, '0')}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap font-mono text-[11px]">
                            <span className={pl.status === 'digitized_verified' ? 'text-[#14532D]' : 'text-[#9A3412] font-semibold'}>
                              {pl.status === 'digitized_verified' ? 'Оцифрован' : 'НЕДОСТАЁТ'}
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-medium text-[#1C1917]">{pl.caption}</div>
                            <div className="text-[11px] text-[#78716C]">{pl.section}</div>
                            {pl.stoneReuseNote && (
                              <div className="mt-0.5 text-[11px] text-[#9A3412]">{pl.stoneReuseNote}</div>
                            )}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            {pl.pageUrl ? (
                              <a
                                href={pl.pageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                              >
                                Commons
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="text-[#78716C]">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: HISTORICAL GEOMETRY & PERSPECTIVE OVERLAY */}
      {subView === 'geometry' && activeStudy && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1.5">
            {data.geometryStudies.map((st) => (
              <button
                key={st.studyId}
                type="button"
                onClick={() => setSelectedStudyId(st.studyId)}
                className={`px-3 min-h-[34px] text-xs cursor-pointer transition-colors ${
                  activeStudy.studyId === st.studyId
                    ? 'bg-[#1C1917] text-[#FBF9F5]'
                    : 'bg-[#F7F4EE] text-[#44403C] border border-[#D6CEBE] hover:border-[#1C1917]'
                }`}
              >
                {st.title.split(' — ')[0].split(' (')[0]}
              </button>
            ))}
          </div>

          <div className="p-5 bg-[#F7F4EE] border border-[#D6CEBE] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D6CEBE]">
              <div>
                <p className="text-[11px] font-mono text-[#9A3412]">{activeStudy.estimatedVantage.epistemicStatus}</p>
                <h4 className="font-serif text-xl font-semibold text-[#1C1917] mt-0.5">{activeStudy.title}</h4>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPerspectiveOverlay((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs bg-[#FBF9F5] border border-[#1C1917] text-[#1C1917] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  {showPerspectiveOverlay ? 'Скрыть линии схода' : 'Показать линии схода и горизонт'}
                </button>
                <a
                  href="./research-lab/benoist-perspective-homography-workbench.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs bg-[#1E3A8A] text-[#FBF9F5] hover:bg-[#1C1917] transition-colors"
                >
                  Открыть интерактивный анализатор
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Plate + SVG Perspective & Horizon Overlay */}
              <div className="lg:col-span-7 space-y-2">
                <div className="relative bg-[#EBE6DF] border border-[#D6CEBE] overflow-hidden">
                  <AtlasImg src={activeStudy.imageUrl} alt={activeStudy.title} className="w-full h-auto block" />
                  {showPerspectiveOverlay && (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      aria-label="Схема линии горизонта и точек схода"
                    >
                      {/* Horizon line */}
                      <line
                        x1="0"
                        y1={activeStudy.vanishingPointsNormalized.horizonY * 100}
                        x2="100"
                        y2={activeStudy.vanishingPointsNormalized.horizonY * 100}
                        stroke="#14532D"
                        strokeWidth="0.65"
                        strokeDasharray="2 1.2"
                      />
                      {/* VP1 rays */}
                      {activeStudy.vanishingPointsNormalized.vp1 && (
                        <>
                          <line
                            x1={activeStudy.vanishingPointsNormalized.vp1.x * 100}
                            y1={activeStudy.vanishingPointsNormalized.vp1.y * 100}
                            x2="50"
                            y2="18"
                            stroke="#9A3412"
                            strokeWidth="0.45"
                            opacity="0.85"
                          />
                          <line
                            x1={activeStudy.vanishingPointsNormalized.vp1.x * 100}
                            y1={activeStudy.vanishingPointsNormalized.vp1.y * 100}
                            x2="50"
                            y2="88"
                            stroke="#9A3412"
                            strokeWidth="0.45"
                            opacity="0.85"
                          />
                          <circle
                            cx={activeStudy.vanishingPointsNormalized.vp1.x * 100}
                            cy={activeStudy.vanishingPointsNormalized.vp1.y * 100}
                            r="1.7"
                            fill="#9A3412"
                            stroke="#FBF9F5"
                            strokeWidth="0.45"
                          />
                        </>
                      )}
                      {/* VP2 rays */}
                      {activeStudy.vanishingPointsNormalized.vp2 && (
                        <>
                          <line
                            x1={activeStudy.vanishingPointsNormalized.vp2.x * 100}
                            y1={activeStudy.vanishingPointsNormalized.vp2.y * 100}
                            x2="50"
                            y2="18"
                            stroke="#1E3A8A"
                            strokeWidth="0.45"
                            opacity="0.85"
                          />
                          <line
                            x1={activeStudy.vanishingPointsNormalized.vp2.x * 100}
                            y1={activeStudy.vanishingPointsNormalized.vp2.y * 100}
                            x2="50"
                            y2="88"
                            stroke="#1E3A8A"
                            strokeWidth="0.45"
                            opacity="0.85"
                          />
                          <circle
                            cx={activeStudy.vanishingPointsNormalized.vp2.x * 100}
                            cy={activeStudy.vanishingPointsNormalized.vp2.y * 100}
                            r="1.7"
                            fill="#1E3A8A"
                            stroke="#FBF9F5"
                            strokeWidth="0.45"
                          />
                        </>
                      )}
                    </svg>
                  )}
                </div>
                <p className="text-[11px] font-mono text-[#57534E]">
                  Зелёный пунктир — расчётная линия горизонта ({Math.round((1 - activeStudy.vanishingPointsNormalized.horizonY) * 100)}% от низа листа) · Красный / синий маркер — ориентировочные точки схода VP1 / VP2.
                </p>
              </div>

              {/* Mathematical Justification & Uncertainty Panel */}
              <div className="lg:col-span-5 space-y-3 text-xs">
                <div className="p-3.5 bg-[#FBF9F5] border border-[#D6CEBE] space-y-1.5 font-mono tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#78716C]">Тип проекции:</span>
                    <span className="text-right text-[#1C1917] font-sans font-medium">{activeStudy.projectionType}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#78716C]">Расчётная точка:</span>
                    <span className="text-[#1C1917]">
                      {activeStudy.estimatedVantage.coords.lat.toFixed(5)}, {activeStudy.estimatedVantage.coords.lon.toFixed(5)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#78716C]">Радиус неопределённости:</span>
                    <span className="text-[#9A3412] font-semibold">± {activeStudy.estimatedVantage.uncertaintyRadiusMeters} м</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#78716C]">Азимут взгляда:</span>
                    <span className="text-[#1C1917]">
                      {activeStudy.estimatedVantage.azimuthDeg}° ± {activeStudy.estimatedVantage.azimuthUncertaintyDeg}°
                    </span>
                  </div>
                </div>

                <div>
                  <p className="font-mono text-[10px] uppercase text-[#78716C]">Оценка высоты горизонта / точки наблюдения</p>
                  <p className="mt-0.5 text-[#292524]">{activeStudy.estimatedVantage.estimatedEyeElevationMeters}</p>
                </div>

                <div>
                  <p className="font-mono text-[10px] uppercase text-[#78716C]">Геометрическое обоснование</p>
                  <p className="mt-0.5 text-[#292524] leading-relaxed">{activeStudy.estimatedVantage.justification}</p>
                </div>

                <div className="p-3 bg-[#FBF9F5] border-l-2 border-[#9A3412] space-y-1">
                  <p className="font-mono text-[10px] uppercase text-[#9A3412] flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    Ограничения и альтернативные гипотезы (не выдаётся за факт)
                  </p>
                  <p className="text-[#44403C] leading-relaxed">{activeStudy.estimatedVantage.caveatsAndAlternatives}</p>
                </div>
              </div>
            </div>

            {/* Linked Historical Paris Maps (1836–1868) */}
            {activeStudyMaps.length > 0 && (
              <div className="pt-4 border-t border-[#D6CEBE] space-y-3">
                <p className="font-mono text-[11px] uppercase text-[#57534E] flex items-center gap-1.5">
                  <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  Синхронные исторические карты Парижа для данного листа ({activeStudyMaps.length})
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeStudyMaps.map((hm) => (
                    <div key={hm.id} className="p-3 bg-[#FBF9F5] border border-[#D6CEBE] flex gap-3 items-start">
                      <div className="w-28 h-20 shrink-0 bg-[#EBE6DF] overflow-hidden">
                        <AtlasImg src={hm.thumbUrl} alt={hm.title} />
                      </div>
                      <div className="space-y-1 text-xs min-w-0">
                        <p className="font-medium text-[#1C1917] leading-snug">{hm.title}</p>
                        <p className="text-[11px] text-[#57534E]">{hm.purpose}</p>
                        {hm.pageUrl && (
                          <a
                            href={hm.pageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[#1E3A8A] hover:underline"
                          >
                            Оригинал карты ({hm.width}×{hm.height} px)
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: COLLECTOR MARKET LEDGER (REALIZED vs ESTIMATE vs ASKING) */}
      {subView === 'market' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `Все записи (${data.marketRecords.length})`],
                ['realized_auction_sale', `Цена продажи / аукцион (${t.collectorMarketBreakdown.realized_auction_sale || 0})`],
                ['auction_estimate_only', `Только оценка / каталог (${t.collectorMarketBreakdown.auction_estimate_only || 0})`],
                ['retail_asking_price', `Предложение антиквара (${t.collectorMarketBreakdown.retail_asking_price || 0})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMarketFilter(k)}
                className={`px-3 min-h-[34px] text-xs cursor-pointer transition-colors ${
                  marketFilter === k
                    ? 'bg-[#1C1917] text-[#FBF9F5]'
                    : 'bg-[#F7F4EE] text-[#44403C] border border-[#D6CEBE] hover:border-[#1C1917]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto border border-[#D6CEBE]">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#F7F4EE] border-b border-[#D6CEBE] font-mono text-[11px] text-[#57534E]">
                <tr>
                  <th className="py-2.5 px-3">Тип цены</th>
                  <th className="py-2.5 px-3">Произведение / издание</th>
                  <th className="py-2.5 px-3">Аукцион / лот / дата</th>
                  <th className="py-2.5 px-3 text-right">Сумма / оценка</th>
                  <th className="py-2.5 px-3">Размеры и состояние</th>
                  <th className="py-2.5 px-3">Источник</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBE6DF]">
                {filteredMarket.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                      <span
                        className={
                          r.priceType === 'realized_auction_sale'
                            ? 'text-[#14532D] font-semibold'
                            : r.priceType === 'auction_estimate_only'
                              ? 'text-[#1E3A8A]'
                              : 'text-[#9A3412]'
                        }
                      >
                        {r.priceTypeLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#1C1917]">{r.workOrAlbum}</div>
                      <div className="text-[11px] text-[#57534E]">{r.edition}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#1C1917]">{r.houseOrDealer}</div>
                      <div className="font-mono text-[11px] text-[#78716C]">
                        {r.lotNumber} · {r.saleDate}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {r.realizedPrice != null && (
                        <div className="text-[#14532D] font-semibold">
                          Продано: {r.realizedPrice.toLocaleString('ru-RU')} {r.currency}
                        </div>
                      )}
                      {r.estimateLow != null && r.estimateHigh != null && (
                        <div className="text-[11px] text-[#57534E]">
                          Оценка: {r.estimateLow}–{r.estimateHigh} {r.currency}
                        </div>
                      )}
                      {r.askingPrice && <div className="text-[11px] text-[#9A3412]">{r.askingPrice}</div>}
                      {r.realizedPrice == null && r.estimateLow == null && !r.askingPrice && (
                        <span className="text-[11px] text-[#78716C]">Не раскрыта</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono text-[11px] text-[#1C1917]">{r.dimensions}</div>
                      <div className="text-[11px] text-[#57534E] mt-0.5">{r.condition}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <a
                        href={r.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                      >
                        Архив
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 4: RESTORED STANDALONE LITHOGRAPHY TOOLS MISSING IN CLAUDE & CODEX */}
      {subView === 'tools' && (
        <div className="space-y-5">
          <div className="p-5 bg-[#F7F4EE] border-2 border-[#1E3A8A] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase text-[#1E3A8A]">
                АВТОНОМНЫЙ ZERO-BUILD ИНСТРУМЕНТ (0 ЗАВИСИМОСТЕЙ · ГОТОВ ДЛЯ GITHUB PAGES CLAUDE)
              </p>
              <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
                benoist-perspective-homography-workbench.html
              </h4>
              <p className="text-xs text-[#44403C]">
                Работает прямо в браузере без сборки: интерактивные точки схода (VP1/VP2) и линия горизонта, 4-точечная проективная гомография (8×8 матрица) и лупа до 8× с режимом усиленного контраста для чтения подписей и проверки состояния бумаги.
              </p>
            </div>
            <a
              href="./research-lab/benoist-perspective-homography-workbench.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold bg-[#1E3A8A] text-[#FBF9F5] hover:bg-[#1C1917] transition-colors shrink-0"
            >
              Открыть инструмент в новой вкладке
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.restoredTools.map((tool) => (
              <article key={tool.toolId} className="p-4 bg-[#F7F4EE] border border-[#D6CEBE] space-y-2 text-xs">
                <p className="font-mono text-[11px] text-[#9A3412]">{tool.fileInPackage}</p>
                <h5 className="font-serif text-base font-semibold text-[#1C1917]">{tool.name}</h5>
                <p className="text-[#44403C]">
                  <span className="font-semibold text-[#1C1917]">Статус у Claude (4dd681ca):</span> {tool.statusInClaude4dd681ca}
                </p>
                <p className="font-mono text-[11px] text-[#57534E]">Зависимости: {tool.dependencies}</p>
                <ul className="list-disc pl-4 space-y-1 text-[#292524]">
                  {tool.capabilities.map((cap) => (
                    <li key={cap}>{cap}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
