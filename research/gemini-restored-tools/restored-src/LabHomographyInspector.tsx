import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import {
  diagnoseHomographyOutliers,
  projectPoint,
  type HomographyConfidence,
  type Point2D,
} from '../utils/homography';
import { fetchJsonWithStaticFallback } from '../utils/staticFallback';

interface RealPairItem {
  id: string;
  label: string;
  status: string;
  historic: {
    title: string;
    imageUrl: string;
    size: [number, number];
    institution: string;
    date: string;
    url: string;
    rights: string;
  };
  photo: {
    title: string;
    imageUrl: string;
    size: [number, number];
    author: string;
    date: string;
    url: string;
    rights: string;
  };
  controlPoints: Array<{
    label: string;
    historic: Point2D;
    photo: Point2D;
  }>;
  storedAlignment: {
    confidence?: string;
    rms_px?: number;
    loo_max_px?: number;
  } | null;
}

const CONFIDENCE_LABELS: Record<HomographyConfidence, { label: string; colorClass: string }> = {
  high: { label: 'Высокое совпадение (high)', colorClass: 'text-[#14532D]' },
  medium: { label: 'Среднее совпадение (medium)', colorClass: 'text-[#78350F]' },
  low: { label: 'Слабое / несовпадение ракурса (low)', colorClass: 'text-[#9A3412]' },
  viewpoint_mismatch: { label: 'Разные точки съёмки (viewpoint_mismatch)', colorClass: 'text-[#9A3412]' },
  insufficient_points: { label: 'Недостаточно точек (< 4)', colorClass: 'text-[#57534E]' },
};

