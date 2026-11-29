import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  Layers,
  MapPin,
  Ruler,
  Search,
  Wrench,
} from 'lucide-react';

interface AuthorRole {
  name: string;
  rawName: string;
  role: string;
}

interface AuctionBenchmark {
  scope?: string;
  house: string;
  lotDescription?: string;
  item?: string;
  estimate?: string | null;
  realizedPrice?: string;
  realized?: string | null;
  sourceUrl?: string;
  source?: string;
  note?: string;
}

interface CollectorRecord {
  id: string;
  stage: string;
  tier: string;
  originalTitle: string;
  authorsAndRoles: AuthorRole[];
  primaryBenoist: string;
  dimensions: {
    imageSizeMm: string | null;
    sheetSizeMm: string | null;
    rawDimensions: string | null;
    source: string | null;
  };
  dates: {
    dateCreated: string | null;
    datePublished: string | null;
    dateText: string;
  };
  publisherAndPrinter: {
    publisher: string | null;
    printer: string | null;
    publicationPlace: string | null;
  };
  albumSeries: {
    albumTitle: string | null;
    volume: string | null;
    plateNumber: number | null;
    seriesTotalPlates: number | null;
  };
  inscriptions: {
    titleInscription: string | null;
    letteringNotes: string | null;
  };
  printTechnique: {
    technique: string;
    physicalNotes: string | null;
  };
  editionsAndStates: {
    editionVariant: string | null;
    knownEditions: string | null;
  };
  identifiers: Record<string, string | number | null | undefined>;
  highResLinks: {
    pageUrl: string | null;
    highResImageUrl: string | null;
    fullOriginalUrl?: string | null;
    iiifInfoUrl?: string | null;
    pixelDimensions?: string | null;
    imageAvailabilityNote?: string;
  };
  auctionAndAntiquarianRecords: AuctionBenchmark[];
  licenseAndProvenance: {
    institution: string;
    license: string;
    licenseUrl: string | null;
    fieldSources: string[];
  };
  alreadyInClaude1963: boolean;
  claude1963MatchedId: string | null;
}

interface DeferredResolutionItem {
  oldId: string;
  commonsPageId?: number;
  title: string;
  verdict: string;
  verifiedArtist: string;
  reason: string;
  evidenceUrl: string;
}

interface OldBugFix {
  oldId: string;
  title: string;
  errorType: string;
  resolution: string;
  evidenceUrl: string;
}

interface AlbumEntry {
  id: string;
  title: string;
  artistsAndRoles: string;
  dates: string;
  publisherAndPrinter: string;
  volumesAndPlates: string;
  dimensions: string;
  techniqueAndVariants: string;
  documentedAuctionBenchmarks: AuctionBenchmark[];
  sources: string[];
}

interface MonumentDossier {
  monumentId: string;
  monumentName: string;
  city: string;
  coords: { lat: number; lon: number };
  benoistPlates: string[];
  authenticInteriors: {
    title: string;
    institution: string;
    recordId?: string;
    url: string;
    note: string;
  }[];
  historicalPlansAndSections: {
    title: string;
    institution: string;
    commonsPageId?: number;
    url: string;
  }[];
  vantagePointAnalysis: {
    certaintyLevel: string;
    reconstructedVantageCoords: { lat: number; lon: number };
    cameraAzimuthDeg: number;
    elevationNote: string;
    landmarkSightlines: string[];
    panoramaxSearchUrl: string;
    osmUrl: string;
  };
}

interface GeminiToolReuse {
  moduleName: string;
  existingLocation: string;
  howItHelpsBenoist: string;
}

