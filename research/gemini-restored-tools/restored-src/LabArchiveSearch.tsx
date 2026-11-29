import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ArchivalImage } from '../components/ArchivalImage';
import { copyTextWithFallback } from '../utils/clipboard';

interface ProviderProbeStatus {
  provider: string;
  status: 'ok' | 'timeout' | 'error';
  httpStatus: number | null;
  latencyMs: number;
  found: number;
  note: string;
}

interface DiscoveredCandidate {
  id: string;
  provider:
    | 'Cleveland Museum of Art'
    | 'Art Institute of Chicago'
    | 'Wikimedia Commons'
    | 'Met Museum'
    | 'Victoria & Albert Museum'
    | 'Rijksmuseum';
  title: string;
  artist: string;
  dateText: string;
  year: number | null;
  medium: string;
  license: string;
  imageUrl: string;
  imageNote: string;
  pageUrl: string;
  iiifInfoUrl: string | null;
  duplicateOf: { id: string; title: string; city: string } | null;
  suspectReason: string | null;
  buildingKey: string | null;
  epistemicStatus: 'machine_candidate';
}

interface BuildingGroup {
  building: string;
  items: Array<{
    source: 'catalog' | 'candidate';
    id: string;
    title: string;
    year: number | null;
    provider: string;
    pageUrl: string;
  }>;
}

interface DiscoverResponse {
  query: string;
  providers: ProviderProbeStatus[];
  localMatchesCount: number;
  candidates: DiscoveredCandidate[];
  buildingGroups: BuildingGroup[];
}

const QUEUE_STORAGE_KEY = 'city-on-paper:lab-curatorial-queue:v1';

const SAMPLE_QUERIES = [
  { label: 'Louvre Benoist', q: 'Louvre Colonnade Paris lithograph' },
  { label: 'Rome Colosseum', q: 'Rome Colosseum' },
  { label: 'Venice Canal', q: 'Venice Canal' },
  { label: 'Arch of Titus', q: 'Arch of Titus' },
  { label: 'Madeleine Paris', q: 'Madeleine Paris' },
];

interface LabArchiveSearchProps {
  externalQuery?: string | null;
}

