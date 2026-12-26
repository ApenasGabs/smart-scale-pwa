import React, { useMemo, useState } from 'react';
import { HealthRating, MeasurementRecord, UserProfile, WeightUnit } from '../types';
import { buildReportAnalysis } from '../services/measurementAnalysis';
import { convertWeightFromKg, formatPtBrNumber, formatWeightPtBr } from '../services/units';

interface ReportViewProps {
  records: MeasurementRecord[];
  user: UserProfile;
  weightUnit?: WeightUnit;
  onGoHome: () => void;
}

type ReportTab = 'analysis' | 'metrics';

interface ChangeRow {
  id: string;
  label: string;
  valueText: string;
  statusText: string;
  statusTone: 'success' | 'warning' | 'muted';
  deltaText: string;
}

interface MetricRowItem {
  id: string;
  label: string;
  valueText: string;
  statusText: string;
  rating: HealthRating;
}

interface MetricGroup {
  id: string;
  title: string;
  items: MetricRowItem[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function formatRelativeDateTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const timeStr = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / DAY_MS);

  if (diffDays === 0) return `hoje, ${timeStr}`;
  if (diffDays === 1) return `ontem, ${timeStr}`;

  const dateStr = date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
  return `${dateStr}, ${timeStr}`;
}

function getStatusColorClass(rating: HealthRating): string {
  return rating === 'healthy' ? 'text-success' : 'text-warning';
}

function formatSignedDelta(delta: number, suffix: string, decimals = 1): string {
  if (Math.abs(delta) < 0.05) return `${formatPtBrNumber(0, decimals)}${suffix ? ` ${suffix}` : ''}`;
  const sign = delta > 0 ? '+' : '−';
  return `${sign}${formatPtBrNumber(Math.abs(delta), decimals)}${suffix ? ` ${suffix}` : ''}`;
}