interface Stage1Payload {
  summary: {
    generatedAt: string;
    stage: string;
    claudeBaseline: { branch: string; commit: string; totalWorks: number };
    totals: {
      flagshipCatalogueRaisonneCount: number;
      recordsWithVerifiedPhysicalDimensions: number;
      recordsWithHighResImage: number;
      recordsWithVerifiedInscriptions: number;
      enrichesExistingClaudeWorks: number;
      netNewNotInClaude1963: number;
      deferredCandidatesResolved: number;
      deferredVerdictBreakdown: Record<string, number>;
      old203BugsFixed: number;
      completeAlbumsCatalogued: number;
      monumentDossiersWithInteriorsPlansVantage: number;
      geminiToolsReuseMapped: number;
    };
  };
  records: CollectorRecord[];
  deferredResolution: {
    verdictCounts: Record<string, number>;
    resolvedDeferred: DeferredResolutionItem[];
    oldBenoist203ErrorsFixed: OldBugFix[];
  };
  albums: AlbumEntry[];
  monuments: MonumentDossier[];
  geminiToolsReuseMap: GeminiToolReuse[];
}

type SubView = 'catalogue' | 'audit' | 'albums' | 'monuments';
type CatalogueFilter = 'all' | 'with_dims' | 'new_claude' | 'enrich_claude' | 'philippe' | 'felix' | 'undigitized';

const VERDICT_LABELS: Record<string, { label: string; tone: string }> = {
  CONFIRMED_PHILIPPE_BENOIST: { label: 'Подтверждён Philippe Benoist', tone: 'text-[#14532D]' },
  CONFIRMED_FELIX_BENOIST: { label: 'Подтверждён Félix Benoist', tone: 'text-[#14532D]' },
  CONFIRMED_COAUTHOR_ALBUM_NOT_BENOIST: { label: 'Соавтор альбома (не Бенуа)', tone: 'text-[#1E3A8A]' },
  REJECTED_HOMONYM_ANTOINE_BENOIST_18C: { label: 'Исключён: Antoine Benoist (XVIII в.)', tone: 'text-[#9A3412]' },
  REJECTED_HOMONYM_GUILLAUME_PHILIPPE_BENOIST_18C: { label: 'Исключён: G.-Ph. Benoist (XVIII в.)', tone: 'text-[#9A3412]' },
  REJECTED_HOMONYM_MADAME_BENOIST: { label: 'Исключён: Madame Benoist', tone: 'text-[#9A3412]' },
  KEEP_DEFERRED_SURNAME_ONLY: { label: 'Оставлен на проверке (только фамилия)', tone: 'text-[#78716C]' },
};

function CollectorThumb({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#EBE6DF] text-[#57534E]">
        <BookOpen className="w-6 h-6 mb-2 text-[#78716C]" aria-hidden="true" />
        <p className="text-[11px] font-mono uppercase tracking-wider">Каталожная запись</p>
        <p className="text-[11px] mt-0.5 text-[#78716C]">Оцифрованное изображение недоступно в источнике</p>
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
      className="w-full h-full object-cover"
    />
  );
}

