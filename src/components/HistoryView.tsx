import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronRight } from 'lucide-react';
import { ChartPeriod, MeasurementRecord, WeightUnit } from '../types';
import { formatPtBrNumber, formatWeightPtBr } from '../services/units';
import { parseDateBoundaryMs } from '../services/dashboardMetrics';

export type HistoryPeriod = ChartPeriod | 'custom';

interface HistoryViewProps {
  records: MeasurementRecord[];
  weightUnit?: WeightUnit;
  defaultPeriod?: ChartPeriod;
  onSelectRecord: (record: MeasurementRecord) => void;
  onStartWeighing?: () => void;
}

const PERIOD_OPTIONS: Array<{ id: HistoryPeriod; label: string; summaryLabel: string; days?: number }> = [
  { id: '30d', label: '30 dias', summaryLabel: 'em 30 dias', days: 30 },
  { id: '90d', label: '3 meses', summaryLabel: 'em 3 meses', days: 90 },
  { id: '1y', label: '1 ano', summaryLabel: 'em 1 ano', days: 365 },
  { id: 'all', label: 'Tudo', summaryLabel: 'no total' },
  { id: 'custom', label: 'Data', summaryLabel: 'no período' }
];

const DAY_MS = 24 * 60 * 60 * 1000;

function formatMeasurementDateTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const timeStr = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / DAY_MS);

  if (diffDays === 0) return `Hoje · ${timeStr}`;
  if (diffDays === 1) return `Ontem · ${timeStr}`;

  const weekday = date.toLocaleDateString('pt-BR', { weekday: 'long' });
  const dayMonth = date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
  const capitalizedWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${capitalizedWeekday}, ${dayMonth} · ${timeStr}`;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  records,
  weightUnit = 'kg',
  defaultPeriod = '90d',
  onSelectRecord,
  onStartWeighing
}) => {
  const [period, setPeriod] = useState<HistoryPeriod>(defaultPeriod);
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  useEffect(() => {
    setPeriod(defaultPeriod);
  }, [defaultPeriod]);

  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [records]
  );

  const activePeriodMeta = PERIOD_OPTIONS.find((opt) => opt.id === period) ?? PERIOD_OPTIONS[1];

  const filteredRecords = useMemo(() => {
    if (period === 'custom') {
      const startMs = parseDateBoundaryMs(customStartDate, false);
      const endMs = parseDateBoundaryMs(customEndDate, true);
      let minMs = startMs ?? -Infinity;
      let maxMs = endMs ?? Infinity;
      if (startMs !== null && endMs !== null && startMs > endMs) {
        minMs = parseDateBoundaryMs(customEndDate, false) ?? endMs;
        maxMs = parseDateBoundaryMs(customStartDate, true) ?? startMs;
      }
      return sortedRecords.filter((rec) => {
        const ms = new Date(rec.timestamp).getTime();
        return Number.isFinite(ms) && ms >= minMs && ms <= maxMs;
      });
    }
    if (!activePeriodMeta.days) return sortedRecords;
    const cutoff = Date.now() - activePeriodMeta.days * DAY_MS;
    return sortedRecords.filter((rec) => new Date(rec.timestamp).getTime() >= cutoff);
  }, [sortedRecords, period, activePeriodMeta.days, customStartDate, customEndDate]);

  const summary = useMemo(() => {
    if (filteredRecords.length === 0) {
      return {
        avgWeightKg: null as number | null,
        deltaKg: null as number | null,
        bars: [] as Array<{ id: string; heightPct: number }>
      };
    }

    const total = filteredRecords.reduce((acc, rec) => acc + rec.metrics.weightKg, 0);
    const avgWeightKg = total / filteredRecords.length;
    const newest = filteredRecords[0].metrics.weightKg;
    const oldest = filteredRecords[filteredRecords.length - 1].metrics.weightKg;
    const deltaKg = filteredRecords.length > 1 ? newest - oldest : 0;

    // Up to 10 most recent measurements in chronological order (oldest -> newest)
    const slice = [...filteredRecords.slice(0, 10)].reverse();
    const weights = slice.map((r) => r.metrics.weightKg);
    const minW = Math.min(...weights);
    const maxW = Math.max(...weights);
    const span = maxW - minW;

    const bars = slice.map((r) => ({
      id: r.id,
      heightPct: span < 0.05 ? 60 : Math.round(28 + ((r.metrics.weightKg - minW) / span) * 72)
    }));

    return { avgWeightKg, deltaKg, bars };
  }, [filteredRecords]);

  // Map record id -> delta against the chronologically previous record in all records
  const deltaById = useMemo(() => {
    const map = new Map<string, number | null>();
    for (let i = 0; i < sortedRecords.length; i += 1) {
      const current = sortedRecords[i];
      const prev = sortedRecords[i + 1];
      map.set(current.id, prev ? current.metrics.weightKg - prev.metrics.weightKg : null);
    }
    return map;
  }, [sortedRecords]);

  return (
    <div className="space-y-4 animate-fade-in" data-testid="history-view">
      <h1 className="text-2xl font-bold text-text-primary">Histórico</h1>

      {/* Filtro de período */}
      <div
        role="group"
        aria-label="Filtrar histórico por período"
        className="flex flex-wrap items-center gap-2"
        data-testid="history-period-filters"
      >
        {PERIOD_OPTIONS.map((opt) => {
          const isActive = period === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              aria-pressed={isActive}
              className={`min-h-[44px] px-4 rounded-full text-sm font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                isActive
                  ? 'bg-brand text-on-brand border-brand'
                  : 'bg-surface text-text-secondary border-border hover:bg-brand-tint/40'
              }`}
            >
              {opt.id === 'custom' && <Calendar className="w-4 h-4" aria-hidden="true" />}
              {opt.label}
            </button>
          );
        })}
      </div>

      {period === 'custom' && (
        <div
          data-testid="history-custom-date-range"
          className="bg-surface glass-surface border border-border rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <label className="space-y-1">
            <span className="text-xs font-semibold text-text-muted">Data inicial</span>
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              aria-label="Data inicial do histórico"
              className="w-full min-h-[44px] px-3 rounded-xl bg-bg-app border border-border text-sm text-text-primary"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-text-muted">Data final</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              aria-label="Data final do histórico"
              className="w-full min-h-[44px] px-3 rounded-xl bg-bg-app border border-border text-sm text-text-primary"
            />
          </label>
        </div>
      )}

      {/* Card de resumo */}
      <section
        aria-label="Resumo do período"
        className="bg-surface glass-surface border border-border rounded-2xl p-4 space-y-3"
        data-testid="history-summary-card"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-text-muted">Média do período</p>
            <p className="text-[28px] leading-tight font-bold text-text-primary mt-0.5">
              {summary.avgWeightKg !== null
                ? formatWeightPtBr(summary.avgWeightKg, weightUnit, { decimals: 1 })
                : '--'}
            </p>
          </div>

          {summary.deltaKg !== null && (
            <div className="text-right">
              <p
                className={`text-xl font-bold ${
                  summary.deltaKg <= 0 ? 'text-success' : 'text-warning'
                }`}
              >
                {Math.abs(summary.deltaKg) < 0.05
                  ? `0,0 ${weightUnit}`
                  : formatWeightPtBr(summary.deltaKg, weightUnit, { decimals: 1, signed: true })}
              </p>
              <p className="text-xs font-medium text-text-muted">{activePeriodMeta.summaryLabel}</p>
            </div>
          )}
        </div>

        {summary.bars.length > 0 && (
          <div
            aria-hidden="true"
            className="h-16 grid grid-cols-10 items-end gap-2 pt-2 border-b border-border"
          >
            {summary.bars.map((bar) => (
              <div
                key={bar.id}
                className="w-full bg-brand-tint rounded-t-md transition-all"
                style={{ height: `${bar.heightPct}%` }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Lista de pesagens */}
      {sortedRecords.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-text-secondary">
            Nenhuma pesagem registrada ainda.
          </p>
          {onStartWeighing && (
            <button
              type="button"
              onClick={onStartWeighing}
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-brand text-on-brand text-sm font-semibold"
            >
              Pesar agora
            </button>
          )}
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-text-secondary">
            Nenhuma pesagem encontrada neste período ({activePeriodMeta.label.toLowerCase()}).
          </p>
          <button
            type="button"
            onClick={() => setPeriod('all')}
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl border border-brand text-brand dark:text-text-primary text-sm font-semibold hover:bg-brand-tint/40 transition-colors"
          >
            Ver tudo
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-border" data-testid="history-records-list">
          {filteredRecords.map((rec) => {
            const delta = deltaById.get(rec.id) ?? null;
            const isManual =
              rec.metrics.impedanceOhms === undefined || rec.metrics.impedanceOhms <= 0;
            const sourceLabel = isManual
              ? 'Manual'
              : `OKOK · IMC ${formatPtBrNumber(rec.metrics.bmi.value, 1)}`;

            return (
              <li key={rec.id}>
                <button
                  type="button"
                  onClick={() => onSelectRecord(rec)}
                  className="w-full min-h-[82px] py-3.5 px-1 flex items-center justify-between gap-3 text-left hover:bg-brand-tint/20 transition-colors rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text-muted">
                      {formatMeasurementDateTime(rec.timestamp)}
                    </p>
                    <p className="text-xl font-bold text-text-primary mt-0.5">
                      {formatWeightPtBr(rec.metrics.weightKg, weightUnit, { decimals: 1 })}
                    </p>
                    <p className="text-xs font-medium text-text-muted mt-0.5">{sourceLabel}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {delta !== null && (
                      <span
                        className={`text-base font-semibold ${
                          Math.abs(delta) < 0.05
                            ? 'text-text-muted'
                            : delta < 0
                              ? 'text-success'
                              : 'text-warning'
                        }`}
                      >
                        {Math.abs(delta) < 0.05
                          ? `0,0 ${weightUnit}`
                          : formatWeightPtBr(delta, weightUnit, { decimals: 1, signed: true })}
                      </span>
                    )}
                    <ChevronRight className="w-5 h-5 text-text-muted" aria-hidden="true" />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