export function LabHomographyInspector() {
  const [pairs, setPairs] = useState<RealPairItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPairId, setSelectedPairId] = useState<string>('');
  const [excludedByPair, setExcludedByPair] = useState<Record<string, number[]>>({});

  useEffect(() => {
    let alive = true;
    fetchJsonWithStaticFallback<{ pairs: RealPairItem[] }>(
      '/api/lab/homography-pairs',
      './static-data/homography-pairs.json'
    )
      .then(({ data }) => {
        if (!alive) return;
        const list = data.pairs || [];
        setPairs(list);
        const preferred =
          list.find((p) => p.id === 'louvre-colonnade-benoist-carnavalet') ||
          list.find((p) => p.id === 'florence-ponte-vecchio') ||
          list[0];
        if (preferred) setSelectedPairId(preferred.id);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Не удалось загрузить исторические пары');
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const currentPair = useMemo(
    () => pairs.find((p) => p.id === selectedPairId) || pairs[0] || null,
    [pairs, selectedPairId]
  );

  const excludedIndices = useMemo(
    () => (currentPair ? excludedByPair[currentPair.id] || [] : []),
    [currentPair, excludedByPair]
  );

  const diagnosis = useMemo(() => {
    if (!currentPair) return null;
    return diagnoseHomographyOutliers(
      currentPair.controlPoints.map((c) => c.photo),
      currentPair.controlPoints.map((c) => c.historic),
      currentPair.historic.size,
      currentPair.photo.size,
      excludedIndices
    );
  }, [currentPair, excludedIndices]);

  const togglePoint = (idx: number) => {
    if (!currentPair) return;
    setExcludedByPair((prev) => {
      const cur = prev[currentPair.id] || [];
      const exists = cur.includes(idx);
      // Guard: keep at least 4 active points
      if (!exists && currentPair.controlPoints.length - cur.length <= 4) {
        return prev;
      }
      const next = exists ? cur.filter((x) => x !== idx) : [...cur, idx].sort((a, b) => a - b);
      return { ...prev, [currentPair.id]: next };
    });
  };

  const restoreAll = () => {
    if (!currentPair) return;
    setExcludedByPair((prev) => ({ ...prev, [currentPair.id]: [] }));
  };

  if (loading) {
    return (
      <div className="py-10 text-center bg-[#F7F4EE] border border-[#D6CEBE]">
        <p className="font-serif text-lg text-[#57534E]">Загружаем реальные пары совмещения из архива…</p>
      </div>
    );
  }

  if (error || !currentPair || !diagnosis) {
    return (
      <div className="p-5 bg-[#F7F4EE] border border-[#D6CEBE] text-sm text-[#9A3412]">
        {error || 'Не найдены реальные пары с контрольными точками в poc/compare/pairs/.'}
      </div>
    );
  }

  const [hw, hh] = currentPair.historic.size;
  const [pw, ph] = currentPair.photo.size;
  const baseConf = CONFIDENCE_LABELS[diagnosis.baseline.confidence];
  const activeConf = CONFIDENCE_LABELS[diagnosis.active.confidence];
  const topSuspect = diagnosis.suspects[0] || null;
  const fmt = (v: number | null | undefined) => (v !== null && v !== undefined && Number.isFinite(v) ? v.toFixed(2) : '—');

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 flex-1">
          <label htmlFor="homography-pair-select" className="block text-xs text-[#78716C]">
            Реальная архивная пара с контрольными точками (poc/compare/pairs/)
          </label>
          <select
            id="homography-pair-select"
            value={currentPair.id}
            onChange={(e) => setSelectedPairId(e.target.value)}
            className="w-full sm:max-w-xl min-h-[44px] bg-[#F7F4EE] border border-[#D6CEBE] px-3 text-sm text-[#1C1917]"
          >
            {pairs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} ({p.controlPoints.length} точек)
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {excludedIndices.length > 0 && (
            <button
              type="button"
              onClick={restoreAll}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] text-xs font-medium bg-[#EBE6DF] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FBF9F5] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Вернуть все точки ({excludedIndices.length})
            </button>
          )}
          <a
            href={`/poc/compare/editor.html#${encodeURIComponent(currentPair.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] text-xs font-medium border border-[#D6CEBE] bg-[#FBF9F5] text-[#1E3A8A] hover:border-[#1E3A8A] transition-colors whitespace-nowrap"
          >
            Открыть полный редактор
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Before / After Metrics Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#F7F4EE] border border-[#D6CEBE] p-4">
        <div className="space-y-1">
          <p className="text-xs text-[#78716C]">Исходный расчёт · все точки ({currentPair.controlPoints.length})</p>
          <p className="font-mono tabular-nums text-sm text-[#1C1917]">
            RMS {fmt(diagnosis.baseline.rms_px)} px · LOO max {fmt(diagnosis.baseline.loo_max_px)} px · покрытие{' '}
            {diagnosis.baseline.control_point_coverage !== undefined
              ? `${Math.round(diagnosis.baseline.control_point_coverage * 100)}%`
              : '—'}
          </p>
          <p className={`text-xs font-medium ${baseConf.colorClass}`}>
            Вердикт: {baseConf.label}
            {diagnosis.baseline.reason ? ` — ${diagnosis.baseline.reason}` : ''}
          </p>
        </div>

        <div className="space-y-1 md:border-l md:border-[#D6CEBE] md:pl-4">
          <p className="text-xs text-[#78716C]">
            Активный расчёт · {diagnosis.active_count} из {currentPair.controlPoints.length} точек
            {excludedIndices.length > 0 ? ` (исключено вручную: ${excludedIndices.length})` : ' (без исключений)'}
          </p>
          <p className="font-mono tabular-nums text-sm text-[#1C1917]">
            RMS <strong>{fmt(diagnosis.active.rms_px)} px</strong> · LOO max{' '}
            <strong>{fmt(diagnosis.active.loo_max_px)} px</strong>
            {excludedIndices.length > 0 && diagnosis.baseline.rms_px && diagnosis.active.rms_px !== null && (
              <span className="ml-2 text-[#14532D]">
                (−{(((diagnosis.baseline.rms_px - diagnosis.active.rms_px) / diagnosis.baseline.rms_px) * 100).toFixed(1)}%)
              </span>
            )}
          </p>
          <p className={`text-xs font-medium ${activeConf.colorClass}`}>
            Вердикт: {activeConf.label}
          </p>
        </div>
      </div>

      {/* Diagnostic Advisory (non-destructive) */}
      <div className="bg-[#FBF9F5] border border-[#D6CEBE] p-4 text-xs text-[#292524] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {topSuspect ? (
          <>
            <div className="space-y-1">
              <p className="font-medium text-[#9A3412]">
                Обнаружена подозрительная точка #{topSuspect.index + 1} («{currentPair.controlPoints[topSuspect.index]?.label}»)
              </p>
              <p className="text-[#57534E] font-mono tabular-nums">
                LOO {fmt(topSuspect.loo_px)} px · при ручном отключении RMS снизится с {fmt(diagnosis.active.rms_px)} до{' '}
                {fmt(topSuspect.rms_without_px)} px (−{Math.max(0, topSuspect.rms_drop_pct).toFixed(1)}%), LOO max →{' '}
                {fmt(topSuspect.loo_max_without_px)} px. Автоматическое удаление запрещено — решение принимает редактор.
              </p>
            </div>
            <button
              type="button"
              onClick={() => togglePoint(topSuspect.index)}
              className="px-3.5 min-h-[44px] bg-[#9A3412] text-[#FBF9F5] hover:bg-[#1C1917] transition-colors font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Исключить #{topSuspect.index + 1} вручную
            </button>
          </>
        ) : (
          <p className="text-[#57534E]">
            Явных одиночных выбросов среди активных точек нет (медиана LOO {fmt(diagnosis.median_loo_px)} px). Честная маркировка ракурса сохраняется без искажений.
          </p>
        )}
      </div>

      {/* Dual Frame Visualization with SVG Outlier Vectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Historic frame */}
        <figure className="bg-[#EBE6DF] border border-[#D6CEBE] p-3 space-y-2">
          <div className="relative w-full overflow-hidden bg-[#1C1917]">
            <img
              src={currentPair.historic.imageUrl}
              alt={`Исторический вид: ${currentPair.historic.title}`}
              className="w-full h-auto block"
            />
            <svg
              viewBox={`0 0 ${hw} ${hh}`}
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-label="Контрольные точки и векторы отклонений на историческом листе"
            >
              {diagnosis.active.H &&
                currentPair.controlPoints.map((pt, idx) => {
                  const dp = diagnosis.per_point[idx];
                  if (dp.excluded) return null;
                  const proj = projectPoint(diagnosis.active.H!, pt.photo);
                  return (
                    <g key={`vec-${idx}`}>
                      <line
                        x1={pt.historic[0]}
                        y1={pt.historic[1]}
                        x2={proj[0]}
                        y2={proj[1]}
                        stroke="#dc2626"
                        strokeWidth={Math.max(hw, hh) * 0.0022}
                      />
                      {dp.suspect && dp.suggested_hist && (
                        <>
                          <line
                            x1={pt.historic[0]}
                            y1={pt.historic[1]}
                            x2={dp.suggested_hist[0]}
                            y2={dp.suggested_hist[1]}
                            stroke="#9A3412"
                            strokeWidth={Math.max(hw, hh) * 0.0025}
                            strokeDasharray={`${Math.max(hw, hh) * 0.008} ${Math.max(hw, hh) * 0.006}`}
                          />
                          <circle
                            cx={dp.suggested_hist[0]}
                            cy={dp.suggested_hist[1]}
                            r={Math.max(hw, hh) * 0.015}
                            fill="none"
                            stroke="#9A3412"
                            strokeWidth={Math.max(hw, hh) * 0.0022}
                            strokeDasharray={`${Math.max(hw, hh) * 0.005} ${Math.max(hw, hh) * 0.004}`}
                          />
                        </>
                      )}
                    </g>
                  );
                })}
              {currentPair.controlPoints.map((pt, idx) => {
                const dp = diagnosis.per_point[idx];
                const r = Math.max(hw, hh) * 0.012;
                return (
                  <g key={`hpt-${idx}`}>
                    {dp.suspect && (
                      <circle
                        cx={pt.historic[0]}
                        cy={pt.historic[1]}
                        r={r * 1.9}
                        fill="none"
                        stroke="#9A3412"
                        strokeWidth={Math.max(hw, hh) * 0.0025}
                        strokeDasharray={`${r * 0.6} ${r * 0.4}`}
                      />
                    )}
                    <circle
                      cx={pt.historic[0]}
                      cy={pt.historic[1]}
                      r={r}
                      fill={dp.excluded ? 'transparent' : dp.suspect ? '#9A3412' : '#facc15'}
                      stroke={dp.excluded ? '#FBF9F5' : '#1C1917'}
                      strokeWidth={Math.max(hw, hh) * 0.002}
                      strokeDasharray={dp.excluded ? `${r * 0.5} ${r * 0.4}` : undefined}
                    />
                    <text
                      x={pt.historic[0] + r * 1.3}
                      y={pt.historic[1] - r * 0.8}
                      fill="#FBF9F5"
                      stroke="#1C1917"
                      strokeWidth={Math.max(hw, hh) * 0.003}
                      paintOrder="stroke"
                      fontSize={Math.max(hw, hh) * 0.024}
                      fontWeight="700"
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <figcaption className="text-[11px] text-[#57534E]">
            Тогда · {currentPair.historic.title} ({currentPair.historic.date || 'архив'}) · оригинал без деформаций
          </figcaption>
        </figure>

        {/* Modern photo frame */}
        <figure className="bg-[#EBE6DF] border border-[#D6CEBE] p-3 space-y-2">
          <div className="relative w-full overflow-hidden bg-[#1C1917]">
            <img
              src={currentPair.photo.imageUrl}
              alt={`Современный снимок: ${currentPair.photo.title}`}
              className="w-full h-auto block"
            />
            <svg
              viewBox={`0 0 ${pw} ${ph}`}
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-label="Контрольные точки на современном снимке"
            >
              {currentPair.controlPoints.map((pt, idx) => {
                const dp = diagnosis.per_point[idx];
                const r = Math.max(pw, ph) * 0.012;
                return (
                  <g key={`ppt-${idx}`}>
                    {dp.suspect && (
                      <circle
                        cx={pt.photo[0]}
                        cy={pt.photo[1]}
                        r={r * 1.9}
                        fill="none"
                        stroke="#9A3412"
                        strokeWidth={Math.max(pw, ph) * 0.0025}
                        strokeDasharray={`${r * 0.6} ${r * 0.4}`}
                      />
                    )}
                    <circle
                      cx={pt.photo[0]}
                      cy={pt.photo[1]}
                      r={r}
                      fill={dp.excluded ? 'transparent' : dp.suspect ? '#9A3412' : '#facc15'}
                      stroke={dp.excluded ? '#FBF9F5' : '#1C1917'}
                      strokeWidth={Math.max(pw, ph) * 0.002}
                      strokeDasharray={dp.excluded ? `${r * 0.5} ${r * 0.4}` : undefined}
                    />
                    <text
                      x={pt.photo[0] + r * 1.3}
                      y={pt.photo[1] - r * 0.8}
                      fill="#FBF9F5"
                      stroke="#1C1917"
                      strokeWidth={Math.max(pw, ph) * 0.003}
                      paintOrder="stroke"
                      fontSize={Math.max(pw, ph) * 0.024}
                      fontWeight="700"
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <figcaption className="text-[11px] text-[#57534E]">
            Сейчас · {currentPair.photo.title} · {currentPair.photo.rights || 'подлинный снимок'}
          </figcaption>
        </figure>
      </div>

      {/* Per-Point Manual Toggle Table */}
      <div className="overflow-x-auto border border-[#D6CEBE] bg-[#FBF9F5]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#D6CEBE] bg-[#F7F4EE] text-[#78716C] uppercase text-[10px]">
              <th className="py-2.5 px-3 font-medium">#</th>
              <th className="py-2.5 px-3 font-medium">Ориентир</th>
              <th className="py-2.5 px-3 font-medium text-right">Остаток, px</th>
              <th className="py-2.5 px-3 font-medium text-right">LOO, px</th>
              <th className="py-2.5 px-3 font-medium">Прогноз без точки</th>
              <th className="py-2.5 px-3 font-medium text-right">Ручной тумблер</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBE6DF]">
            {currentPair.controlPoints.map((pt, idx) => {
              const dp = diagnosis.per_point[idx];
              const cannotExcludeMore = !dp.excluded && diagnosis.active_count <= 4;
              return (
                <tr
                  key={`${currentPair.id}-${idx}`}
                  className={dp.excluded ? 'opacity-60 bg-[#F7F4EE]' : dp.suspect ? 'bg-[#9A3412]/5' : ''}
                >
                  <td className="py-2 px-3 font-mono tabular-nums font-semibold text-[#1C1917]">{idx + 1}</td>
                  <td className="py-2 px-3 text-[#292524]">
                    {pt.label}
                    {dp.suspect && (
                      <span className="ml-2 text-[#9A3412] font-medium">· подозрительный выброс</span>
                    )}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-right text-[#292524]">
                    {fmt(dp.residual_px)}
                  </td>
                  <td className={`py-2 px-3 font-mono tabular-nums text-right ${dp.suspect ? 'text-[#9A3412] font-semibold' : 'text-[#292524]'}`}>
                    {dp.excluded ? 'выкл' : fmt(dp.loo_px)}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-[#57534E]">
                    {dp.excluded
                      ? 'исключена вручную (данные сохранены)'
                      : dp.rms_without_px !== null
                        ? `RMS ${dp.rms_without_px.toFixed(2)} px${dp.rms_drop_pct > 5 ? ` (−${dp.rms_drop_pct.toFixed(1)}%)` : ''}`
                        : '—'}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      disabled={cannotExcludeMore}
                      onClick={() => togglePoint(idx)}
                      aria-pressed={!dp.excluded}
                      className={`px-3 min-h-[36px] text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                        dp.excluded
                          ? 'bg-[#FBF9F5] text-[#57534E] border-[#D6CEBE] hover:border-[#1C1917]'
                          : dp.suspect
                            ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412] hover:bg-[#1C1917]'
                            : 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917] hover:bg-[#57534E]'
                      }`}
                    >
                      {dp.excluded ? 'Вернуть в расчёт' : 'Учтена (выкл)'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