export function BenoistGrandCollectorTab() {
  const [data, setData] = useState<Stage1Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subView, setSubView] = useState<SubView>('catalogue');
  const [filter, setFilter] = useState<CatalogueFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(18);
  const [verdictFilter, setVerdictFilter] = useState<string>('all');
  const [downloading, setDownloading] = useState(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('./research-lab/benoist-grand-collector-stage1.json')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((payload: Stage1Payload) => {
        if (!active) return;
        setData(payload);
        if (payload.records.length > 0) setSelectedId(payload.records[0].id);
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

  const filteredRecords = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.records.filter((r) => {
      if (filter === 'with_dims' && !r.dimensions?.rawDimensions) return false;
      if (filter === 'new_claude' && r.alreadyInClaude1963) return false;
      if (filter === 'enrich_claude' && !r.alreadyInClaude1963) return false;
      if (filter === 'philippe' && !/philippe/i.test(r.primaryBenoist)) return false;
      if (filter === 'felix' && !/f[eé]lix/i.test(r.primaryBenoist)) return false;
      if (filter === 'undigitized' && r.highResLinks?.highResImageUrl) return false;
      if (!q) return true;
      const hay = [
        r.id,
        r.originalTitle,
        r.primaryBenoist,
        r.albumSeries?.albumTitle || '',
        r.publisherAndPrinter?.publisher || '',
        r.publisherAndPrinter?.printer || '',
        r.licenseAndProvenance?.institution || '',
        JSON.stringify(r.identifiers || {}),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [data, filter, query]);

  const selectedRecord = useMemo(() => {
    if (!data) return null;
    return data.records.find((r) => r.id === selectedId) || filteredRecords[0] || null;
  }, [data, selectedId, filteredRecords]);

  const filteredDeferred = useMemo(() => {
    if (!data) return [];
    const list = data.deferredResolution.resolvedDeferred;
    if (verdictFilter === 'all') return list;
    return list.filter((x) => x.verdict === verdictFilter);
  }, [data, verdictFilter]);

  const handleDownloadStage1Zip = async () => {
    const fileName = 'city-on-paper-benoist-grand-collector-stage1.zip';
    setDownloading(true);
    setDownloadNote(null);
    try {
      const res = await fetch(`./api/download/${encodeURIComponent(fileName)}`, {
        credentials: 'same-origin',
      });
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
      setDownloadNote('Пакет Этапа 1 скачан ✓');
    } catch (err) {
      setDownloadNote(`Ошибка: ${err instanceof Error ? err.message : 'сетевая ошибка'}`);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-[#57534E]">
        Загрузка коллекционного каталога Филиппа и Феликса Бенуа (Этап 1)…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-5 bg-[#F7F4EE] border border-[#9A3412]/40 text-sm text-[#9A3412]">
        Не удалось загрузить пакет Benoist Grand Collector Stage 1 ({error || 'нет данных'}).
      </div>
    );
  }

  const t = data.summary.totals;

  return (
    <div className="space-y-6">
      {/* Header & Metrics Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#D6CEBE]">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#9A3412]">
            BENOIST · GRAND COLLECTOR RESEARCH · ЭТАП 1 · CATALOGUE RAISONNÉ (0 ₽)
          </p>
          <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917]">
            Филипп и Феликс Бенуа: 13 полей коллекционера, аудит 43 кандидатов и досье памятников
          </h3>
          <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
            Каждое утверждение опирается на прямой музейный или библиографический первоисточник (живые IIIF-манифесты Musée Carnavalet / Paris Musées, Met API v1.1, V&amp;A API v2, Library of Congress, Rijksmuseum, British Museum). Отсутствующие в первоисточниках поля честно оставлены пустыми.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadStage1Zip}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-medium bg-[#9A3412] text-[#FBF9F5] hover:bg-[#1C1917] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {downloading ? 'Скачивание пакета…' : 'Скачать пакет Бенуа · Этап 1 (.zip)'}
          </button>
          {downloadNote && <span className="text-xs text-[#14532D] font-medium">{downloadNote}</span>}
        </div>
      </div>

      {/* KPI Figures Grid (No decorative pills — clean institutional ledger) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 border-b border-[#D6CEBE] pb-5">
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Эталонных записей</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {t.flagshipCatalogueRaisonneCount}
          </p>
          <p className="text-[11px] font-mono text-[#14532D]">+{t.netNewNotInClaude1963} новых к Claude</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Точные размеры (мм/см)</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {t.recordsWithVerifiedPhysicalDimensions}
          </p>
          <p className="text-[11px] text-[#78716C]">по IIIF / Met / V&amp;A / LoC</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Обогащают Claude 1 963</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1E3A8A]">
            {t.enrichesExistingClaudeWorks}
          </p>
          <p className="text-[11px] text-[#78716C]">размеры, роли, надписи</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Отложенных разобрано</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#14532D]">
            {t.deferredCandidatesResolved} / 43
          </p>
          <p className="text-[11px] text-[#78716C]">+ {t.old203BugsFixed} ошибок исправлено</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Полных серий и альбомов</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {t.completeAlbumsCatalogued}
          </p>
          <p className="text-[11px] text-[#78716C]">библиография + аукционы</p>
        </div>
        <div className="p-3 bg-[#F7F4EE] border border-[#D6CEBE]">
          <p className="text-[11px] text-[#57534E]">Досье памятников</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {t.monumentDossiersWithInteriorsPlansVantage}
          </p>
          <p className="text-[11px] text-[#78716C]">интерьеры · планы · ракурс</p>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'catalogue', label: `1. Каталог 13 полей (${t.flagshipCatalogueRaisonneCount})`, icon: Ruler },
            { id: 'audit', label: `2. Аудит 43 отложенных + 6 ошибок`, icon: CheckCircle2 },
            { id: 'albums', label: `3. 10 альбомов и аукционы`, icon: BookOpen },
            { id: 'monuments', label: `4. Интерьеры, планы, ракурсы и Gemini`, icon: Compass },
          ] as const
        ).map((v) => {
          const Icon = v.icon;
          const active = subView === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setSubView(v.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[38px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1C1917] text-[#FBF9F5]'
                  : 'bg-[#F7F4EE] text-[#44403C] border border-[#D6CEBE] hover:border-[#1C1917]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {v.label}
            </button>
          );
        })}
      </div>

      {/* SUB-VIEW 1: FLAGSHIP 13-FIELD COLLECTOR CATALOGUE */}
      {subView === 'catalogue' && (
        <div className="space-y-5">
          {/* Filters & Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'Все'],
                  ['with_dims', 'С точными размерами'],
                  ['new_claude', 'Новые для Claude'],
                  ['enrich_claude', 'Обогащают Claude'],
                  ['philippe', 'Philippe Benoist'],
                  ['felix', 'Félix Benoist'],
                  ['undigitized', 'Каталожные (Met/V&A без скана)'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setFilter(k);
                    setVisibleCount(18);
                  }}
                  className={`px-2.5 min-h-[34px] text-xs cursor-pointer transition-colors ${
                    filter === k
                      ? 'bg-[#1C1917] text-[#FBF9F5]'
                      : 'bg-[#F7F4EE] text-[#44403C] border border-[#D6CEBE] hover:border-[#1C1917]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по названию, альбому, шифру…"
                className="w-full pl-9 pr-3 min-h-[38px] text-xs bg-[#F7F4EE] border border-[#D6CEBE] text-[#1C1917] focus:outline-none focus:border-[#1C1917]"
              />
            </div>
          </div>

          {/* Selected Collector Sheet (All 13 Fields) */}
          {selectedRecord && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 bg-[#F7F4EE] border border-[#1C1917]/35">
              <div className="lg:col-span-5 space-y-3">
                <div className="aspect-[4/3] bg-[#EBE6DF] border border-[#D6CEBE] overflow-hidden">
                  <CollectorThumb
                    src={selectedRecord.highResLinks.highResImageUrl}
                    alt={selectedRecord.originalTitle}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {selectedRecord.highResLinks.pageUrl && (
                    <a
                      href={selectedRecord.highResLinks.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1E3A8A] font-medium hover:underline"
                    >
                      Карточка музея
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                  {selectedRecord.highResLinks.highResImageUrl && (
                    <a
                      href={selectedRecord.highResLinks.fullOriginalUrl || selectedRecord.highResLinks.highResImageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#14532D] font-medium hover:underline"
                    >
                      Оригинал высокого разрешения
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                  {selectedRecord.identifiers?.iiifManifest && (
                    <a
                      href={String(selectedRecord.identifiers.iiifManifest)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#9A3412] font-medium hover:underline"
                    >
                      IIIF Manifest
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                {selectedRecord.highResLinks.pixelDimensions && (
                  <p className="text-[11px] font-mono text-[#57534E]">
                    Разрешение скана: {selectedRecord.highResLinks.pixelDimensions}
                  </p>
                )}
              </div>

              <div className="lg:col-span-7 space-y-3 text-xs">
                <div className="pb-2 border-b border-[#D6CEBE]">
                  <p className="font-mono text-[11px] text-[#78716C]">
                    {selectedRecord.id} ·{' '}
                    <span className={selectedRecord.alreadyInClaude1963 ? 'text-[#1E3A8A]' : 'text-[#14532D] font-semibold'}>
                      {selectedRecord.alreadyInClaude1963
                        ? `Обогащает лист Claude (${selectedRecord.claude1963MatchedId})`
                        : 'Новое пополнение (нет среди 1 963 у Claude)'}
                    </span>
                  </p>
                  <h4 className="font-serif text-xl font-semibold text-[#1C1917] mt-1">
                    {selectedRecord.originalTitle}
                  </h4>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                  <div>
                    <dt className="text-[11px] font-mono uppercase text-[#78716C]">Авторы и роли</dt>
                    <dd className="mt-0.5 space-y-0.5 text-[#1C1917]">
                      {selectedRecord.authorsAndRoles.map((a, idx) => (
                        <div key={`${a.rawName}-${idx}`}>
                          <span className="font-medium">{a.name}</span> — <span className="text-[#57534E]">{a.role}</span>
                        </div>
                      ))}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-mono uppercase text-[#78716C]">Физические размеры</dt>
                    <dd className="mt-0.5 font-mono tabular-nums text-[#1C1917] space-y-0.5">
                      {selectedRecord.dimensions.imageSizeMm && (
                        <div>Изображение: {selectedRecord.dimensions.imageSizeMm}</div>
                      )}
                      {selectedRecord.dimensions.sheetSizeMm && (
                        <div>Лист / паспарту: {selectedRecord.dimensions.sheetSizeMm}</div>
                      )}
                      {selectedRecord.dimensions.rawDimensions ? (
                        <div className="text-[11px] text-[#57534E]">{selectedRecord.dimensions.rawDimensions}</div>
                      ) : (
                        <div className="text-[#78716C]">Не указаны в первоисточнике</div>
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-mono uppercase text-[#78716C]">Датировка</dt>
                    <dd className="mt-0.5 text-[#1C1917]">{selectedRecord.dates.dateText}</dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-mono uppercase text-[#78716C]">Издатель и типография</dt>
                    <dd className="mt-0.5 text-[#1C1917]">
                      {selectedRecord.publisherAndPrinter.publisher || 'Издатель не указан'}
                      {selectedRecord.publisherAndPrinter.printer
                        ? ` · Печать: ${selectedRecord.publisherAndPrinter.printer}`
                        : ''}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-mono uppercase text-[#78716C]">Альбом / серия / планша</dt>
                    <dd className="mt-0.5 text-[#1C1917]">
                      {selectedRecord.albumSeries.albumTitle || 'Отдельный лист / серия уточняется'}
                      {selectedRecord.albumSeries.volume ? ` · ${selectedRecord.albumSeries.volume}` : ''}
                      {selectedRecord.albumSeries.plateNumber != null ? ` · пл. ${selectedRecord.albumSeries.plateNumber}` : ''}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-mono uppercase text-[#78716C]">Техника и состояние</dt>
                    <dd className="mt-0.5 text-[#1C1917]">
                      {selectedRecord.printTechnique.technique}
                      {selectedRecord.editionsAndStates.editionVariant
                        ? ` · ${selectedRecord.editionsAndStates.editionVariant}`
                        : ''}
                    </dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="text-[11px] font-mono uppercase text-[#78716C]">Надписи на листе (lettre)</dt>
                    <dd className="mt-0.5 text-[#1C1917] italic">
                      {selectedRecord.inscriptions.titleInscription || 'Не расшифрованы в карточке музея'}
                    </dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="text-[11px] font-mono uppercase text-[#78716C]">Хранилище, шифры и лицензия</dt>
                    <dd className="mt-0.5 text-[#1C1917]">
                      {selectedRecord.licenseAndProvenance.institution} · {selectedRecord.licenseAndProvenance.license}
                      <div className="mt-1 font-mono text-[11px] text-[#57534E]">
                        {Object.entries(selectedRecord.identifiers)
                          .filter(([, v]) => v != null && v !== '')
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(' · ')}
                      </div>
                    </dd>
                  </div>

                  {selectedRecord.auctionAndAntiquarianRecords.length > 0 && (
                    <div className="sm:col-span-2 pt-2 border-t border-[#D6CEBE]">
                      <dt className="text-[11px] font-mono uppercase text-[#9A3412]">
                        Аукционный ориентир серии (не конкретный провенанс музейного оттиска)
                      </dt>
                      <dd className="mt-1 space-y-1 text-[#292524]">
                        {selectedRecord.auctionAndAntiquarianRecords.map((a, i) => (
                          <div key={i}>
                            <span className="font-medium">{a.house}:</span> {a.lotDescription || a.item} —{' '}
                            <span className="font-mono font-semibold">{a.realizedPrice || a.realized}</span>
                          </div>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          )}

          {/* Compact Selector Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRecords.slice(0, visibleCount).map((rec) => {
              const isSelected = selectedRecord?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelectedId(rec.id)}
                  className={`text-left bg-[#F7F4EE] border transition-colors flex flex-col justify-between cursor-pointer ${
                    isSelected ? 'border-[#9A3412] ring-1 ring-[#9A3412]' : 'border-[#D6CEBE] hover:border-[#1C1917]'
                  }`}
                >
                  <div>
                    <div className="aspect-[16/10] bg-[#EBE6DF] overflow-hidden">
                      <CollectorThumb src={rec.highResLinks.highResImageUrl} alt={rec.originalTitle} />
                    </div>
                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-mono text-[#78716C] flex items-center justify-between gap-2">
                        <span className="truncate">{rec.primaryBenoist.split(' (')[0]}</span>
                        <span className={rec.alreadyInClaude1963 ? 'text-[#1E3A8A]' : 'text-[#14532D] font-semibold'}>
                          {rec.alreadyInClaude1963 ? 'Обогащает' : 'Новый'}
                        </span>
                      </p>
                      <h5 className="font-serif text-sm font-semibold text-[#1C1917] line-clamp-2 leading-snug">
                        {rec.originalTitle}
                      </h5>
                      <p className="text-[11px] font-mono text-[#57534E] truncate">
                        {rec.dimensions.imageSizeMm || rec.dimensions.rawDimensions || 'Размеры не указаны в источнике'}
                      </p>
                    </div>
                  </div>
                  <div className="px-3.5 py-2 border-t border-[#EBE6DF] text-[10px] font-mono text-[#78716C] truncate">
                    {rec.licenseAndProvenance.institution}
                  </div>
                </button>
              );
            })}
          </div>

          {filteredRecords.length > visibleCount && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 18)}
                className="px-5 min-h-[40px] text-xs font-medium border border-[#1C1917] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FBF9F5] transition-colors cursor-pointer"
              >
                Показать ещё ({filteredRecords.length - visibleCount} осталось)
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: ALL 43 DEFERRED RESOLVED + 6 LEGACY BUGS FIXED */}
      {subView === 'audit' && (
        <div className="space-y-6">
          {/* 6 Fixed Bugs in Old benoist-203 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#9A3412]" aria-hidden="true" />
              <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
                Исправленные ошибки предыдущего фонда benoist-203 ({data.deferredResolution.oldBenoist203ErrorsFixed.length})
              </h4>
            </div>
            <div className="overflow-x-auto border border-[#D6CEBE]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F7F4EE] border-b border-[#D6CEBE] font-mono text-[11px] text-[#57534E]">
                  <tr>
                    <th className="py-2.5 px-3">ID в benoist-203</th>
                    <th className="py-2.5 px-3">Тип ошибки</th>
                    <th className="py-2.5 px-3">Решение аудита</th>
                    <th className="py-2.5 px-3">Источник</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBE6DF]">
                  {data.deferredResolution.oldBenoist203ErrorsFixed.map((b) => (
                    <tr key={b.oldId} className="align-top">
                      <td className="py-2.5 px-3 font-mono text-[#1C1917] whitespace-nowrap">{b.oldId}</td>
                      <td className="py-2.5 px-3 font-mono text-[#9A3412]">{b.errorType}</td>
                      <td className="py-2.5 px-3 text-[#292524]">
                        <div className="font-medium text-[#1C1917]">{b.title}</div>
                        <div className="text-[#57534E] mt-0.5">{b.resolution}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <a
                          href={b.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                        >
                          Проверить
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* All 43 Resolved Deferred Candidates */}
          <div className="space-y-3">
            <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
              Документальный разбор всех 43 отложенных кандидатов (needs_caption_review → 43/43)
            </h4>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVerdictFilter('all')}
                className={`px-3 min-h-[34px] text-xs cursor-pointer ${
                  verdictFilter === 'all'
                    ? 'bg-[#1C1917] text-[#FBF9F5]'
                    : 'bg-[#F7F4EE] text-[#44403C] border border-[#D6CEBE]'
                }`}
              >
                Все ({data.deferredResolution.resolvedDeferred.length})
              </button>
              {Object.entries(data.deferredResolution.verdictCounts).map(([v, count]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVerdictFilter(v)}
                  className={`px-3 min-h-[34px] text-xs cursor-pointer ${
                    verdictFilter === v
                      ? 'bg-[#1C1917] text-[#FBF9F5]'
                      : 'bg-[#F7F4EE] text-[#44403C] border border-[#D6CEBE]'
                  }`}
                >
                  {VERDICT_LABELS[v]?.label || v} ({count})
                </button>
              ))}
            </div>

            <div className="overflow-x-auto border border-[#D6CEBE]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F7F4EE] border-b border-[#D6CEBE] font-mono text-[11px] text-[#57534E]">
                  <tr>
                    <th className="py-2.5 px-3">Старый ID</th>
                    <th className="py-2.5 px-3">Вердикт</th>
                    <th className="py-2.5 px-3">Подтверждённый автор и основание</th>
                    <th className="py-2.5 px-3">Источник</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBE6DF]">
                  {filteredDeferred.map((item) => {
                    const meta = VERDICT_LABELS[item.verdict] || { label: item.verdict, tone: 'text-[#1C1917]' };
                    return (
                      <tr key={item.oldId} className="align-top">
                        <td className="py-2.5 px-3 font-mono text-[#57534E] whitespace-nowrap">{item.oldId}</td>
                        <td className={`py-2.5 px-3 font-medium ${meta.tone}`}>{meta.label}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[#1C1917]">{item.title}</div>
                          <div className="text-[#44403C] mt-0.5">
                            <span className="font-mono text-[11px]">{item.verifiedArtist}</span> — {item.reason}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <a
                            href={item.evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                          >
                            Первоисточник
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: 10 COMPLETE ALBUMS & AUCTION BENCHMARKS */}
      {subView === 'albums' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {data.albums.map((al) => (
            <article key={al.id} className="p-5 bg-[#F7F4EE] border border-[#D6CEBE] flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <p className="text-[11px] font-mono text-[#9A3412]">{al.dates} · {al.publisherAndPrinter}</p>
                <h4 className="font-serif text-lg font-semibold text-[#1C1917] leading-snug">{al.title}</h4>
                <dl className="space-y-1.5 text-xs">
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-[#78716C]">Авторы и роли</dt>
                    <dd className="text-[#292524]">{al.artistsAndRoles}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-[#78716C]">Состав издания и формат</dt>
                    <dd className="text-[#292524]">
                      {al.volumesAndPlates} · <span className="font-mono">{al.dimensions}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-[#78716C]">Техника и варианты переплёта</dt>
                    <dd className="text-[#57534E]">{al.techniqueAndVariants}</dd>
                  </div>
                </dl>

                {al.documentedAuctionBenchmarks.length > 0 && (
                  <div className="pt-2.5 border-t border-[#D6CEBE] space-y-1">
                    <p className="text-[10px] font-mono uppercase text-[#9A3412]">Задокументированные аукционные ориентиры</p>
                    {al.documentedAuctionBenchmarks.map((b, idx) => (
                      <div key={idx} className="text-xs text-[#292524]">
                        <span className="font-medium">{b.house}:</span> {b.item}{' '}
                        {b.realized && <span className="font-mono font-semibold text-[#14532D]">— {b.realized}</span>}
                        {b.estimate && <span className="text-[#78716C]"> (оценка {b.estimate})</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EBE6DF] text-[11px]">
                {al.sources.map((src, i) => (
                  <a
                    key={src}
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                  >
                    Источник {i + 1}
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* SUB-VIEW 4: MONUMENT DOSSIERS (INTERIORS, PLANS, VANTAGE POINTS) + GEMINI TOOLS REUSE */}
      {subView === 'monuments' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {data.monuments.map((m) => (
              <article key={m.monumentId} className="p-5 bg-[#F7F4EE] border border-[#D6CEBE] space-y-4">
                <div className="pb-2.5 border-b border-[#D6CEBE]">
                  <p className="text-[11px] font-mono text-[#78716C]">
                    {m.city} · {m.coords.lat.toFixed(5)}, {m.coords.lon.toFixed(5)} · Листы: {m.benoistPlates.join(', ')}
                  </p>
                  <h4 className="font-serif text-lg font-semibold text-[#1C1917] mt-0.5">{m.monumentName}</h4>
                </div>

                <div className="space-y-2 text-xs">
                  <p className="font-mono text-[10px] uppercase text-[#14532D] flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    Подлинные интерьеры (XIX в. и парные листы Бенуа)
                  </p>
                  {m.authenticInteriors.map((it, idx) => (
                    <div key={idx} className="pl-3 border-l-2 border-[#14532D]/40 space-y-0.5">
                      <a
                        href={it.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
                      >
                        {it.title}
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <p className="text-[#57534E]">{it.note}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 text-xs">
                  <p className="font-mono text-[10px] uppercase text-[#9A3412]">
                    Исторические планы и архитектурные разрезы
                  </p>
                  {m.historicalPlansAndSections.map((pl, idx) => (
                    <div key={idx} className="pl-3 border-l-2 border-[#9A3412]/40">
                      <a
                        href={pl.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
                      >
                        {pl.title}
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <p className="text-[11px] text-[#78716C]">{pl.institution}</p>
                    </div>
                  ))}
                </div>

                <div className="pt-2.5 border-t border-[#D6CEBE] space-y-1.5 text-xs">
                  <p className="font-mono text-[10px] uppercase text-[#1C1917] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#9A3412]" aria-hidden="true" />
                    Реконструкция точки художника · Азимут {m.vantagePointAnalysis.cameraAzimuthDeg}° (
                    {m.vantagePointAnalysis.reconstructedVantageCoords.lat.toFixed(4)},{' '}
                    {m.vantagePointAnalysis.reconstructedVantageCoords.lon.toFixed(4)})
                  </p>
                  <p className="text-[#44403C]">{m.vantagePointAnalysis.elevationNote}</p>
                  <ul className="list-disc pl-4 text-[11px] text-[#57534E] space-y-0.5">
                    {m.vantagePointAnalysis.landmarkSightlines.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px]">
                    <a
                      href={m.vantagePointAnalysis.osmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                    >
                      OpenStreetMap
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                    <a
                      href={m.vantagePointAnalysis.panoramaxSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#14532D] hover:underline"
                    >
                      Panoramax API (уличные фото рядом)
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Track 5: Gemini Previous Tools Reuse Map */}
          <div className="space-y-3 pt-4 border-t border-[#D6CEBE]">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#9A3412]" aria-hidden="true" />
              <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
                Собственные разработки Gemini в репозитории для исследования литографий Бенуа ({data.geminiToolsReuseMap.length})
              </h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.geminiToolsReuseMap.map((tool) => (
                <div key={tool.moduleName} className="p-4 bg-[#F7F4EE] border border-[#D6CEBE] space-y-1.5">
                  <p className="font-serif text-sm font-semibold text-[#1C1917]">{tool.moduleName}</p>
                  <p className="text-[11px] font-mono text-[#78716C]">{tool.existingLocation}</p>
                  <p className="text-xs text-[#44403C] leading-relaxed">{tool.howItHelpsBenoist}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
