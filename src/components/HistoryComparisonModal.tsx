import React, { useEffect, useMemo } from 'react';
import { MeasurementRecord, UserProfile, WeightUnit } from '../types';
import { formatWeight } from '../services/units';
import { buildSideBySideComparison } from '../services/historyAnalytics';
import { ArrowRight, GitCompare, X } from 'lucide-react';

interface HistoryComparisonModalProps {
  recordA: MeasurementRecord;
  recordB: MeasurementRecord;
  user?: UserProfile;
  weightUnit?: WeightUnit;
  onClose: () => void;
}

const formatShortDateTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const HistoryComparisonModal: React.FC<HistoryComparisonModalProps> = ({
  recordA,
  recordB,
  user,
  weightUnit = 'kg',
  onClose
}) => {
  const comparison = useMemo(
    () => buildSideBySideComparison(recordA, recordB, user),
    [recordA, recordB, user]
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const { older, newer, rows } = comparison;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-comparison-title"
      data-testid="history-comparison-modal"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/15 text-brand-400 border border-brand-500/30">
              <GitCompare className="w-4 h-4" />
            </div>
            <div>
              <h3 id="history-comparison-title" className="text-base font-bold text-white">
                Comparação Lado a Lado
              </h3>
              <p className="text-[11px] text-slate-400">
                Todas as métricas e deltas entre as duas medições selecionadas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar comparação"
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Cards */}
        <div className="px-5 py-3 bg-slate-950/40 border-b border-slate-800 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/60 min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
              Anterior
            </span>
            <span className="text-xs font-semibold text-slate-200 block truncate">
              {formatShortDateTime(older.timestamp)}
            </span>
            <span className="text-sm font-bold text-white font-mono">
              {formatWeight(older.metrics.weightKg, weightUnit)}
            </span>
          </div>

          <ArrowRight className="w-4 h-4 text-brand-400 shrink-0" />

          <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/30 min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-brand-300 font-semibold block">
              Mais recente
            </span>
            <span className="text-xs font-semibold text-slate-200 block truncate">
              {formatShortDateTime(newer.timestamp)}
            </span>
            <span className="text-sm font-bold text-white font-mono">
              {formatWeight(newer.metrics.weightKg, weightUnit)}
            </span>
          </div>
        </div>

        {/* Metrics Comparison Table */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3">
          <div className="grid grid-cols-[1.3fr_0.9fr_0.9fr_0.9fr] gap-2 px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-800">
            <span>Métrica</span>
            <span className="text-right">Anterior</span>
            <span className="text-right">Recente</span>
            <span className="text-right">Delta</span>
          </div>

          <div className="divide-y divide-slate-800/70">
            {rows.map((row) => {
              const deltaTone =
                row.delta === null || row.delta === 0
                  ? 'text-slate-400'
                  : row.delta > 0
                    ? 'text-amber-300'
                    : 'text-emerald-300';

              return (
                <div
                  key={row.id}
                  className="grid grid-cols-[1.3fr_0.9fr_0.9fr_0.9fr] gap-2 items-center px-2 py-2.5 text-xs"
                >
                  <span className="font-medium text-slate-200 truncate" title={row.label}>
                    {row.label}
                  </span>
                  <span className="text-right font-mono text-slate-400 truncate">
                    {row.olderFormatted}
                  </span>
                  <span className="text-right font-mono font-semibold text-white truncate">
                    {row.newerFormatted}
                  </span>
                  <span className={`text-right font-mono font-semibold truncate ${deltaTone}`}>
                    {row.formattedDelta}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
