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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-scrim/50 dark:bg-scrim/65 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-comparison-title"
      data-testid="history-comparison-modal"
    >
      <div className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col bg-surface glass-surface border border-border rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-brand-tint text-brand border border-brand/30 shrink-0">
              <GitCompare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="history-comparison-title" className="text-base font-bold text-text-primary">
                Comparação Lado a Lado
              </h3>
              <p className="text-[11px] text-text-muted">
                Todas as métricas e deltas entre as duas medições selecionadas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar comparação"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-bg-app rounded-xl transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Cards */}
        <div className="px-5 py-3 bg-bg-app/60 border-b border-border grid grid-cols-[1fr_auto_1fr] items-center gap-2 shrink-0">
          <div className="p-2.5 rounded-xl bg-surface glass-surface border border-border min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-text-muted font-semibold block">
              Anterior
            </span>
            <span className="text-xs font-semibold text-text-secondary block truncate">
              {formatShortDateTime(older.timestamp)}
            </span>
            <span className="text-sm font-bold text-text-primary font-mono">
              {formatWeight(older.metrics.weightKg, weightUnit)}
            </span>
          </div>

          <ArrowRight className="w-4 h-4 text-brand shrink-0" />

          <div className="p-2.5 rounded-xl bg-brand-tint/60 border border-brand/30 min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-brand dark:text-text-primary font-semibold block">
              Mais recente
            </span>
            <span className="text-xs font-semibold text-text-secondary block truncate">
              {formatShortDateTime(newer.timestamp)}
            </span>
            <span className="text-sm font-bold text-text-primary font-mono">
              {formatWeight(newer.metrics.weightKg, weightUnit)}
            </span>
          </div>
        </div>

        {/* Metrics Comparison Table */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3">
          <div className="grid grid-cols-[1.3fr_0.9fr_0.9fr_0.9fr] gap-2 px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-text-muted border-b border-border">
            <span>Métrica</span>
            <span className="text-right">Anterior</span>
            <span className="text-right">Recente</span>
            <span className="text-right">Delta</span>
          </div>

          <div className="divide-y divide-border/70">
            {rows.map((row) => {
              const deltaTone =
                row.delta === null || row.delta === 0
                  ? 'text-text-muted'
                  : row.delta > 0
                    ? 'text-warning'
                    : 'text-success';

              return (
                <div
                  key={row.id}
                  className="grid grid-cols-[1.3fr_0.9fr_0.9fr_0.9fr] gap-2 items-center px-2 py-2.5 text-xs"
                >
                  <span className="font-medium text-text-primary truncate" title={row.label}>
                    {row.label}
                  </span>
                  <span className="text-right font-mono text-text-muted truncate">
                    {row.olderFormatted}
                  </span>
                  <span className="text-right font-mono font-semibold text-text-primary truncate">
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
        <div className="px-5 py-3 border-t border-border bg-bg-app/60 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 bg-surface hover:bg-bg-app text-text-primary text-xs font-semibold rounded-xl border border-border transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