export const ReportView: React.FC<ReportViewProps> = ({
  records,
  user,
  weightUnit = 'kg',
  onGoHome
}) => {
  const [activeSubTab, setActiveSubTab] = useState<ReportTab>('analysis');

  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [records]
  );

  const latestRecord = sortedRecords[0] ?? null;
  const previousRecord = sortedRecords[1] ?? null;

  const analysisSummary = useMemo(() => {
    if (!latestRecord) return null;

    const nowMs = new Date(latestRecord.timestamp).getTime();
    const weekCutoff = nowMs - 7 * DAY_MS;
    const weekRecords = sortedRecords.filter(
      (r) => new Date(r.timestamp).getTime() >= weekCutoff
    );
    const baselineRecord =
      weekRecords.length > 1
        ? weekRecords[weekRecords.length - 1]
        : previousRecord;

    const weeklyDeltaKg = baselineRecord
      ? latestRecord.metrics.weightKg - baselineRecord.metrics.weightKg
      : null;

    let headline = 'Primeira pesagem registrada';
    if (weeklyDeltaKg !== null) {
      if (weeklyDeltaKg < -0.05) {
        headline = `Você perdeu ${formatWeightPtBr(Math.abs(weeklyDeltaKg), weightUnit, { decimals: 1 })}`;
      } else if (weeklyDeltaKg > 0.05) {
        headline = `Você ganhou ${formatWeightPtBr(weeklyDeltaKg, weightUnit, { decimals: 1 })}`;
      } else {
        headline = 'Peso estável esta semana';
      }
    }

    const reportAnalysis = buildReportAnalysis(latestRecord, user);

    const targetKg = user.targetWeightKg;
    let progressPct = 0;
    if (targetKg !== undefined && sortedRecords.length > 0) {
      const startKg = sortedRecords[sortedRecords.length - 1].metrics.weightKg;
      const currentKg = latestRecord.metrics.weightKg;
      const totalDistance = Math.abs(startKg - targetKg);
      if (totalDistance < 0.1) {
        progressPct = Math.abs(currentKg - targetKg) <= 0.5 ? 100 : 0;
      } else {
        const covered = Math.abs(startKg - currentKg);
        const movingTowardTarget =
          (startKg > targetKg && currentKg <= startKg) ||
          (startKg < targetKg && currentKg >= startKg);
        progressPct = movingTowardTarget
          ? Math.min(100, Math.max(0, Math.round((covered / totalDistance) * 100)))
          : 0;
      }
    }

    return {
      headline,
      advice: reportAnalysis.weightControl.summary,
      targetKg,
      progressPct
    };
  }, [latestRecord, previousRecord, sortedRecords, user, weightUnit]);

  const changeRows: ChangeRow[] = useMemo(() => {
    if (!latestRecord) return [];
    const m = latestRecord.metrics;
    const prev = previousRecord?.metrics;

    const fatDelta = prev ? m.bodyFatPercentage.value - prev.bodyFatPercentage.value : null;
    const muscleDeltaKg = prev ? m.muscleMassKg.value - prev.muscleMassKg.value : null;
    const waterDelta = prev ? m.waterPercentage.value - prev.waterPercentage.value : null;
    const bmiDelta = prev ? m.bmi.value - prev.bmi.value : null;

    const classifyChange = (
      delta: number | null,
      desiredDirection: 'down' | 'up',
      currentRating: HealthRating
    ): { text: string; tone: 'success' | 'warning' | 'muted' } => {
      if (delta === null) {
        return {
          text: currentRating === 'healthy' ? 'Saudável' : 'Atenção',
          tone: currentRating === 'healthy' ? 'success' : 'warning'
        };
      }
      if (Math.abs(delta) < 0.05) {
        return { text: 'Estável', tone: 'muted' };
      }
      const improved = desiredDirection === 'down' ? delta < 0 : delta > 0;
      return improved
        ? { text: 'Melhorou', tone: 'success' }
        : { text: 'Atenção', tone: 'warning' };
    };

    const fatStatus = classifyChange(fatDelta, 'down', m.bodyFatPercentage.rating);
    const muscleStatus = classifyChange(muscleDeltaKg, 'up', m.muscleMassKg.rating);
    const waterStatus = classifyChange(waterDelta, 'up', m.waterPercentage.rating);
    const bmiStatus = classifyChange(bmiDelta, 'down', m.bmi.rating);

    const muscleDeltaDisplay =
      muscleDeltaKg !== null ? convertWeightFromKg(muscleDeltaKg, weightUnit) : null;

    return [
      {
        id: 'bodyFat',
        label: 'Gordura corporal',
        valueText: `${formatPtBrNumber(m.bodyFatPercentage.value, 1)}%`,
        statusText: fatStatus.text,
        statusTone: fatStatus.tone,
        deltaText: fatDelta !== null ? formatSignedDelta(fatDelta, 'pp') : '—'
      },
      {
        id: 'muscleMass',
        label: 'Massa muscular',
        valueText: formatWeightPtBr(m.muscleMassKg.value, weightUnit, { decimals: 1 }),
        statusText: muscleStatus.text,
        statusTone: muscleStatus.tone,
        deltaText:
          muscleDeltaDisplay !== null ? formatSignedDelta(muscleDeltaDisplay, weightUnit) : '—'
      },
      {
        id: 'water',
        label: 'Água corporal',
        valueText: `${formatPtBrNumber(m.waterPercentage.value, 1)}%`,
        statusText: waterStatus.text,
        statusTone: waterStatus.tone,
        deltaText: waterDelta !== null ? formatSignedDelta(waterDelta, 'pp') : '—'
      },
      {
        id: 'bmi',
        label: 'IMC',
        valueText: formatPtBrNumber(m.bmi.value, 1),
        statusText: bmiStatus.text,
        statusTone: bmiStatus.tone,
        deltaText: bmiDelta !== null ? formatSignedDelta(bmiDelta, '') : '—'
      }
    ];
  }, [latestRecord, previousRecord, weightUnit]);

  const metricGroups: MetricGroup[] = useMemo(() => {
    if (!latestRecord) return [];
    const m = latestRecord.metrics;

    const compositionItems: MetricRowItem[] = [
      {
        id: 'bodyFatPercentage',
        label: 'Gordura corporal',
        valueText: `${m.bodyFatPercentage.value.toFixed(1)}%`,
        statusText: m.bodyFatPercentage.ratingLabel,
        rating: m.bodyFatPercentage.rating
      },
      {
        id: 'fatMassKg',
        label: 'Massa gorda',
        valueText: formatWeightPtBr(m.fatMassKg.value, weightUnit, { decimals: 1 }),
        statusText: m.fatMassKg.ratingLabel,
        rating: m.fatMassKg.rating
      },
      {
        id: 'leanBodyMassKg',
        label: 'Massa magra',
        valueText: formatWeightPtBr(m.leanBodyMassKg.value, weightUnit, { decimals: 1 }),
        statusText: m.leanBodyMassKg.ratingLabel,
        rating: m.leanBodyMassKg.rating
      },
      {
        id: 'muscleMassKg',
        label: 'Massa muscular',
        valueText: formatWeightPtBr(m.muscleMassKg.value, weightUnit, { decimals: 1 }),
        statusText: m.muscleMassKg.ratingLabel,
        rating: m.muscleMassKg.rating
      },
      ...(m.musclePercentage
        ? [
            {
              id: 'musclePercentage',
              label: 'Taxa de músculo',
              valueText: `${m.musclePercentage.value.toFixed(1)}%`,
              statusText: m.musclePercentage.ratingLabel,
              rating: m.musclePercentage.rating
            }
          ]
        : []),
      ...(m.skeletalMusclePercentage
        ? [
            {
              id: 'skeletalMusclePercentage',
              label: 'Músculo esquelético',
              valueText: `${m.skeletalMusclePercentage.value.toFixed(1)}%`,
              statusText: m.skeletalMusclePercentage.ratingLabel,
              rating: m.skeletalMusclePercentage.rating
            }
          ]
        : []),
      ...(m.skeletalMuscleMassKg
        ? [
            {
              id: 'skeletalMuscleMassKg',
              label: 'Massa muscular esquelética',
              valueText: formatWeightPtBr(m.skeletalMuscleMassKg.value, weightUnit, { decimals: 1 }),
              statusText: m.skeletalMuscleMassKg.ratingLabel,
              rating: m.skeletalMuscleMassKg.rating
            }
          ]
        : []),
      {
        id: 'visceralFat',
        label: 'Gordura visceral',
        valueText: String(Math.round(m.visceralFat.value)),
        statusText: m.visceralFat.ratingLabel,
        rating: m.visceralFat.rating
      },
      {
        id: 'proteinPercentage',
        label: 'Proteína',
        valueText: `${m.proteinPercentage.value.toFixed(1)}%`,
        statusText: m.proteinPercentage.ratingLabel,
        rating: m.proteinPercentage.rating
      }
    ];

    const bodyItems: MetricRowItem[] = [
      {
        id: 'weightKg',
        label: 'Peso corporal',
        valueText: formatWeightPtBr(m.weightKg, weightUnit, { decimals: 1 }),
        statusText: m.bmi.ratingLabel,
        rating: m.bmi.rating
      },
      {
        id: 'bmi',
        label: 'IMC',
        valueText: m.bmi.value.toFixed(1),
        statusText: m.bmi.ratingLabel,
        rating: m.bmi.rating
      },
      {
        id: 'waterPercentage',
        label: 'Água corporal',
        valueText: `${m.waterPercentage.value.toFixed(1)}%`,
        statusText: m.waterPercentage.ratingLabel,
        rating: m.waterPercentage.rating
      },
      {
        id: 'waterLiters',
        label: 'Volume de água',
        valueText: `${m.waterLiters.value.toFixed(1)} L`,
        statusText: m.waterLiters.ratingLabel,
        rating: m.waterLiters.rating
      },
      {
        id: 'boneMassKg',
        label: 'Massa óssea',
        valueText: formatWeightPtBr(m.boneMassKg.value, weightUnit, { decimals: 1 }),
        statusText: m.boneMassKg.ratingLabel,
        rating: m.boneMassKg.rating
      },
      ...(m.obesityPercentage
        ? [
            {
              id: 'obesityPercentage',
              label: 'Grau de obesidade',
              valueText: `${m.obesityPercentage.value.toFixed(1)}%`,
              statusText: m.obesityPercentage.ratingLabel,
              rating: m.obesityPercentage.rating
            }
          ]
        : []),
      ...(m.idealWeightKg !== undefined
        ? [
            {
              id: 'idealWeightKg',
              label: 'Peso ideal',
              valueText: formatWeightPtBr(m.idealWeightKg, weightUnit, { decimals: 1 }),
              statusText: 'Referência',
              rating: 'healthy' as HealthRating
            }
          ]
        : []),
      ...(m.targetWeightKg !== undefined && m.weightGoalDeltaKg !== undefined
        ? [
            {
              id: 'weightGoalDeltaKg',
              label: 'Diferença da meta',
              valueText: formatWeightPtBr(m.weightGoalDeltaKg, weightUnit, {
                decimals: 1,
                signed: true
              }),
              statusText: Math.abs(m.weightGoalDeltaKg) <= 1 ? 'Na meta' : 'Em progresso',
              rating: (Math.abs(m.weightGoalDeltaKg) <= 1 ? 'healthy' : 'moderate') as HealthRating
            }
          ]
        : []),
      ...(m.impedanceOhms !== undefined && m.impedanceOhms > 0
        ? [
            {
              id: 'impedanceOhms',
              label: 'Impedância',
              valueText: `${Math.round(m.impedanceOhms)} Ω`,
              statusText: 'Bioimpedância',
              rating: 'healthy' as HealthRating
            }
          ]
        : [])
    ];

    const metabolismItems: MetricRowItem[] = [
      {
        id: 'bmrKcal',
        label: 'Metabolismo Basal',
        valueText: `${Math.round(m.bmrKcal.value).toLocaleString('pt-BR')} kcal`,
        statusText: m.bmrKcal.ratingLabel,
        rating: m.bmrKcal.rating
      },
      {
        id: 'metabolicAge',
        label: 'Idade Metabólica',
        valueText: `${Math.round(m.metabolicAge.value)} anos`,
        statusText: m.metabolicAge.ratingLabel,
        rating: m.metabolicAge.rating
      }
    ];

    return [
      { id: 'composition', title: 'Composição', items: compositionItems },
      { id: 'body', title: 'Corpo', items: bodyItems },
      { id: 'metabolism', title: 'Metabolismo', items: metabolismItems }
    ];
  }, [latestRecord, weightUnit]);

  return (
    <div className="space-y-4 animate-fade-in" data-testid="report-view">
      <h1 className="text-2xl font-bold text-text-primary">Relatório</h1>

      {/* Controle segmentado */}
      <div
        role="tablist"
        aria-label="Seções do relatório"
        className="p-1 bg-brand-tint rounded-xl flex items-center gap-1"
      >
        <button
          id="report-tab-analysis"
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'analysis'}
          aria-controls="report-panel-analysis"
          onClick={() => setActiveSubTab('analysis')}
          className={`flex-1 min-h-[44px] rounded-lg text-sm transition-colors ${
            activeSubTab === 'analysis'
              ? 'bg-surface text-brand dark:text-text-primary font-bold shadow-sm'
              : 'text-text-secondary font-semibold hover:text-text-primary'
          }`}
        >
          Análise
        </button>

        <button
          id="report-tab-metrics"
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'metrics'}
          aria-controls="report-panel-metrics"
          onClick={() => setActiveSubTab('metrics')}
          className={`flex-1 min-h-[44px] rounded-lg text-sm transition-colors ${
            activeSubTab === 'metrics'
              ? 'bg-surface text-brand dark:text-text-primary font-bold shadow-sm'
              : 'text-text-secondary font-semibold hover:text-text-primary'
          }`}
        >
          Métricas
        </button>
      </div>

      {!latestRecord || !analysisSummary ? (
        <div className="p-6 bg-surface border border-border rounded-2xl text-center space-y-4">
          <p className="text-sm text-text-secondary">
            Nenhuma medição registrada ainda para gerar o relatório.
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl bg-brand text-on-brand text-sm font-semibold"
          >
            Voltar ao Início
          </button>
        </div>
      ) : activeSubTab === 'analysis' ? (
        <div
          id="report-panel-analysis"
          role="tabpanel"
          aria-labelledby="report-tab-analysis"
          className="space-y-5"
        >
          {/* Card resumo semanal */}
          <section
            aria-label="Resumo da semana"
            className="bg-surface glass-surface border border-border rounded-2xl p-4 space-y-3"
          >
            <div>
              <p className="text-sm font-medium text-text-muted">Esta semana</p>
              <h2 className="text-[22px] leading-snug font-bold text-text-primary mt-0.5">
                {analysisSummary.headline}
              </h2>
            </div>

            <p className="text-sm font-medium text-text-secondary leading-relaxed">
              {analysisSummary.advice}
            </p>

            {analysisSummary.targetKg !== undefined ? (
              <div className="space-y-1.5 pt-1">
                <div
                  role="progressbar"
                  aria-valuenow={analysisSummary.progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progresso até a meta de peso"
                  className="h-2 w-full rounded-full bg-brand-tint overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${analysisSummary.progressPct}%` }}
                  />
                </div>
                <p className="text-xs font-medium text-text-muted">
                  {analysisSummary.progressPct}% do caminho até{' '}
                  {formatWeightPtBr(analysisSummary.targetKg, weightUnit, { decimals: 1 })}
                </p>
              </div>
            ) : (
              <p className="text-xs font-medium text-text-muted">
                Defina uma meta de peso no Perfil para acompanhar seu progresso.
              </p>
            )}
          </section>

          {/* O que mudou */}
          <section aria-label="O que mudou" className="space-y-1">
            <h2 className="text-xl font-bold text-text-primary">O que mudou</h2>

            <ul className="divide-y divide-border" data-testid="report-changes-list">
              {changeRows.map((row) => (
                <li
                  key={row.id}
                  className="min-h-[68px] py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-base font-semibold text-text-primary">{row.label}</p>
                    <p
                      className={`text-sm font-medium ${
                        row.statusTone === 'success'
                          ? 'text-success'
                          : row.statusTone === 'warning'
                            ? 'text-warning'
                            : 'text-text-muted'
                      }`}
                    >
                      {row.statusText}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-base font-bold text-text-primary">{row.valueText}</p>
                    <p className="text-sm font-medium text-text-muted">{row.deltaText}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <button
            type="button"
            onClick={() => setActiveSubTab('metrics')}
            className="w-full min-h-[52px] px-4 rounded-xl border border-brand text-brand dark:text-text-primary text-base font-semibold hover:bg-brand-tint/40 transition-colors"
          >
            Ver as 22 métricas
          </button>
        </div>
      ) : (
        <div
          id="report-panel-metrics"
          role="tabpanel"
          aria-labelledby="report-tab-metrics"
          className="space-y-5"
        >
          <p className="text-sm font-medium text-text-muted">
            22 métricas da pesagem de {formatRelativeDateTime(latestRecord.timestamp)}
          </p>

          {metricGroups.map((group) => (
            <section key={group.id} aria-label={group.title} className="space-y-1">
              <h2 className="text-xl font-bold text-text-primary">{group.title}</h2>
              <ul className="divide-y divide-border" data-testid={`metrics-group-${group.id}`}>
                {group.items.map((item) => (
                  <li
                    key={item.id}
                    className="min-h-[64px] py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-base font-semibold text-text-primary">{item.label}</p>
                      <p className={`text-sm font-medium ${getStatusColorClass(item.rating)}`}>
                        {item.statusText}
                      </p>
                    </div>
                    <p className="text-base font-bold text-text-primary shrink-0">
                      {item.valueText}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
