import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Compass,
  Cpu,
  ExternalLink,
  Eye,
  Globe,
  MapPin,
  Navigation,
  RefreshCw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type { ArchiveWork } from '../types';
import {
  CURATED_RESEARCH_JOURNEYS,
  DOCUMENTED_MONUMENTS,
  type MonumentPin,
} from './labData';
import {
  angleDiffDegrees,
  bearingDegrees,
  buildGoogleEarthUrl,
  buildGoogleMapsPlaceUrl,
  buildGoogleStreetViewUrl,
  compareImagesStructurally,
  formatCompassBearing,
  haversineMeters,
  type VisualComparisonMetrics,
} from '../utils/geoLinks';
import { getDetectedRuntimeMode } from '../utils/staticFallback';

export interface ModernViewpointCandidate {
  id: string;
  source: 'panoramax' | 'wikimedia_geosearch';
  sourceLabel: string;
  title: string;
  photographer: string;
  capturedAt: string;
  cameraLat: number;
  cameraLon: number;
  distanceMeters: number;
  cameraAzimuthDeg: number | null;
  bearingToMonumentDeg: number;
  azimuthErrorDeg: number | null;
  license: string;
  licenseUrl: string;
  attributionNote: string;
  thumbUrl: string;
  imageUrl: string;
  pageUrl: string;
  matchScore: number;
  reasons: string[];
}

interface SourceStatus {
  source: string;
  ok: boolean;
  count: number;
  latencyMs: number;
  note: string;
}

interface ViewpointApiResponse {
  sourcesStatus: SourceStatus[];
  totalCandidates: number;
  candidates: ModernViewpointCandidate[];
  disclaimer: string;
}

type HumanVerdict = 'confirmed' | 'rejected';

const VERDICTS_KEY = 'city-on-paper:modern-viewpoint-verdicts:v1';

interface LabModernViewpointProps {
  works: ArchiveWork[];
  initialMonument?: MonumentPin | null;
  onOpenOnMap?: (monumentId: string) => void;
}