export function LabArchiveSearch({ externalQuery }: LabArchiveSearchProps = {}) {
  const [query, setQuery] = useState(externalQuery || 'Rome Colosseum');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiscoverResponse | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');

  const [queue, setQueue] = useState<DiscoveredCandidate[]>(() => {
    try {
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as DiscoveredCandidate[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch {
      // Ignore storage quota errors
    }
  }, [queue]);

  const runSearch = async (targetQ: string) => {
    const clean = targetQ.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/lab/discover?q=${encodeURIComponent(clean)}`);
      const ct = resp.headers.get('content-type') || '';
      if (resp.ok && ct.includes('application/json')) {
        const data = (await resp.json()) as DiscoverResponse;
        setResult(data);
        return;
      }
      // Static GitHub Pages fallback: query CORS-enabled CMA + V&A + Wikimedia directly from browser
      const encoded = encodeURIComponent(clean);
      const providers: ProviderProbeStatus[] = [];
      const candidates: DiscoveredCandidate[] = [];
      await Promise.all([
        (async () => {
          const t0 = performance.now();
          try {
            const r = await fetch(`https://openaccess-api.clevelandart.org/api/artworks/?q=${encoded}&has_image=1&cc0=1&limit=6`);
            const j = (await r.json()) as { data?: Array<{ id?: number; title?: string; creation_date?: string; creation_date_earliest?: number; technique?: string; creators?: Array<{ description?: string }>; url?: string; images?: { web?: { url?: string } } }> };
            const rows = j.data || [];
            for (const item of rows) {
              candidates.push({
                id: `cma-${item.id}`,
                provider: 'Cleveland Museum of Art',
                title: item.title || 'Без названия',
                artist: item.creators?.[0]?.description || 'Автор не указан',
                dateText: item.creation_date || 'б. д.',
                year: typeof item.creation_date_earliest === 'number' ? item.creation_date_earliest : null,
                medium: item.technique || 'Графика',
                license: 'CC0 1.0 (CMA Open Access)',
                imageUrl: item.images?.web?.url || '',
                imageNote: 'Прямой HTTPS (CMA CC0)',
                pageUrl: item.url || `https://www.clevelandart.org/art/${item.id}`,
                iiifInfoUrl: null,
                duplicateOf: null,
                suspectReason: null,
                buildingKey: null,
                epistemicStatus: 'machine_candidate',
              });
            }
            providers.push({ provider: 'CMA (прямой)', status: 'ok', httpStatus: r.status, latencyMs: Math.round(performance.now() - t0), found: rows.length, note: 'Статический режим браузера' });
          } catch {
            providers.push({ provider: 'CMA (прямой)', status: 'error', httpStatus: null, latencyMs: Math.round(performance.now() - t0), found: 0, note: 'Недоступен' });
          }
        })(),
        (async () => {
          const t0 = performance.now();
          try {
            const r = await fetch(`https://api.vam.ac.uk/v2/objects/search?q=${encoded}&images_exist=1&page_size=6`);
            const j = (await r.json()) as { records?: Array<{ systemNumber?: string; _primaryTitle?: string; _primaryMaker?: { name?: string }; _primaryDate?: string; objectType?: string; _primaryImageId?: string }> };
            const rows = j.records || [];
            for (const item of rows) {
              const imgId = item._primaryImageId;
              candidates.push({
                id: `vam-${item.systemNumber}`,
                provider: 'Victoria & Albert Museum',
                title: item._primaryTitle || item.objectType || 'Без названия',
                artist: item._primaryMaker?.name || 'Автор не указан',
                dateText: item._primaryDate || 'б. д.',
                year: null,
                medium: item.objectType || 'Print / Drawing',
                license: 'V&A Collections (уточнить права)',
                imageUrl: imgId ? `https://framemark.vam.ac.uk/collections/${imgId}/full/600,/0/default.jpg` : '',
                imageNote: imgId ? 'V&A IIIF 2.0 (CORS: *)' : 'Без превью',
                pageUrl: `https://collections.vam.ac.uk/item/${item.systemNumber}/`,
                iiifInfoUrl: imgId ? `https://framemark.vam.ac.uk/collections/${imgId}/info.json` : null,
                duplicateOf: null,
                suspectReason: null,
                buildingKey: null,
                epistemicStatus: 'machine_candidate',
              });
            }
            providers.push({ provider: 'V&A API v2 (прямой)', status: 'ok', httpStatus: r.status, latencyMs: Math.round(performance.now() - t0), found: rows.length, note: 'IIIF 2.0 без ключа' });
          } catch {
            providers.push({ provider: 'V&A API v2 (прямой)', status: 'error', httpStatus: null, latencyMs: Math.round(performance.now() - t0), found: 0, note: 'Недоступен' });
          }
        })(),
      ]);
      setResult({ query: clean, providers, localMatchesCount: 0, candidates, buildingGroups: [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить поиск по музейным API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const target = externalQuery || 'Rome Colosseum';
    setQuery(target);
    void runSearch(target);
  }, [externalQuery]);

  const toggleQueue = (cand: DiscoveredCandidate) => {
    setQueue((prev) =>
      prev.some((x) => x.id === cand.id) ? prev.filter((x) => x.id !== cand.id) : [cand, ...prev]
    );
  };

  const handleCopyQueueReport = async () => {
    const lines = [
      '# Очередь кандидатов из открытых музейных API (Технологическая лаборатория)',
      'Статус: МАШИННЫЕ КАНДИДАТЫ · НЕ ПОДТВЕРЖДЕНЫ ХРАНИТЕЛЕМ',
      `Последний запрос: ${result?.query || query}`,
      `Кандидатов в очереди проверки: ${queue.length}`,
      '',
    ];

    if (result?.providers.length) {
      lines.push('## Диагностика провайдеров');
      for (const p of result.providers) {
        lines.push(`- ${p.provider}: ${p.status.toUpperCase()} (${p.latencyMs} мс, найдено ${p.found}) — ${p.note}`);
      }
      lines.push('');
    }

    if (queue.length > 0) {
      lines.push('## Отобранные кандидаты для кураторской проверки');
      for (const c of queue) {
        lines.push(`- [${c.provider}] ${c.title} (${c.dateText}) | Автор: ${c.artist} | Лицензия: ${c.license} | URL: ${c.pageUrl}`);
      }
    } else if (result?.candidates.length) {
      lines.push('## Найденные машинные кандидаты (текущая выдача)');
      for (const c of result.candidates.slice(0, 10)) {
        lines.push(`- [${c.provider}] ${c.title} (${c.dateText}) | Лицензия: ${c.license} | URL: ${c.pageUrl}`);
      }
    }

    const ok = await copyTextWithFallback(lines.join('\n'));
    setCopyState(ok ? 'copied' : 'error');
    window.setTimeout(() => setCopyState('idle'), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Search Bar & Presets */}
      <div className="space-y-3 pb-4 border-b border-[#D6CEBE]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(query);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Город, здание или автор на английском (напр. Rome Colosseum, Piranesi)…"
              aria-label="Поиск кандидатов в открытых музейных API"
              className="w-full min-h-[44px] pl-9 pr-3 text-sm bg-[#F7F4EE] border border-[#D6CEBE] text-[#1C1917]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 min-h-[44px] text-xs font-medium bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading ? 'Опрос музейных API…' : 'Искать в 6 архивах'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#78716C] mr-1">Примеры запросов:</span>
          {SAMPLE_QUERIES.map((sq) => (
            <button
              key={sq.q}
              type="button"
              onClick={() => {
                setQuery(sq.q);
                void runSearch(sq.q);
              }}
              className="px-2.5 min-h-[36px] sm:min-h-[30px] text-xs bg-[#F7F4EE] border border-[#D6CEBE] text-[#1C1917] hover:border-[#1C1917] cursor-pointer"
            >
              {sq.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 border border-[#9A3412] bg-[#F7F4EE] text-xs text-[#9A3412]">
          Ошибка запроса: {error}
        </div>
      )}

      {/* Provider Diagnostics Table */}
      {result && (
        <div className="space-y-6">
          <div className="bg-[#F7F4EE] border border-[#D6CEBE] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#1C1917]">
                Живой статус открытых музейных API (запрос «{result.query}» · совпадений в локальном каталоге: {result.localMatchesCount})
              </p>
              <button
                type="button"
                onClick={handleCopyQueueReport}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-[34px] text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] transition-colors cursor-pointer"
              >
                {copyState === 'copied' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copyState === 'copied' ? 'Отчёт скопирован' : 'Скопировать весь отчёт'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {result.providers.map((p) => (
                <div key={p.provider} className="bg-[#FBF9F5] border border-[#D6CEBE] p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#1C1917] truncate">{p.provider}</span>
                    <span
                      className={`font-mono text-[10px] uppercase px-1.5 py-0.5 border ${
                        p.status === 'ok'
                          ? 'text-[#1C1917] border-[#D6CEBE] bg-[#F7F4EE]'
                          : 'text-[#9A3412] border-[#9A3412]/40 bg-[#FBF9F5]'
                      }`}
                    >
                      {p.status === 'ok' ? `${p.httpStatus ?? 200} OK` : p.status}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[#57534E] tabular-nums">
                    {p.latencyMs} мс · найдено: {p.found}
                  </p>
                  <p className="text-[11px] text-[#78716C] leading-snug">{p.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Same-Building Multi-Year Grouping */}
          {result.buildingGroups.length > 0 && (
            <div className="bg-[#F7F4EE] border border-[#D6CEBE] p-4 space-y-3">
              <p className="text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#9A3412]" aria-hidden="true" />
                Сопоставление одного здания в разные годы (локальный фонд + новые кандидаты)
              </p>
              <div className="space-y-3">
                {result.buildingGroups.map((grp) => (
                  <div key={grp.building} className="bg-[#FBF9F5] border border-[#D6CEBE] p-3 space-y-2">
                    <p className="font-serif text-lg font-semibold text-[#1C1917]">{grp.building}</p>
                    <ul className="divide-y divide-[#EBE6DF] text-xs">
                      {grp.items.map((item) => (
                        <li key={`${item.source}-${item.id}`} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[#1C1917]">
                            <span className="font-mono text-[#78716C] mr-2">{item.year ?? 'б. д.'}</span>
                            {item.title}
                          </span>
                          <span className="text-[11px] font-mono text-[#57534E]">
                            {item.source === 'catalog' ? 'В каталоге музея' : `Кандидат · ${item.provider}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Candidates Grid */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
                Машинные кандидаты ({result.candidates.length})
              </h4>
              <p className="text-xs text-[#9A3412]">
                Все записи ниже не подтверждены хранителем и требуют проверки атрибуции и прав.
              </p>
            </div>

            {result.candidates.length === 0 ? (
              <p className="text-xs text-[#57534E] py-6 text-center bg-[#F7F4EE] border border-[#D6CEBE]">
                По этому запросу открытых кандидатов не найдено.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {result.candidates.map((c) => {
                  const inQueue = queue.some((x) => x.id === c.id);
                  return (
                    <article key={c.id} className="bg-[#F7F4EE] border border-[#D6CEBE] p-3.5 flex flex-col justify-between space-y-3">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#57534E]">
                          <span className="truncate">{c.provider}</span>
                          <span className="text-[#9A3412] shrink-0">Кандидат</span>
                        </div>

                        {c.imageUrl ? (
                          <ArchivalImage
                            src={c.imageUrl}
                            alt={c.title}
                            title={c.title}
                            subtitle={c.imageNote}
                            aspectClassName="aspect-[4/3]"
                            className="border border-[#D6CEBE]"
                          />
                        ) : (
                          <div className="aspect-[4/3] bg-[#EBE6DF] border border-[#D6CEBE] p-3 flex items-center justify-center text-center text-[11px] text-[#57534E]">
                            {c.imageNote}
                          </div>
                        )}

                        <div className="space-y-1">
                          <h5 className="font-serif text-lg font-semibold text-[#1C1917] leading-snug line-clamp-2">
                            {c.title}
                          </h5>
                          <p className="text-xs text-[#57534E] line-clamp-1">
                            {c.artist} · {c.dateText}
                          </p>
                          <p className="text-[11px] text-[#78716C] line-clamp-2">
                            {c.medium} · <strong>{c.license}</strong>
                          </p>
                        </div>

                        {c.duplicateOf && (
                          <p className="text-[11px] text-[#9A3412] bg-[#FBF9F5] border border-[#9A3412]/40 p-2 flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              Похоже на дубликат в каталоге ({c.duplicateOf.city}): {c.duplicateOf.title.slice(0, 60)}
                            </span>
                          </p>
                        )}

                        {c.suspectReason && (
                          <p className="text-[11px] text-[#9A3412] bg-[#FBF9F5] border border-[#9A3412]/40 p-2 flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{c.suspectReason}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#D6CEBE] text-xs">
                        <a
                          href={c.pageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                        >
                          Первоисточник
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>

                        <button
                          type="button"
                          onClick={() => toggleQueue(c)}
                          className={`inline-flex items-center gap-1 px-2.5 min-h-[38px] sm:min-h-[32px] text-xs border cursor-pointer transition-colors ${
                            inQueue
                              ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                              : 'bg-[#FBF9F5] text-[#1C1917] border-[#D6CEBE] hover:border-[#1C1917]'
                          }`}
                        >
                          {inQueue ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          {inQueue ? 'В очереди' : 'На проверку'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Local Curatorial Candidate Queue */}
      <div className="bg-[#F7F4EE] border border-[#D6CEBE] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#1C1917]">
              Локальная очередь кандидатов для кураторской проверки ({queue.length})
            </p>
            <p className="text-[11px] text-[#78716C]">
              Хранится только в вашем браузере; в основной каталог музея ничего не добавляется автоматически.
            </p>
          </div>
          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => setQueue([])}
              className="text-xs text-[#9A3412] hover:underline cursor-pointer"
            >
              Очистить очередь
            </button>
          )}
        </div>

        {queue.length === 0 ? (
          <p className="text-xs text-[#57534E]">
            Нажмите «На проверку» на любой найденной карточке, чтобы добавить кандидата в кураторский список.
          </p>
        ) : (
          <ul className="divide-y divide-[#D6CEBE] text-xs">
            {queue.map((item) => (
              <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-[#1C1917] truncate">
                    [{item.provider}] {item.title}
                  </p>
                  <p className="text-[11px] text-[#57534E] truncate">
                    {item.artist} · {item.dateText} · {item.license}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleQueue(item)}
                  aria-label={`Удалить ${item.title} из очереди`}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#78716C] hover:text-[#9A3412] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
