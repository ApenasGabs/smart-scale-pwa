import React from 'react';
import { BodyMetrics, HealthRating, WeightUnit } from '../types';
import { formatWeight } from '../services/units';
import {
  Activity,
  Flame,
  Droplets,
  Dumbbell,
  Heart,
  Zap,
  Clock,
  Sparkles,
  ShieldCheck,
  Scale,
  Percent,
  BicepsFlexed,
  Target
} from 'lucide-react';

interface MetricsGridProps {
  metrics: BodyMetrics | null;
  weightUnit?: WeightUnit;
  onOpenDetails?: () => void;
}

interface MetricCardItem {
  id: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  subtitle: string;
  rating: HealthRating;
  ratingLabel: string;
}

export const MetricsGrid: React.FC<MetricsGridProps> = ({
  metrics,
  weightUnit = 'kg',
  onOpenDetails
}) => {
  if (!metrics) {
    return (
      <div className="p-8 text-center text-text-muted bg-surface border border-border rounded-2xl">
        <Sparkles className="w-8 h-8 mx-auto mb-2 text-text-muted" />
        <p className="text-sm font-medium text-text-secondary">Nenhuma pesagem ativa no momento.</p>
        <p className="text-xs text-text-muted mt-1">
          Conecte sua balança ou clique em "Simular" para calcular sua composição corporal.
        </p>
      </div>
    );
  }

  const getRatingBadge = (rating: HealthRating, label: string) => {
    switch (rating) {
      case 'healthy':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold bg-success/10 text-success border border-success/20 rounded-md">
            {label}
          </span>
        );
      case 'moderate':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold bg-warning-tint text-warning border border-warning/30 rounded-md">
            {label}
          </span>
        );
      case 'high':
      case 'very_high':
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold bg-danger-tint text-danger border border-danger/30 rounded-md">
            {label}
          </span>
        );
      case 'low':
      default:
        return (
          <span className="px-2 py-0.5 text-[11px] font-semibold bg-brand-tint text-brand dark:text-text-primary border border-brand/20 rounded-md">
            {label}
          </span>
        );
    }
  };

  const musclePctFallback =
    metrics.weightKg > 0
      ? Number(((metrics.muscleMassKg.value / metrics.weightKg) * 100).toFixed(1))
      : 0;
  const musclePercentageVal = metrics.musclePercentage?.value ?? musclePctFallback;

  const hasTargetGoal =
    metrics.targetWeightKg !== undefined && metrics.weightGoalDeltaKg !== undefined;
  const goalDelta = metrics.weightGoalDeltaKg ?? 0;

  let goalRating: HealthRating = 'low';
  let goalRatingLabel = 'Sem meta';
  if (hasTargetGoal) {
    const absDelta = Math.abs(goalDelta);
    if (absDelta <= 1) {
      goalRating = 'healthy';
      goalRatingLabel = 'Na meta';
    } else if (absDelta <= 5) {
      goalRating = 'moderate';
      goalRatingLabel = goalDelta > 0 ? 'Acima' : 'Abaixo';
    } else {
      goalRating = goalDelta > 0 ? 'high' : 'low';
      goalRatingLabel = goalDelta > 0 ? 'Acima da meta' : 'Abaixo da meta';
    }
  }

  const cards: MetricCardItem[] = [
    {
      id: 'fat',
      icon: <Flame className="w-4 h-4 text-warning" />,
      label: 'Gordura Corporal',
      value: `${metrics.bodyFatPercentage.value}%`,
      subtitle: `${formatWeight(metrics.fatMassKg.value, weightUnit)} de massa gorda`,
      rating: metrics.bodyFatPercentage.rating,
      ratingLabel: metrics.bodyFatPercentage.ratingLabel
    },
    {
      id: 'muscle',
      icon: <Dumbbell className="w-4 h-4 text-success" />,
      label: 'Massa Muscular',
      value: formatWeight(metrics.muscleMassKg.value, weightUnit),
      subtitle: `Massa magra total: ${formatWeight(metrics.leanBodyMassKg.value, weightUnit)}`,
      rating: metrics.muscleMassKg.rating,
      ratingLabel: metrics.muscleMassKg.ratingLabel
    },
    {
      id: 'muscle_pct',
      icon: <Percent className="w-4 h-4 text-success" />,
      label: 'Massa Muscular %',
      value: `${musclePercentageVal}%`,
      subtitle: `${formatWeight(metrics.muscleMassKg.value, weightUnit)} de tecido muscular`,
      rating: metrics.musclePercentage?.rating ?? metrics.muscleMassKg.rating,
      ratingLabel: metrics.musclePercentage?.ratingLabel ?? metrics.muscleMassKg.ratingLabel
    },
    {
      id: 'skeletal_muscle',
      icon: <BicepsFlexed className="w-4 h-4 text-success" />,
      label: 'Músculo Esquelético',
      value:
        metrics.skeletalMusclePercentage !== undefined
          ? `${metrics.skeletalMusclePercentage.value}%`
          : '--',
      subtitle:
        metrics.skeletalMuscleMassKg !== undefined
          ? `${formatWeight(metrics.skeletalMuscleMassKg.value, weightUnit)} esqueléticos`
          : 'Disponível em novas medições',
      rating: metrics.skeletalMusclePercentage?.rating ?? 'low',
      ratingLabel: metrics.skeletalMusclePercentage?.ratingLabel ?? 'Legado'
    },
    {
      id: 'water',
      icon: <Droplets className="w-4 h-4 text-brand dark:text-text-primary" />,
      label: 'Água Corporal',
      value: `${metrics.waterPercentage.value}%`,
      subtitle: `${metrics.waterLiters.value} Litros de água`,
      rating: metrics.waterPercentage.rating,
      ratingLabel: metrics.waterPercentage.ratingLabel
    },
    {
      id: 'visceral',
      icon: <Heart className="w-4 h-4 text-danger" />,
      label: 'Gordura Visceral',
      value: `${metrics.visceralFat.value}`,
      subtitle: 'Índice de 1 a 50',
      rating: metrics.visceralFat.rating,
      ratingLabel: metrics.visceralFat.ratingLabel
    },
    {
      id: 'bmi',
      icon: <Activity className="w-4 h-4 text-brand dark:text-text-primary" />,
      label: 'IMC',
      value: `${metrics.bmi.value}`,
      subtitle: 'kg/m²',
      rating: metrics.bmi.rating,
      ratingLabel: metrics.bmi.ratingLabel
    },
    {
      id: 'obesity',
      icon: <Scale className="w-4 h-4 text-warning" />,
      label: 'Obesidade %',
      value:
        metrics.obesityPercentage !== undefined
          ? `${metrics.obesityPercentage.value > 0 ? '+' : ''}${metrics.obesityPercentage.value}%`
          : '--',
      subtitle:
        metrics.idealWeightKg !== undefined
          ? `Peso ideal: ${formatWeight(metrics.idealWeightKg, weightUnit)}`
          : 'Desvio do peso padrão',
      rating: metrics.obesityPercentage?.rating ?? 'low',
      ratingLabel: metrics.obesityPercentage?.ratingLabel ?? 'Legado'
    },
    {
      id: 'goal_delta',
      icon: <Target className="w-4 h-4 text-brand dark:text-text-primary" />,
      label: 'Objetivo / Delta',
      value: hasTargetGoal
        ? formatWeight(goalDelta, weightUnit, { signed: true })
        : 'Sem meta',
      subtitle:
        hasTargetGoal && metrics.targetWeightKg !== undefined
          ? `Meta configurada: ${formatWeight(metrics.targetWeightKg, weightUnit)}`
          : 'Defina sua meta no perfil',
      rating: goalRating,
      ratingLabel: goalRatingLabel
    },
    {
      id: 'bmr',
      icon: <Zap className="w-4 h-4 text-brand dark:text-text-primary" />,
      label: 'Metabolismo Basal',
      value: `${metrics.bmrKcal.value}`,
      subtitle: 'kcal / dia',
      rating: metrics.bmrKcal.rating,
      ratingLabel: metrics.bmrKcal.ratingLabel
    },
    {
      id: 'bone',
      icon: <ShieldCheck className="w-4 h-4 text-text-secondary" />,
      label: 'Massa Óssea',
      value: formatWeight(metrics.boneMassKg.value, weightUnit),
      subtitle: 'Estrutura esquelética',
      rating: metrics.boneMassKg.rating,
      ratingLabel: metrics.boneMassKg.ratingLabel
    },
    {
      id: 'metabolic_age',
      icon: <Clock className="w-4 h-4 text-text-secondary" />,
      label: 'Idade Metabólica',
      value: `${metrics.metabolicAge.value} anos`,
      subtitle: metrics.metabolicAge.ratingLabel,
      rating: metrics.metabolicAge.rating,
      ratingLabel: metrics.metabolicAge.ratingLabel
    }
  ];

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-secondary">
        {metrics.bodyType && (
          <span className="px-2.5 py-1 rounded-lg bg-brand-tint border border-brand/30 text-brand dark:text-text-primary font-semibold">
            Biotipo: {metrics.bodyType.label}
          </span>
        )}
        <span className="px-2.5 py-1 rounded-lg bg-surface border border-border">
          Proteína: <strong className="text-text-primary">{metrics.proteinPercentage.value}%</strong>
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-surface border border-border">
          LBM: <strong className="text-text-primary">{formatWeight(metrics.leanBodyMassKg.value, weightUnit)}</strong>
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map((c) => {
          const cardContent = (
            <>
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <div className="p-1.5 bg-bg-app border border-border rounded-lg shrink-0">{c.icon}</div>
                {getRatingBadge(c.rating, c.ratingLabel)}
              </div>

              <div>
                <span className="text-[11px] font-medium text-text-muted">{c.label}</span>
                <div className="text-xl font-bold text-text-primary tracking-tight mt-0.5">{c.value}</div>
                <p className="text-[10px] text-text-muted mt-0.5 truncate">{c.subtitle}</p>
              </div>
            </>
          );

          if (onOpenDetails) {
            return (
              <button
                key={c.id}
                type="button"
                onClick={onOpenDetails}
                className="p-3.5 bg-surface border border-border rounded-2xl flex flex-col justify-between text-left hover:border-brand/50 hover:bg-bg-app/60 transition-all"
              >
                {cardContent}
              </button>
            );
          }

          return (
            <div
              key={c.id}
              className="p-3.5 bg-surface border border-border rounded-2xl flex flex-col justify-between hover:border-text-muted/40 transition-all"
            >
              {cardContent}
            </div>
          );
        })}
      </div>
    </div>
  );
};