/** Direct browser-side Panoramax STAC + Wikimedia Commons Geosearch fallback for static GitHub Pages builds. */
async function searchModernViewpointsDirectInBrowser(
  lat: number,
  lon: number,
  radius: number,
  expectedBearing: number | null,
  monumentName: string
): Promise<ViewpointApiResponse> {
  const candidates: ModernViewpointCandidate[] = [];
  const sourcesStatus: SourceStatus[] = [];

  const dLatDeg = radius / 111320;
  const dLonDeg = radius / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const bbox = `${(lon - dLonDeg).toFixed(6)},${(lat - dLatDeg).toFixed(6)},${(lon + dLonDeg).toFixed(6)},${(lat + dLatDeg).toFixed(6)}`;

  const panoramaxTask = (async () => {
    const t0 = performance.now();
    const inFrance = lat >= 41.0 && lat <= 51.6 && lon >= -5.6 && lon <= 9.8;
    const baseUrl = inFrance ? 'https://panoramax.ign.fr/api/search' : 'https://api.panoramax.xyz/api/search';
    const label = inFrance ? 'Panoramax IGN France (прямой)' : 'Panoramax STAC (прямой)';
    try {
      const resp = await fetch(`${baseUrl}?bbox=${bbox}&limit=16`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(4500),
      });
      const latencyMs = Math.round(performance.now() - t0);
      if (!resp.ok) {
        sourcesStatus.push({ source: label, ok: false, count: 0, latencyMs, note: `HTTP ${resp.status}` });
        return;
      }
      const json = (await resp.json()) as {
        features?: Array<{
          id?: string;
          geometry?: { coordinates?: [number, number] };
          properties?: {
            datetime?: string;
            'view:azimuth'?: number;
            license?: string;
            'geovisio:producer'?: string;
          };
          providers?: Array<{ name?: string }>;
          assets?: {
            thumb?: { href?: string };
            sd?: { href?: string };
            hd?: { href?: string };
          };
          links?: Array<{ rel?: string; href?: string }>;
        }>;
      };
      let added = 0;
      for (const f of json.features || []) {
        const coords = f.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const [cLon, cLat] = coords;
        const dist = Math.round(haversineMeters(cLat, cLon, lat, lon));
        const toMon = Math.round(bearingDegrees(cLat, cLon, lat, lon));
        const camAz = typeof f.properties?.['view:azimuth'] === 'number' ? Math.round(f.properties['view:azimuth']) : null;
        const azErr = camAz !== null ? Math.round(angleDiffDegrees(camAz, toMon)) : null;
        const thumb = f.assets?.thumb?.href || f.assets?.sd?.href || '';
        const img = f.assets?.sd?.href || f.assets?.hd?.href || thumb;
        if (!img) continue;

        let score = 50;
        const reasons = [`GPS камеры на расстоянии ${dist} м от объекта`];
        if (dist <= 90) score += 16;
        else if (dist <= 180) score += 10;
        if (azErr !== null) {
          if (azErr <= 25) {
            score += 28;
            reasons.push(`Ось камеры (${camAz}°) направлена почти точно на объект (${toMon}°, Δ=${azErr}°)`);
          } else if (azErr <= 55) {
            score += 14;
            reasons.push(`Объект в секторе обзора камеры (азимут ${camAz}°, направление ${toMon}°, Δ=${azErr}°)`);
          } else {
            score -= 12;
            reasons.push(`Камера направлена в сторону от объекта (Δ=${azErr}° — требуется ручная проверка)`);
          }
        }
        if (expectedBearing !== null && camAz !== null) {
          const histDelta = Math.round(angleDiffDegrees(camAz, expectedBearing));
          if (histDelta <= 35) {
            score += 12;
            reasons.push(`Направление съёмки близко к ориентировочному сектору фасада (Δ=${histDelta}°)`);
          }
        }
        const dt = (f.properties?.datetime || '').slice(0, 10) || 'Дата не указана';
        const license = f.properties?.license || 'CC-BY-SA-4.0';
        const licLink =
          f.links?.find((l) => l.rel === 'license')?.href || 'https://creativecommons.org/licenses/by-sa/4.0/';
        const producer = f.properties?.['geovisio:producer'] || f.providers?.[0]?.name || 'Участник Panoramax';
        const selfLink = f.links?.find((l) => l.rel === 'self')?.href || `${baseUrl}?ids=${f.id}`;

        candidates.push({
          id: `panoramax-${f.id}`,
          source: 'panoramax',
          sourceLabel: label,
          title: `${monumentName} · Panoramax (${dt})`,
          photographer: producer,
          capturedAt: dt,
          cameraLat: cLat,
          cameraLon: cLon,
          distanceMeters: dist,
          cameraAzimuthDeg: camAz,
          bearingToMonumentDeg: toMon,
          azimuthErrorDeg: azErr,
          license,
          licenseUrl: licLink,
          attributionNote: `${producer} / ${label} (${license})`,
          thumbUrl: thumb,
          imageUrl: img,
          pageUrl: selfLink,
          matchScore: Math.max(5, Math.min(98, score)),
          reasons,
        });
        added += 1;
      }
      sourcesStatus.push({
        source: label,
        ok: true,
        count: added,
        latencyMs,
        note: `Найдено ${added} уличных кадров напрямую из браузера (без серверного прокси)`,
      });
    } catch {
      sourcesStatus.push({
        source: label,
        ok: false,
        count: 0,
        latencyMs: Math.round(performance.now() - t0),
        note: `Таймаут (4.5 с) или сетевая ошибка при прямом запросе к ${label}`,
      });
    }
  })();

  const wikimediaTask = (async () => {
    const t0 = performance.now();
    try {
      const geoResp = await fetch(
        `https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat.toFixed(6)}|${lon.toFixed(6)}&gsradius=${radius}&gsnamespace=6&gslimit=12&format=json&origin=*`
      );
      if (!geoResp.ok) {
        sourcesStatus.push({
          source: 'Wikimedia Commons (прямой)',
          ok: false,
          count: 0,
          latencyMs: Math.round(performance.now() - t0),
          note: `HTTP ${geoResp.status}`,
        });
        return;
      }
      const geoJson = (await geoResp.json()) as {
        query?: { geosearch?: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }> };
      };
      const geoHits = (geoJson.query?.geosearch || []).filter(
        (g) => !/\.(svg|pdf|tif|tiff|djvu|ogg|webm|png)$/i.test(g.title)
      );
      if (!geoHits.length) {
        sourcesStatus.push({
          source: 'Wikimedia Commons (прямой)',
          ok: true,
          count: 0,
          latencyMs: Math.round(performance.now() - t0),
          note: `В радиусе ${radius} м геопривязанных JPEG-фото на Commons не найдено`,
        });
        return;
      }
      const idsParam = geoHits.map((g) => g.pageid).join('|');
      const infoResp = await fetch(
        `https://commons.wikimedia.org/w/api.php?action=query&pageids=${idsParam}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&format=json&origin=*`
      );
      const latencyMs = Math.round(performance.now() - t0);
      const infoJson = (await infoResp.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageid?: number;
              title?: string;
              imageinfo?: Array<{
                thumburl?: string;
                descriptionurl?: string;
                extmetadata?: Record<string, { value?: string }>;
              }>;
            }
          >;
        };
      };
      const geoById = new Map(geoHits.map((g) => [g.pageid, g]));
      const stripHtml = (s: string) => s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      let added = 0;

      for (const p of Object.values(infoJson.query?.pages || {})) {
        const ii = p.imageinfo?.[0];
        const hit = p.pageid ? geoById.get(p.pageid) : undefined;
        if (!ii || !hit || !ii.thumburl) continue;
        const meta = ii.extmetadata || {};
        const rawDate = stripHtml(meta.DateTimeOriginal?.value || meta.DateTime?.value || '');
        const yearMatch = rawDate.match(/(19\d{2}|20\d{2})/);
        const yearNum = yearMatch ? Number(yearMatch[1]) : null;
        if (yearNum !== null && yearNum < 1995) continue;

        const artist = stripHtml(meta.Artist?.value || 'Автор Wikimedia Commons').slice(0, 90);
        const license = stripHtml(meta.LicenseShortName?.value || 'CC BY-SA');
        const licenseUrl = stripHtml(meta.LicenseUrl?.value || 'https://creativecommons.org/licenses/by-sa/4.0/');
        const cleanTitle = (p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '');
        const dist = Math.round(hit.dist);
        const toMon = Math.round(bearingDegrees(hit.lat, hit.lon, lat, lon));
        const rawDir = Number(stripHtml(meta.GPSImgDirection?.value || ''));
        const camAz = Number.isFinite(rawDir) && rawDir > 0 ? Math.round(rawDir) : null;
        const azErr = camAz !== null ? Math.round(angleDiffDegrees(camAz, toMon)) : null;

        let score = 48;
        const reasons = [`Фотография Wikimedia Commons в ${dist} м от объекта`];
        if (dist <= 80) score += 12;
        if (azErr !== null && azErr <= 40) {
          score += 14;
          reasons.push(`EXIF GPSImgDirection (${camAz}°) направлен к объекту (Δ=${azErr}°)`);
        }
        candidates.push({
          id: `wmgeo-${hit.pageid}`,
          source: 'wikimedia_geosearch',
          sourceLabel: 'Wikimedia Commons',
          title: cleanTitle,
          photographer: artist,
          capturedAt: rawDate.slice(0, 10) || 'Дата в метаданных',
          cameraLat: hit.lat,
          cameraLon: hit.lon,
          distanceMeters: dist,
          cameraAzimuthDeg: camAz,
          bearingToMonumentDeg: toMon,
          azimuthErrorDeg: azErr,
          license,
          licenseUrl,
          attributionNote: `${artist} / Wikimedia Commons (${license})`,
          thumbUrl: ii.thumburl,
          imageUrl: ii.thumburl,
          pageUrl: ii.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title || '')}`,
          matchScore: Math.max(10, Math.min(96, score)),
          reasons,
        });
        added += 1;
      }
      sourcesStatus.push({
        source: 'Wikimedia Commons (прямой)',
        ok: true,
        count: added,
        latencyMs,
        note: `Отобрано ${added} современных геопривязанных снимков напрямую из браузера`,
      });
    } catch {
      sourcesStatus.push({
        source: 'Wikimedia Commons (прямой)',
        ok: false,
        count: 0,
        latencyMs: Math.round(performance.now() - t0),
        note: 'Ошибка прямого запроса Wikimedia Commons Geosearch',
      });
    }
  })();

  await Promise.all([panoramaxTask, wikimediaTask]);
  candidates.sort((a, b) => b.matchScore - a.matchScore);
  return {
    sourcesStatus,
    totalCandidates: candidates.length,
    candidates: candidates.slice(0, 14),
    disclaimer:
      'Кандидаты отсортированы автоматически по GPS, азимуту камеры и метаданным (прямой статический режим браузера). Подтверждение ракурса выполняет человек.',
  };
}

export function LabModernViewpoint({ works, initialMonument, onOpenOnMap }: LabModernViewpointProps) {
  const [selectedMonumentId, setSelectedMonumentId] = useState<string>(
    initialMonument?.id || 'paris-louvre-colonnade'
  );
  const [radiusMeters, setRadiusMeters] = useState<number>(220);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<ViewpointApiResponse | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [curtainPct, setCurtainPct] = useState<number>(52);
  const [compareLayout, setCompareLayout] = useState<'curtain' | 'side-by-side'>('curtain');

  // Local user-uploaded photo for field-capture fallback ("Снять самому в этой точке")
  const [localPhotoUrl, setLocalPhotoUrl] = useState<string | null>(null);
  const [localPhotoName, setLocalPhotoName] = useState<string>('');
  const localPhotoRef = useRef<string | null>(null);

  // Client-side Canvas CV metrics
  const [cvLoading, setCvLoading] = useState(false);
  const [cvMetrics, setCvMetrics] = useState<VisualComparisonMetrics | null>(null);

  // Manual human verdicts persisted in localStorage
  const [verdicts, setVerdicts] = useState<Record<string, HumanVerdict>>(() => {
    try {
      const raw = localStorage.getItem(VERDICTS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, HumanVerdict>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(VERDICTS_KEY, JSON.stringify(verdicts));
    } catch {
      // ignore storage errors
    }
  }, [verdicts]);

  useEffect(() => {
    if (initialMonument?.id) {
      setSelectedMonumentId(initialMonument.id);
    }
  }, [initialMonument]);

  useEffect(() => {
    return () => {
      if (localPhotoRef.current) URL.revokeObjectURL(localPhotoRef.current);
    };
  }, []);

  const monument = useMemo(
    () => DOCUMENTED_MONUMENTS.find((m) => m.id === selectedMonumentId) || DOCUMENTED_MONUMENTS[0],
    [selectedMonumentId]
  );

  // Resolve real historical image associated with the chosen monument
  const historicalAsset = useMemo(() => {
    const journey = CURATED_RESEARCH_JOURNEYS.find((j) => j.monumentId === monument.id);
    const catalogWork = monument.workIds
      .map((id) => works.find((w) => w.id === id))
      .find((w): w is ArchiveWork => Boolean(w && w.imageUrl));

    if (journey?.historicalImageUrl) {
      return {
        title: journey.title,
        subtitle: `${journey.artist} · ${journey.dateLabel}`,
        imageUrl: journey.historicalImageUrl,
        sourceInstitution: journey.sourceInstitution,
        rights: journey.rights,
        pageUrl: journey.pageUrl,
      };
    }
    if (catalogWork) {
      return {
        title: catalogWork.title,
        subtitle: `${catalogWork.artist} · ${catalogWork.dateText}`,
        imageUrl: catalogWork.imageUrl,
        sourceInstitution: catalogWork.sourceInstitution,
        rights: catalogWork.rights,
        pageUrl: catalogWork.pageUrl,
      };
    }
    return null;
  }, [monument, works]);

  const runSearch = useCallback(
    async (targetMonument: MonumentPin, radius: number) => {
      setLoading(true);
      setError(null);
      setCvMetrics(null);
      try {
        let data: ViewpointApiResponse | null = null;
        if (getDetectedRuntimeMode() !== 'static-fallback') {
          try {
            const params = new URLSearchParams({
              lat: String(targetMonument.lat),
              lon: String(targetMonument.lon),
              radius: String(radius),
              name: targetMonument.name,
            });
            if (typeof targetMonument.suggestedStreetViewHeading === 'number') {
              params.set('expectedBearing', String(targetMonument.suggestedStreetViewHeading));
            }
            const resp = await fetch(`/api/lab/modern-viewpoints?${params.toString()}`);
            const ct = resp.headers.get('content-type') || '';
            if (resp.ok && ct.includes('application/json')) {
              data = (await resp.json()) as ViewpointApiResponse;
            }
          } catch {
            // fall through to direct browser API
          }
        }
        if (!data) {
          data = await searchModernViewpointsDirectInBrowser(
            targetMonument.lat,
            targetMonument.lon,
            radius,
            targetMonument.suggestedStreetViewHeading ?? null,
            targetMonument.name
          );
        }
        setResponse(data);
        setSelectedCandidateId(data.candidates[0]?.id || null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось выполнить поиск современных снимков');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void runSearch(monument, radiusMeters);
  }, [monument, radiusMeters, runSearch]);

  const activeCandidate = useMemo(() => {
    if (!response?.candidates.length) return null;
    return response.candidates.find((c) => c.id === selectedCandidateId) || response.candidates[0];
  }, [response, selectedCandidateId]);

  const comparisonModernImage = localPhotoUrl || activeCandidate?.imageUrl || null;

  const handleRunCv = async () => {
    if (!historicalAsset?.imageUrl || !comparisonModernImage) return;
    setCvLoading(true);
    const metrics = await compareImagesStructurally(historicalAsset.imageUrl, comparisonModernImage);
    setCvMetrics(metrics);
    setCvLoading(false);
  };

  const handleLocalUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localPhotoRef.current) URL.revokeObjectURL(localPhotoRef.current);
    const url = URL.createObjectURL(file);
    localPhotoRef.current = url;
    setLocalPhotoUrl(url);
    setLocalPhotoName(file.name);
    setCvMetrics(null);
  };

  const setCandidateVerdict = (candidateId: string, verdict: HumanVerdict) => {
    setVerdicts((prev) => {
      const next = { ...prev };
      if (next[candidateId] === verdict) {
        delete next[candidateId];
      } else {
        next[candidateId] = verdict;
      }
      return next;
    });
  };

  const svLat = monument.streetViewPoint?.lat ?? monument.lat;
  const svLon = monument.streetViewPoint?.lon ?? monument.lon;

  return (
    <div className="space-y-6">
      {/* Controls & Monument Picker */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#D6CEBE]">
        <div className="space-y-2 flex-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412]">
            Экспериментальный модуль · Открытые геофото без платных API
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label htmlFor="viewpoint-monument-select" className="block text-xs text-[#78716C] mb-1">
                Документированный памятник / исторический лист
              </label>
              <select
                id="viewpoint-monument-select"
                value={monument.id}
                onChange={(e) => {
                  setSelectedMonumentId(e.target.value);
                  setLocalPhotoUrl(null);
                  setLocalPhotoName('');
                }}
                className="w-full min-h-[44px] bg-[#F7F4EE] border border-[#D6CEBE] px-3 text-sm text-[#1C1917]"
              >
                {DOCUMENTED_MONUMENTS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.city} · {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="viewpoint-radius-select" className="block text-xs text-[#78716C] mb-1">
                Радиус поиска камеры
              </label>
              <select
                id="viewpoint-radius-select"
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="w-full min-h-[44px] bg-[#F7F4EE] border border-[#D6CEBE] px-3 text-sm text-[#1C1917]"
              >
                <option value={120}>120 м (близкий фасад)</option>
                <option value={220}>220 м (площадь и улица)</option>
                <option value={400}>400 м (панорама квартала)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void runSearch(monument, radiusMeters)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 min-h-[44px] text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {loading ? 'Ищем снимки…' : 'Обновить поиск'}
          </button>
          {onOpenOnMap && (
            <button
              type="button"
              onClick={() => onOpenOnMap(monument.id)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] text-xs font-medium border border-[#D6CEBE] bg-[#F7F4EE] text-[#1C1917] hover:border-[#1C1917] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              На карте
            </button>
          )}
        </div>
      </div>

      {/* Strict 3-Entity Epistemic Separation Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#F7F4EE] border border-[#D6CEBE] p-4 text-xs">
        <div className="space-y-1">
          <p className="font-mono uppercase text-[10px] tracking-wider text-[#78716C]">
            1. Изображённое здание
          </p>
          <p className="font-serif text-base font-semibold text-[#1C1917]">{monument.name}</p>
          {monument.address && <p className="text-[#57534E]">{monument.address}</p>}
          <p className="font-mono tabular-nums text-[11px] text-[#292524]">
            {monument.lat.toFixed(5)}, {monument.lon.toFixed(5)} · ±30 м
          </p>
          {monument.coordSource && <p className="text-[11px] text-[#78716C]">Источник: {monument.coordSource}</p>}
        </div>

        <div className="space-y-1 md:border-l md:border-[#D6CEBE] md:pl-4">
          <p className="font-mono uppercase text-[10px] tracking-wider text-[#9A3412]">
            2. Позиция художника (не выдумывается)
          </p>
          <p className="text-[#292524] leading-relaxed">{monument.viewpointNote}</p>
          <p className="font-mono tabular-nums text-[11px] text-[#57534E]">
            Ориентир направления фасада: {formatCompassBearing(monument.suggestedStreetViewHeading)}
          </p>
        </div>

        <div className="space-y-1 md:border-l md:border-[#D6CEBE] md:pl-4">
          <p className="font-mono uppercase text-[10px] tracking-wider text-[#14532D]">
            3. Позиция современной камеры
          </p>
          {localPhotoUrl ? (
            <p className="text-[#292524]">
              Локальный снимок посетителя («{localPhotoName}»). Остаётся строго в вашем браузере.
            </p>
          ) : activeCandidate ? (
            <>
              <p className="font-mono tabular-nums text-[11px] text-[#1C1917]">
                GPS: {activeCandidate.cameraLat.toFixed(5)}, {activeCandidate.cameraLon.toFixed(5)} · дистанция{' '}
                <strong>{activeCandidate.distanceMeters} м</strong>
              </p>
              <p className="font-mono tabular-nums text-[11px] text-[#292524]">
                Азимут камеры: {formatCompassBearing(activeCandidate.cameraAzimuthDeg)} · к зданию:{' '}
                {formatCompassBearing(activeCandidate.bearingToMonumentDeg)}
                {activeCandidate.azimuthErrorDeg !== null ? ` · Δ=${activeCandidate.azimuthErrorDeg}°` : ''}
              </p>
              <p className="text-[11px] text-[#57534E]">
                {activeCandidate.photographer} · {activeCandidate.capturedAt} · <strong>{activeCandidate.license}</strong>
              </p>
            </>
          ) : (
            <p className="text-[#57534E]">
              Подходящего открытого снимка пока не выбрано. Используйте Street View или загрузите собственный кадр.
            </p>
          )}
        </div>
      </div>

      {/* Live Provider Telemetry Strip */}
      {response && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-[#FBF9F5] border border-[#D6CEBE] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-[11px]">
            {response.sourcesStatus.map((s) => (
              <span key={s.source} className={s.ok ? 'text-[#14532D]' : 'text-[#9A3412]'}>
                {s.source}: {s.ok ? `${s.count} шт. (${s.latencyMs} мс)` : `ошибка (${s.note})`}
              </span>
            ))}
          </div>
          <span className="text-[11px] text-[#78716C]">{response.disclaimer}</span>
        </div>
      )}

      {error && (
        <div className="p-4 border border-[#9A3412] bg-[#F7F4EE] text-xs text-[#9A3412]">{error}</div>
      )}

      {/* Main Comparison Stage + Candidate List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Curtain / Side-by-Side + Client-Side Canvas CV */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex border border-[#D6CEBE] bg-[#F7F4EE]">
              <button
                type="button"
                onClick={() => setCompareLayout('curtain')}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium cursor-pointer ${
                  compareLayout === 'curtain' ? 'bg-[#1C1917] text-[#FBF9F5]' : 'text-[#1C1917]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Шторка «Тогда / Сейчас»
              </button>
              <button
                type="button"
                onClick={() => setCompareLayout('side-by-side')}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium border-l border-[#D6CEBE] cursor-pointer ${
                  compareLayout === 'side-by-side' ? 'bg-[#1C1917] text-[#FBF9F5]' : 'text-[#1C1917]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                Рядом (1:1)
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleRunCv()}
              disabled={cvLoading || !historicalAsset?.imageUrl || !comparisonModernImage}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-medium border border-[#1C1917] bg-[#FBF9F5] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FBF9F5] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
              {cvLoading ? 'Расчёт dHash + Sobel…' : 'Сравнить силуэт (Canvas CV)'}
            </button>
          </div>

          {historicalAsset?.imageUrl && comparisonModernImage ? (
            compareLayout === 'curtain' ? (
              <div className="space-y-2">
                <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#D6CEBE] bg-[#1C1917] select-none">
                  {/* Bottom layer: Modern photo */}
                  <img
                    src={comparisonModernImage}
                    alt={activeCandidate ? `Современный кадр: ${activeCandidate.title}` : 'Современный снимок'}
                    className="absolute inset-0 w-full h-full object-contain bg-[#1C1917]"
                    referrerPolicy="no-referrer"
                  />
                  {/* Top clipped layer: Historical lithograph */}
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - curtainPct}% 0 0)` }}
                  >
                    <img
                      src={historicalAsset.imageUrl}
                      alt={`Исторический лист: ${historicalAsset.title}`}
                      className="w-full h-full object-contain bg-[#EBE6DF]"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  {/* Divider line */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#9A3412] pointer-events-none"
                    style={{ left: `${curtainPct}%` }}
                  />
                  <span className="absolute top-2 left-2 bg-[#1C1917]/80 text-[#FBF9F5] px-2 py-0.5 text-[11px] font-mono">
                    Тогда · архивный лист
                  </span>
                  <span className="absolute top-2 right-2 bg-[#1C1917]/80 text-[#FBF9F5] px-2 py-0.5 text-[11px] font-mono">
                    Сейчас · {localPhotoUrl ? 'ваш файл' : activeCandidate?.sourceLabel}
                  </span>
                </div>
                <label className="flex items-center gap-3 text-xs text-[#57534E]">
                  <span className="whitespace-nowrap font-mono tabular-nums">Шторка: {curtainPct}%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={curtainPct}
                    onChange={(e) => setCurtainPct(Number(e.target.value))}
                    aria-label="Положение шторки сравнения исторического и современного ракурсов"
                    className="flex-1 accent-[#9A3412] min-h-[36px]"
                  />
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <figure className="bg-[#EBE6DF] border border-[#D6CEBE] p-2 space-y-1.5">
                  <img
                    src={historicalAsset.imageUrl}
                    alt={historicalAsset.title}
                    className="w-full aspect-[4/3] object-contain bg-[#F7F4EE]"
                    referrerPolicy="no-referrer"
                  />
                  <figcaption className="text-[11px] text-[#57534E] leading-snug">
                    <strong>Тогда:</strong> {historicalAsset.title} ({historicalAsset.rights})
                  </figcaption>
                </figure>
                <figure className="bg-[#EBE6DF] border border-[#D6CEBE] p-2 space-y-1.5">
                  <img
                    src={comparisonModernImage}
                    alt={activeCandidate?.title || 'Современный снимок'}
                    className="w-full aspect-[4/3] object-contain bg-[#1C1917]"
                    referrerPolicy="no-referrer"
                  />
                  <figcaption className="text-[11px] text-[#57534E] leading-snug">
                    <strong>Сейчас:</strong>{' '}
                    {localPhotoUrl ? `Ваш файл (${localPhotoName})` : activeCandidate?.attributionNote}
                  </figcaption>
                </figure>
              </div>
            )
          ) : (
            <div className="aspect-[4/3] bg-[#EBE6DF] border border-[#D6CEBE] flex flex-col items-center justify-center p-6 text-center space-y-3">
              <Camera className="w-8 h-8 text-[#78716C]" aria-hidden="true" />
              <p className="font-serif text-xl text-[#1C1917]">
                {loading
                  ? 'Опрашиваем Panoramax STAC и Wikimedia Commons…'
                  : 'Подходящий открытый современный кадр в этом радиусе не найден'}
              </p>
              <p className="text-xs text-[#57534E] max-w-md">
                Попробуйте увеличить радиус поиска до 400 м, откройте официальный Google Street View для сверки на местности или загрузите собственное фото.
              </p>
            </div>
          )}

          {/* Client-side Canvas CV Results Panel */}
          {cvMetrics && (
            <div className="bg-[#F7F4EE] border border-[#D6CEBE] p-3.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#1C1917]">
                  Структурный анализ в браузере (64-битный dHash + Sobel)
                </span>
                {cvMetrics.available && (
                  <span className="font-mono tabular-nums text-[11px] text-[#14532D]">
                    dHash {cvMetrics.dHashSimilarityPct}% · вертикали фасада {cvMetrics.facadeEdgeCorrelationPct}% ·
                    горизонт {cvMetrics.horizonAlignmentPct}%
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#57534E] leading-relaxed">{cvMetrics.note}</p>
            </div>
          )}

          {/* Manual Human Verification Bar + Field Capture Fallback */}
          {activeCandidate && !localPhotoUrl && (
            <div className="bg-[#FBF9F5] border border-[#D6CEBE] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 text-xs min-w-0 flex-1">
                  <p className="font-semibold text-[#1C1917]">{activeCandidate.title}</p>
                  <p className="text-[#57534E]">
                    Фотограф: {activeCandidate.photographer} · Дата: {activeCandidate.capturedAt} · Лицензия:{' '}
                    <a
                      href={activeCandidate.licenseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1E3A8A] hover:underline"
                    >
                      {activeCandidate.license}
                    </a>
                  </p>
                  <ul className="list-disc pl-4 text-[11px] text-[#57534E] space-y-0.5">
                    {activeCandidate.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCandidateVerdict(activeCandidate.id, 'confirmed')}
                    className={`inline-flex items-center gap-1 px-3 min-h-[40px] text-xs font-medium border cursor-pointer transition-colors ${
                      verdicts[activeCandidate.id] === 'confirmed'
                        ? 'bg-[#14532D] text-[#FBF9F5] border-[#14532D]'
                        : 'bg-[#F7F4EE] text-[#1C1917] border-[#D6CEBE] hover:border-[#14532D]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    {verdicts[activeCandidate.id] === 'confirmed' ? 'Ракурс подтверждён' : 'Подтвердить ракурс'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCandidateVerdict(activeCandidate.id, 'rejected')}
                    className={`inline-flex items-center gap-1 px-3 min-h-[40px] text-xs font-medium border cursor-pointer transition-colors ${
                      verdicts[activeCandidate.id] === 'rejected'
                        ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                        : 'bg-[#F7F4EE] text-[#1C1917] border-[#D6CEBE] hover:border-[#9A3412]'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    {verdicts[activeCandidate.id] === 'rejected' ? 'Отклонён' : 'Отклонить'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#EBE6DF] text-xs">
                <a
                  href={activeCandidate.pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                >
                  Источник фото ({activeCandidate.sourceLabel})
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
                <a
                  href={buildGoogleStreetViewUrl(
                    activeCandidate.cameraLat,
                    activeCandidate.cameraLon,
                    activeCandidate.cameraAzimuthDeg ?? activeCandidate.bearingToMonumentDeg
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                >
                  Проверить точку камеры в Street View
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          )}

          {/* Field-Capture Fallback: "Снять самому в этой точке" */}
          <div className="bg-[#F7F4EE] border border-[#D6CEBE] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#1C1917]">
                  Снять самому в этой точке или проверить на Google Street View
                </p>
                <p className="text-[11px] text-[#57534E]">
                  Официальные ссылки без платных API. В интерфейсе Google Street View также доступен просмотр архивных дат съёмки («Другие даты»).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <a
                href={buildGoogleMapsPlaceUrl(monument.lat, monument.lon, monument.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] hover:border-[#1C1917]"
              >
                <Navigation className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
                Google Карты (iPhone / Web)
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href={buildGoogleStreetViewUrl(svLat, svLon, monument.suggestedStreetViewHeading)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] hover:border-[#1C1917]"
              >
                <Compass className="w-3.5 h-3.5 text-[#9A3412]" aria-hidden="true" />
                Google Street View
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href={buildGoogleEarthUrl(monument.lat, monument.lon, monument.suggestedStreetViewHeading ?? 0)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] hover:border-[#1C1917]"
              >
                <Globe className="w-3.5 h-3.5 text-[#14532D]" aria-hidden="true" />
                Google Earth 3D
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <label className="inline-flex items-center gap-1.5 px-3 min-h-[40px] bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Загрузить своё фото (локально)
                <input type="file" accept="image/*" onChange={handleLocalUpload} className="sr-only" />
              </label>
              {localPhotoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalPhotoUrl(null);
                    setLocalPhotoName('');
                    setCvMetrics(null);
                  }}
                  className="text-xs text-[#9A3412] hover:underline px-2 cursor-pointer"
                >
                  Вернуться к кандидатам
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Ranked Open Photo Candidates List */}
        <aside className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
              Кандидаты современных снимков ({response?.candidates.length ?? 0})
            </h4>
            <span className="text-[11px] font-mono text-[#78716C]">ранжировано по GPS + Δα</span>
          </div>

          {!response || response.candidates.length === 0 ? (
            <div className="p-5 bg-[#F7F4EE] border border-[#D6CEBE] text-xs text-[#57534E]">
              {loading ? 'Загружаем кандидатов из Panoramax и Wikimedia Commons…' : 'Кандидатов в текущем радиусе нет.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {response.candidates.map((cand) => {
                const isSelected = activeCandidate?.id === cand.id && !localPhotoUrl;
                const verdict = verdicts[cand.id];
                return (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => {
                      setLocalPhotoUrl(null);
                      setLocalPhotoName('');
                      setSelectedCandidateId(cand.id);
                      setCvMetrics(null);
                    }}
                    className={`w-full text-left p-2.5 border transition-colors cursor-pointer flex gap-3 ${
                      isSelected
                        ? 'bg-[#EBE6DF] border-[#1C1917]'
                        : 'bg-[#FBF9F5] border-[#D6CEBE] hover:border-[#1C1917]'
                    }`}
                  >
                    <img
                      src={cand.thumbUrl}
                      alt={cand.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-24 h-20 object-cover border border-[#D6CEBE] shrink-0 bg-[#1C1917]"
                    />
                    <div className="min-w-0 flex-1 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase text-[#57534E] truncate">
                          {cand.sourceLabel} · {cand.capturedAt}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-[#1C1917] shrink-0">
                          {cand.matchScore}/100
                        </span>
                      </div>
                      <p className="font-medium text-[#1C1917] line-clamp-1">{cand.title}</p>
                      <p className="font-mono tabular-nums text-[11px] text-[#57534E]">
                        {cand.distanceMeters} м
                        {cand.azimuthErrorDeg !== null ? ` · Δα ${cand.azimuthErrorDeg}°` : ' · без азимута'}
                        {' · '}
                        {cand.license}
                      </p>
                      {verdict && (
                        <p
                          className={`text-[11px] font-medium ${
                            verdict === 'confirmed' ? 'text-[#14532D]' : 'text-[#9A3412]'
                          }`}
                        >
                          {verdict === 'confirmed' ? '✓ Подтверждено вручную' : '✕ Отклонено вручную'}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
